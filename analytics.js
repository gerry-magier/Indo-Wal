/**
 * Google Analytics 4 with Google Consent Mode v2, strictly opt-in.
 *
 * Before consent:
 *   - consent defaults are set to "denied" for all four signals
 *   - gtag.js is NOT loaded, so no request goes to Google and no cookie is set
 * After "Accept" (cookies.js calls window.twinUpdateAnalyticsConsent(true)):
 *   - consent is updated to analytics_storage = granted (ads signals stay denied)
 *   - gtag.js is loaded and the page view is sent
 */
(function () {
  'use strict';

  var GA_ID = 'G-SPLY0P4ZJE';
  var STORAGE_KEY = 'twin_cookie_consent';
  var scriptLoaded = false;
  var pageViewSent = false;
  var granted = false;

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () {
    window.dataLayer.push(arguments);
  };

  window.gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  });

  function getAnalyticsConsent() {
    var stored = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      return false;
    }
    if (stored === 'granted') return true;
    if (!stored || stored === 'denied') return false;
    try {
      var parsed = JSON.parse(stored);
      return !!(parsed && parsed.analytics);
    } catch (error) {
      return false;
    }
  }

  function loadGtag() {
    if (scriptLoaded) return;
    scriptLoaded = true;
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
    document.head.appendChild(script);
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, {
      anonymize_ip: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      send_page_view: false
    });
  }

  function sendPageView() {
    if (pageViewSent) return;
    pageViewSent = true;
    window.gtag('event', 'page_view', {
      page_title: document.title,
      page_location: window.location.href,
      page_path: window.location.pathname + window.location.search
    });
  }

  function applyConsent(isGranted) {
    granted = !!isGranted;
    window.gtag('consent', 'update', {
      analytics_storage: granted ? 'granted' : 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    if (granted) {
      loadGtag();
      sendPageView();
    }
  }

  window.twinUpdateAnalyticsConsent = function (isGranted) {
    applyConsent(isGranted);
  };

  /**
   * Send a GA4 event, but only after consent. Without consent nothing is queued,
   * so no interaction from before the opt-in reaches Google later.
   */
  window.twinTrack = function (name, params) {
    if (!granted) return;
    window.gtag('event', name, params || {});
  };

  /**
   * Contact clicks (delegated, so links in the navbar/footer partials and the
   * floating WhatsApp button count too). Only the channel and where on the page
   * the link sits are sent, no personal data. GA4 adds the page URL itself.
   */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var where = a.classList.contains('wa-float') ? 'floating_button'
      : (a.closest('footer, #footer-placeholder') ? 'footer'
      : (a.closest('nav, #navbar-placeholder') ? 'navigation' : 'content'));
    if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(href)) {
      window.twinTrack('contact_whatsapp', { link_location: where });
    } else if (/^mailto:/i.test(href)) {
      window.twinTrack('contact_email', { link_location: where });
    }
  }, true);

  if (getAnalyticsConsent()) {
    applyConsent(true);
  }
}());
