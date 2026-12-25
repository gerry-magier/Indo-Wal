/* ==========================================================================
   Beyond the Season – The Atauro Expedition (July 2027)
   Application form: validates the answers, writes them into a WhatsApp
   message or an email draft in the page language and opens it.
   Nothing is sent to or stored by the website itself.
   ========================================================================== */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // Editable settings. Contact details are the ones used across the site
  // (JSON-LD telephone / request email). Dates and prices must match the
  // HTML of both language pages.
  // --------------------------------------------------------------------------
  var CONFIG = {
    whatsappNumber: '4915222454651',          // international format, digits only
    whatsappDisplay: '+49 1522 2454651',
    email: 'requesttwinexpeditions@gmail.com',
    dates: {
      en: { d1: 'Expedition 01 · 10–14 July 2027', d2: 'Expedition 02 · 16–20 July 2027', either: 'Either date works for me' },
      de: { d1: 'Expedition 01 · 10.–14. Juli 2027', d2: 'Expedition 02 · 16.–20. Juli 2027', either: 'Beide Termine passen mir' }
    }
  };

  var T = {
    en: {
      subject: 'Application: Beyond the Season – The Atauro Expedition (July 2027)',
      hello: 'Hi Gerret and Bennet,',
      intro: 'I would like to apply for Beyond the Season – The Atauro Expedition (July 2027).',
      name: 'Name', email: 'Email', arrangement: 'Travel arrangement', people: 'people',
      dates: 'Preferred dates', why: 'Why I want to join',
      ack: 'Confirmed: I understand that this is a pilot expedition and that blue whale sightings, exclusive encounters and specific activities cannot be guaranteed.',
      footer: 'Sent from the application form on twinexpeditions.com. Non-binding application.',
      arr: { solo: 'Solo traveller', couple: 'Couple', friends: 'Travelling with friends', private: 'Private group of five' },
      err: {
        summary: 'Please check the highlighted fields.',
        name: 'Please enter your full name.',
        emailEmpty: 'Please enter your email address.',
        emailBad: 'Please enter a valid email address, e.g. name@example.com.',
        arrangement: 'Please choose how you are travelling.',
        friends: 'Please tell us how many of you there are.',
        date: 'Please choose your preferred date.',
        ack: 'Please confirm that you understand the pilot expedition conditions.'
      },
      opened: {
        wa: 'WhatsApp should now be open with your application. It is only sent once you press send in WhatsApp.',
        mail: 'Your email app should now be open with your application. It is only sent once you press send there.'
      },
      fallback: 'Nothing opened? Copy the text below and send it to us on WhatsApp (' + CONFIG.whatsappDisplay + ') or by email to ' + CONFIG.email + '.',
      copy: 'Copy text', copied: 'Copied'
    },
    de: {
      subject: 'Bewerbung: Beyond the Season – The Atauro Expedition (Juli 2027)',
      hello: 'Hallo Gerret und Bennet,',
      intro: 'ich möchte mich für Beyond the Season – The Atauro Expedition (Juli 2027) bewerben.',
      name: 'Name', email: 'E-Mail', arrangement: 'Reiseform', people: 'Personen',
      dates: 'Wunschtermin', why: 'Warum ich dabei sein möchte',
      ack: 'Bestätigt: Ich verstehe, dass es sich um eine Pilotexpedition handelt und dass Blauwal-Sichtungen, exklusive Begegnungen und bestimmte Aktivitäten nicht garantiert werden können.',
      footer: 'Gesendet über das Bewerbungsformular auf twinexpeditions.com. Unverbindliche Bewerbung.',
      arr: { solo: 'Allein unterwegs', couple: 'Als Paar', friends: 'Mit Freunden', private: 'Private Gruppe mit fünf Personen' },
      err: {
        summary: 'Bitte prüf die markierten Felder.',
        name: 'Bitte gib deinen vollständigen Namen ein.',
        emailEmpty: 'Bitte gib deine E-Mail-Adresse ein.',
        emailBad: 'Bitte gib eine gültige E-Mail-Adresse ein, z. B. name@beispiel.de.',
        arrangement: 'Bitte wähl aus, wie du reist.',
        friends: 'Bitte sag uns, wie viele ihr seid.',
        date: 'Bitte wähl deinen Wunschtermin.',
        ack: 'Bitte bestätige, dass du die Bedingungen der Pilotexpedition verstanden hast.'
      },
      opened: {
        wa: 'WhatsApp sollte sich jetzt mit deiner Bewerbung geöffnet haben. Abgeschickt ist sie erst, wenn du dort auf Senden tippst.',
        mail: 'Dein E-Mail-Programm sollte sich jetzt mit deiner Bewerbung geöffnet haben. Abgeschickt ist sie erst, wenn du dort auf Senden klickst.'
      },
      fallback: 'Es hat sich nichts geöffnet? Kopier den Text unten und schick ihn uns per WhatsApp (' + CONFIG.whatsappDisplay + ') oder per E-Mail an ' + CONFIG.email + '.',
      copy: 'Text kopieren', copied: 'Kopiert'
    }
  };

  var lang = (document.documentElement.lang || 'en').slice(0, 2) === 'de' ? 'de' : 'en';
  var t = T[lang];

  // flags for CSS: JS available; local preview shows media placeholders
  var root = document.documentElement;
  root.classList.add('bts-js');
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) root.classList.add('bts-dev');

  // ---------- subtle reveal ----------
  function bindReveal() {
    var items = document.querySelectorAll('.bts-rv');
    if (!items.length) return;
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      items.forEach(function (el) { el.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) { io.observe(el); });
  }

  // ---------- application form ----------
  function bindForm() {
    var form = document.getElementById('btsForm');
    if (!form) return;

    var f = {
      name: form.querySelector('#bts-name'),
      email: form.querySelector('#bts-email'),
      arrSet: form.querySelector('#bts-arr'),
      friendsWrap: form.querySelector('#bts-friends-wrap'),
      friends: form.querySelector('#bts-friends'),
      dateSet: form.querySelector('#bts-date'),
      why: form.querySelector('#bts-why'),
      ack: form.querySelector('#bts-ack'),
      ackLabel: form.querySelector('.bts-ack')
    };
    var summary = form.querySelector('#bts-summary');
    var status = document.getElementById('bts-status');
    var statusMsg = document.getElementById('bts-status-msg');
    var statusText = document.getElementById('bts-status-text');
    var copyBtn = document.getElementById('bts-copy');

    function radioValue(name) {
      var el = form.querySelector('input[name="' + name + '"]:checked');
      return el ? el.value : '';
    }

    function setError(id, msg, target) {
      var box = document.getElementById(id);
      if (box) box.textContent = msg || '';
      if (target) {
        if (msg) target.setAttribute('aria-invalid', 'true');
        else target.removeAttribute('aria-invalid');
      }
    }

    function syncFriends() {
      var on = radioValue('arrangement') === 'friends';
      f.friendsWrap.hidden = !on;
      f.friends.required = on;
      if (!on) setError('bts-friends-err', '', f.friends);
    }
    form.querySelectorAll('input[name="arrangement"]').forEach(function (r) {
      r.addEventListener('change', function () { syncFriends(); setError('bts-arr-err', '', f.arrSet); });
    });
    form.querySelectorAll('input[name="date"]').forEach(function (r) {
      r.addEventListener('change', function () { setError('bts-date-err', '', f.dateSet); });
    });
    f.ack.addEventListener('change', function () {
      if (f.ack.checked) { setError('bts-ack-err', '', f.ack); f.ackLabel.classList.remove('invalid'); }
    });
    [f.name, f.email, f.friends].forEach(function (el) {
      el.addEventListener('input', function () {
        if (el.getAttribute('aria-invalid') === 'true') validate(false);
      });
    });
    syncFriends();

    var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    function validate(focus) {
      var firstBad = null;
      function bad(el) { if (!firstBad) firstBad = el; }

      var name = f.name.value.trim();
      if (name.length < 2) { setError('bts-name-err', t.err.name, f.name); bad(f.name); }
      else setError('bts-name-err', '', f.name);

      var email = f.email.value.trim();
      if (!email) { setError('bts-email-err', t.err.emailEmpty, f.email); bad(f.email); }
      else if (!EMAIL_RE.test(email)) { setError('bts-email-err', t.err.emailBad, f.email); bad(f.email); }
      else setError('bts-email-err', '', f.email);

      var arr = radioValue('arrangement');
      if (!arr) { setError('bts-arr-err', t.err.arrangement, f.arrSet); bad(form.querySelector('input[name="arrangement"]')); }
      else setError('bts-arr-err', '', f.arrSet);

      if (arr === 'friends' && !f.friends.value) { setError('bts-friends-err', t.err.friends, f.friends); bad(f.friends); }
      else setError('bts-friends-err', '', f.friends);

      if (!radioValue('date')) { setError('bts-date-err', t.err.date, f.dateSet); bad(form.querySelector('input[name="date"]')); }
      else setError('bts-date-err', '', f.dateSet);

      if (!f.ack.checked) { setError('bts-ack-err', t.err.ack, f.ack); f.ackLabel.classList.add('invalid'); bad(f.ack); }
      else { setError('bts-ack-err', '', f.ack); f.ackLabel.classList.remove('invalid'); }

      summary.textContent = firstBad ? t.err.summary : '';
      summary.classList.toggle('show', !!firstBad);
      if (firstBad && focus) {
        try { firstBad.focus({ preventScroll: false }); } catch (e) { firstBad.focus(); }
      }
      return !firstBad;
    }

    function buildMessage() {
      var arr = radioValue('arrangement');
      var arrText = t.arr[arr] || arr;
      if (arr === 'friends') arrText += ' (' + f.friends.value + ' ' + t.people + ')';
      if (arr === 'private') arrText += ' (5 ' + t.people + ')';
      var d = CONFIG.dates[lang];
      var dateText = { d1: d.d1, d2: d.d2, either: d.either }[radioValue('date')] || '';
      var why = f.why.value.trim();

      var lines = [
        t.hello,
        '',
        t.intro,
        '',
        t.name + ': ' + f.name.value.trim(),
        t.email + ': ' + f.email.value.trim(),
        t.arrangement + ': ' + arrText,
        t.dates + ': ' + dateText
      ];
      if (why) lines.push('', t.why + ':', why);
      lines.push('', t.ack, '', t.footer);
      return lines.join('\n');
    }

    function track(channel) {
      // no personal data, only which channel was chosen (analytics runs only after consent)
      if (window.twinTrack) window.twinTrack('atauro_application_open', { channel: channel, page_language: lang });
    }

    function openUrl(url, newTab) {
      if (!newTab) { window.location.href = url; return; }
      // no 'noopener' feature here: with it window.open() always returns null
      var win = window.open(url, '_blank');
      if (win) { try { win.opener = null; } catch (err) { /* ignore */ } }
      else window.location.href = url;
    }

    function showStatus(kind, text) {
      statusMsg.textContent = t.opened[kind];
      statusText.value = text;
      copyBtn.textContent = t.copy;
      status.classList.add('show');
    }

    form.addEventListener('submit', function (e) { e.preventDefault(); });

    form.querySelectorAll('[data-bts-send]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!validate(true)) return;
        var text = buildMessage();
        var kind = btn.getAttribute('data-bts-send');
        var open = window.btsOpenUrl || openUrl; // the e2e test replaces btsOpenUrl to capture the link
        if (kind === 'wa') {
          open('https://wa.me/' + CONFIG.whatsappNumber + '?text=' + encodeURIComponent(text), true);
          track('whatsapp');
        } else {
          open('mailto:' + CONFIG.email +
            '?subject=' + encodeURIComponent(t.subject) +
            '&body=' + encodeURIComponent(text.replace(/\n/g, '\r\n')), false);
          track('email');
        }
        showStatus(kind === 'wa' ? 'wa' : 'mail', text);
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var done = function () { copyBtn.textContent = t.copied; };
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(statusText.value).then(done, function () { statusText.select(); });
        } else {
          statusText.select();
          try { if (document.execCommand('copy')) done(); } catch (err) { /* user can copy manually */ }
        }
      });
    }
  }


  // On this page "Request expedition" in the header leads to the application
  // form instead of the general request modal; "Ask a question" stays as is.
  function bindHeaderShortcut() {
    var apply = document.getElementById('apply');
    if (!apply) return;
    function goApply() {
      var menu = document.getElementById('mobileMenu');
      var burger = document.getElementById('burger');
      if (menu && !menu.hidden && burger) burger.click();
      var smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      apply.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
      var first = document.getElementById('bts-name');
      if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }, smooth ? 600 : 0);
    }
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('[data-open-request][data-mode="booking"]');
      if (btn && btn.closest('.header')) {
        e.preventDefault();
        e.stopPropagation();
        goApply();
        return;
      }
      var link = e.target.closest && e.target.closest('[data-close-to-apply]');
      if (link) {
        e.preventDefault();
        var close = document.getElementById('closeBooking');
        if (close) close.click();
        goApply();
      }
    }, true);
  }

  function init() { bindReveal(); bindForm(); bindHeaderShortcut(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
