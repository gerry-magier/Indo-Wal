/* ==========================================================================
   Blue whales Timor-Leste – inline request form (#request)
   Uses the calendar selection from script.js (event "twin:selection"),
   sends the request to our inbox via Web3Forms (same service and key as the
   request modal) or opens a prepared WhatsApp message.
   ========================================================================== */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // Editable settings
  // --------------------------------------------------------------------------
  var CONFIG = {
    whatsappNumber: '4915222454651',          // international format, digits only
    whatsappDisplay: '+49 1522 2454651',
    email: 'requesttwinexpeditions@gmail.com',
    openTrip: { start: '2027-10-27', end: '2027-10-31', usdPerPerson: 1500 },
    subjects: {                               // same subjects as the request modal (mail filters)
      private: '🐋 New Expedition Request: Blue Whales Timor Leste',
      open: '🐋 Shared Trip Interest / Waitlist: Blue Whales Timor Leste',
      question: '🐋 New Question: Blue Whales Timor Leste'
    },
    modeMap: { private: 'booking', open: 'shared', question: 'contact' }
  };

  var T = {
    en: {
      type: { private: 'Private boat', open: 'Open Trip', question: 'Just a question' },
      intro: {
        private: 'I would like to request a private boat for the blue whale expedition in Timor-Leste.',
        open: 'I would like to join an Open Trip for the blue whale expedition in Timor-Leste.',
        question: 'I have a question about the blue whale expedition in Timor-Leste.'
      },
      hello: 'Hi Gerret and Bennet,',
      name: 'Name', email: 'Email', whatsapp: 'WhatsApp', guests: 'Guests', dates: 'Dates', price: 'Price shown on the website', message: 'Message',
      terms: 'Terms & Conditions: read and accepted',
      footer: 'Sent from the request form on twinexpeditions.com. Non-binding request.',
      day: 'day', days: 'days',
      pick: {
        none: { private: 'No dates selected yet. <a href="#availability" data-rq-cal>Pick up to five days in the calendar above</a>.',
                open: 'The Open Trip runs from <strong>27 to 31 October 2027</strong>. Want other dates? <a href="#availability" data-rq-cal>Pick them in the calendar</a> and we\'ll put you on the waitlist.',
                question: 'Dates are optional for questions. <a href="#availability" data-rq-cal>Pick them in the calendar</a> if you already have some in mind.' },
        start: 'Start: <strong>{s}</strong>. Now choose an end date in the calendar (up to five days).',
        range: 'Your dates: <strong>{s} – {e}</strong> ({n})',
        openFixed: '<strong>Open Trip 27–31 October 2027</strong> (5 days)',
        waitlist: 'Preferred dates for the waitlist: <strong>{s} – {e}</strong> ({n})',
        privatePrice: 'Private boat: US${usd} / €{eur} in total for your group',
        openPrice: 'US$1,500 (about €1,380) per person for all 5 days',
        waitPrice: 'Open Trips cost US$300 per person per day. We\'ll let you know when there is a date for these days.',
        blocked: 'Some of these days are marked as booked. You can still send the request.',
        change: 'Change in the calendar'
      },
      err: {
        summary: 'Please check the highlighted fields.',
        name: 'Please enter your name.',
        emailEmpty: 'Please enter your email address.',
        emailBad: 'Please enter a valid email address, e.g. name@example.com.',
        type: 'Please choose what you would like.',
        dates: 'Please pick your start and end date in the calendar above.',
        message: 'Please write us your question.',
        terms: 'Please accept the Terms & Conditions to send a request.'
      },
      sending: 'Sending…',
      ok: { private: 'Thanks, your request has arrived.', open: 'Thanks, your request has arrived.', question: 'Thanks, your message has arrived.' },
      okSub: 'We will reply personally by email. Nothing is booked yet.',
      fail: 'Sorry, that didn\'t work. Please try again, or send the text below to us on WhatsApp (' + CONFIG.whatsappDisplay + ') or by email to ' + CONFIG.email + '.',
      waOpened: 'WhatsApp should now be open with your request. It is only sent once you press send in WhatsApp.',
      copy: 'Copy text', copied: 'Copied'
    },
    de: {
      type: { private: 'Privates Boot', open: 'Open Trip', question: 'Nur eine Frage' },
      intro: {
        private: 'ich möchte ein privates Boot für die Blauwal-Expedition in Timor-Leste anfragen.',
        open: 'ich möchte bei einem Open Trip der Blauwal-Expedition in Timor-Leste mitfahren.',
        question: 'ich habe eine Frage zur Blauwal-Expedition in Timor-Leste.'
      },
      hello: 'Hallo Gerret und Bennet,',
      name: 'Name', email: 'E-Mail', whatsapp: 'WhatsApp', guests: 'Gäste', dates: 'Termine', price: 'Preis laut Website', message: 'Nachricht',
      terms: 'Reisebedingungen: gelesen und akzeptiert',
      footer: 'Gesendet über das Anfrageformular auf twinexpeditions.com. Unverbindliche Anfrage.',
      day: 'Tag', days: 'Tage',
      pick: {
        none: { private: 'Noch keine Termine ausgewählt. <a href="#availability" data-rq-cal>Such dir oben im Kalender bis zu fünf Tage aus</a>.',
                open: 'Der Open Trip läuft vom <strong>27. bis 31. Oktober 2027</strong>. Lieber andere Termine? <a href="#availability" data-rq-cal>Such sie dir im Kalender aus</a>, dann setzen wir dich auf die Warteliste.',
                question: 'Termine sind bei Fragen freiwillig. <a href="#availability" data-rq-cal>Wähl sie im Kalender</a>, wenn du schon welche im Kopf hast.' },
        start: 'Start: <strong>{s}</strong>. Wähl jetzt im Kalender noch ein Enddatum (bis zu fünf Tage).',
        range: 'Deine Termine: <strong>{s} – {e}</strong> ({n})',
        openFixed: '<strong>Open Trip 27.–31. Oktober 2027</strong> (5 Tage)',
        waitlist: 'Wunschtermine für die Warteliste: <strong>{s} – {e}</strong> ({n})',
        privatePrice: 'Privates Boot: US${usd} / €{eur} insgesamt für eure Gruppe',
        openPrice: 'US$1.500 (etwa €1.380) pro Person für alle 5 Tage',
        waitPrice: 'Open Trips kosten US$300 pro Person und Tag. Wir melden uns, sobald es für diese Tage einen Termin gibt.',
        blocked: 'Einige dieser Tage sind als belegt markiert. Du kannst trotzdem anfragen.',
        change: 'Im Kalender ändern'
      },
      err: {
        summary: 'Bitte prüf die markierten Felder.',
        name: 'Bitte gib deinen Namen ein.',
        emailEmpty: 'Bitte gib deine E-Mail-Adresse ein.',
        emailBad: 'Bitte gib eine gültige E-Mail-Adresse ein, z. B. name@beispiel.de.',
        type: 'Bitte wähl aus, was du möchtest.',
        dates: 'Bitte wähl oben im Kalender Start- und Enddatum.',
        message: 'Bitte schreib uns deine Frage.',
        terms: 'Bitte akzeptiere die Reisebedingungen, um die Anfrage zu senden.'
      },
      sending: 'Wird gesendet…',
      ok: { private: 'Danke, deine Anfrage ist bei uns angekommen.', open: 'Danke, deine Anfrage ist bei uns angekommen.', question: 'Danke, deine Nachricht ist bei uns angekommen.' },
      okSub: 'Wir melden uns persönlich per E-Mail. Gebucht ist damit noch nichts.',
      fail: 'Das hat leider nicht geklappt. Versuch es bitte noch einmal oder schick uns den Text unten per WhatsApp (' + CONFIG.whatsappDisplay + ') oder per E-Mail an ' + CONFIG.email + '.',
      waOpened: 'WhatsApp sollte sich jetzt mit deiner Anfrage geöffnet haben. Abgeschickt ist sie erst, wenn du dort auf Senden tippst.',
      copy: 'Text kopieren', copied: 'Kopiert'
    }
  };

  var lang = (document.documentElement.lang || 'en').slice(0, 2) === 'de' ? 'de' : 'en';
  var t = T[lang];
  var locale = lang === 'de' ? 'de-DE' : 'en-US';

  function init() {
    var form = document.getElementById('rqForm');
    if (!form) return;
    var section = document.getElementById('request');

    var f = {
      name: form.querySelector('#rq-name'),
      email: form.querySelector('#rq-email'),
      wa: form.querySelector('#rq-wa'),
      typeSet: form.querySelector('#rq-type'),
      guests: form.querySelector('#rq-guests'),
      pick: form.querySelector('#rq-pick'),
      message: form.querySelector('#rq-message'),
      msgOpt: form.querySelector('#rq-message-opt'),
      termsRow: form.querySelector('#rq-terms-row'),
      terms: form.querySelector('#rq-terms'),
      termsLabel: form.querySelector('#rq-terms-row .bts-ack'),
      hp: form.querySelector('#rq-hp'),
      key: form.querySelector('input[name="access_key"]')
    };
    var summary = form.querySelector('#rq-summary');
    var sendBtn = form.querySelector('#rq-send');
    var waBtn = form.querySelector('#rq-wa-btn');
    var ok = document.getElementById('rq-ok');
    var okMsg = document.getElementById('rq-ok-msg');
    var status = document.getElementById('rq-status');
    var statusMsg = document.getElementById('rq-status-msg');
    var statusText = document.getElementById('rq-status-text');
    var copyBtn = document.getElementById('rq-copy');

    var sel = { start: null, end: null, days: 0, persons: 1, openTrip: false, blocked: false, privateUsd: 0, privateEur: 0 };

    function typeValue() {
      var el = form.querySelector('input[name="rqType"]:checked');
      return el ? el.value : '';
    }
    function setType(v) {
      var el = form.querySelector('input[name="rqType"][value="' + v + '"]');
      if (el) { el.checked = true; onType(); }
    }

    function parseIso(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
    function nice(s) {
      var d = parseIso(s);
      return lang === 'de'
        ? d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })
        : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    }
    function ddmmyyyy(s) { var p = s.split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }
    function nDays(n) { return n + ' ' + (n === 1 ? t.day : t.days); }
    function fmt(str, map) { return str.replace(/\{(\w+)\}/g, function (_, k) { return map[k]; }); }
    function money(n) { return n.toLocaleString(locale); }

    function datesText() {
      if (!sel.start) return '';
      if (!sel.end || !sel.days) return nice(sel.start);
      return nice(sel.start) + ' – ' + nice(sel.end) + ' (' + nDays(sel.days) + ')';
    }
    function priceText(type) {
      if (type === 'private' && sel.days) return fmt(t.pick.privatePrice, { usd: money(sel.privateUsd), eur: money(sel.privateEur) });
      if (type === 'open' && (sel.openTrip || !sel.start)) return t.pick.openPrice;
      return '';
    }

    function renderPick() {
      var type = typeValue() || 'private';
      var html;
      var set = false;
      if (!sel.start) {
        html = t.pick.none[type];
      } else if (!sel.end || !sel.days) {
        html = fmt(t.pick.start, { s: nice(sel.start) });
      } else {
        set = true;
        if (type === 'open') html = sel.openTrip ? t.pick.openFixed : fmt(t.pick.waitlist, { s: nice(sel.start), e: nice(sel.end), n: nDays(sel.days) });
        else html = fmt(t.pick.range, { s: nice(sel.start), e: nice(sel.end), n: nDays(sel.days) });
        var price = priceText(type) || (type === 'open' && !sel.openTrip ? t.pick.waitPrice : '');
        if (price) html += '<span class="p">' + price + '</span>';
        if (sel.blocked) html += '<span class="p">' + t.pick.blocked + '</span>';
        html += ' <a href="#availability" data-rq-cal>' + t.pick.change + '</a>';
      }
      f.pick.innerHTML = html;
      f.pick.classList.toggle('set', set);
    }

    function onType() {
      var type = typeValue();
      var needsTerms = type === 'private' || type === 'open';
      f.termsRow.hidden = !needsTerms;
      f.terms.required = needsTerms;
      f.msgOpt.hidden = type === 'question';
      f.message.required = type === 'question';
      // Open Trip without own dates: preselect the fixed Open Trip in the calendar
      if (type === 'open' && !sel.start && window.twinCalendar) window.twinCalendar.preset(CONFIG.openTrip.start, CONFIG.openTrip.end);
      setError('rq-type-err', '', f.typeSet);
      setError('rq-pick-err', '', f.pick);
      renderPick();
    }

    document.addEventListener('twin:selection', function (e) {
      var d = e.detail || {};
      sel = d;
      if (f.guests && String(d.persons) !== f.guests.value) f.guests.value = String(d.persons || 1);
      if (sel.start && sel.end && sel.days) setError('rq-pick-err', '', f.pick);
      renderPick();
    });

    // guests select ↔ calendar guests select
    if (f.guests) {
      f.guests.addEventListener('change', function () {
        var main = document.getElementById('mainPersons');
        if (main) { main.value = f.guests.value; main.dispatchEvent(new Event('change')); }
      });
    }

    form.querySelectorAll('input[name="rqType"]').forEach(function (r) { r.addEventListener('change', onType); });
    f.terms.addEventListener('change', function () {
      if (f.terms.checked) { setError('rq-terms-err', '', f.terms); f.termsLabel.classList.remove('invalid'); }
    });
    [f.name, f.email, f.message].forEach(function (el) {
      el.addEventListener('input', function () { if (el.getAttribute('aria-invalid') === 'true') validate(false, currentChannel); });
    });

    // links inside the date box scroll back to the calendar
    form.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-rq-cal]');
      if (!a) return;
      e.preventDefault();
      var cal = document.getElementById('mainCalendarCard') || document.getElementById('availability');
      if (cal) cal.scrollIntoView({ behavior: smooth() ? 'smooth' : 'auto', block: 'center' });
    });

    function setError(id, msg, target) {
      var box = document.getElementById(id);
      if (box) box.textContent = msg || '';
      if (target) {
        if (msg) target.setAttribute('aria-invalid', 'true');
        else target.removeAttribute('aria-invalid');
      }
    }

    var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    var currentChannel = 'form';

    function validate(focus, channel) {
      var firstBad = null;
      function bad(el) { if (!firstBad) firstBad = el; }
      var type = typeValue();

      if (f.name.value.trim().length < 2) { setError('rq-name-err', t.err.name, f.name); bad(f.name); }
      else setError('rq-name-err', '', f.name);

      var email = f.email.value.trim();
      if (!email && channel === 'form') { setError('rq-email-err', t.err.emailEmpty, f.email); bad(f.email); }
      else if (email && !EMAIL_RE.test(email)) { setError('rq-email-err', t.err.emailBad, f.email); bad(f.email); }
      else setError('rq-email-err', '', f.email);

      if (!type) { setError('rq-type-err', t.err.type, f.typeSet); bad(form.querySelector('input[name="rqType"]')); }
      else setError('rq-type-err', '', f.typeSet);

      if (type === 'private' && !(sel.start && sel.end && sel.days)) { setError('rq-pick-err', t.err.dates, f.pick); bad(f.pick.querySelector('a') || f.pick); }
      else setError('rq-pick-err', '', f.pick);

      if (type === 'question' && !f.message.value.trim()) { setError('rq-message-err', t.err.message, f.message); bad(f.message); }
      else setError('rq-message-err', '', f.message);

      if ((type === 'private' || type === 'open') && !f.terms.checked) { setError('rq-terms-err', t.err.terms, f.terms); f.termsLabel.classList.add('invalid'); bad(f.terms); }
      else { setError('rq-terms-err', '', f.terms); f.termsLabel.classList.remove('invalid'); }

      summary.textContent = firstBad ? t.err.summary : '';
      summary.classList.toggle('show', !!firstBad);
      if (firstBad && focus) { try { firstBad.focus({ preventScroll: false }); } catch (err) { firstBad.focus(); } }
      return !firstBad;
    }

    function effectiveDates(type) {
      // the Open Trip is a fixed date even if the calendar was cleared
      if (type === 'open' && !sel.start) return { start: CONFIG.openTrip.start, end: CONFIG.openTrip.end, text: nice(CONFIG.openTrip.start) + ' – ' + nice(CONFIG.openTrip.end) + ' (' + nDays(5) + ')' };
      return { start: sel.start, end: sel.end && sel.days ? sel.end : null, text: datesText() };
    }

    function buildMessage() {
      var type = typeValue();
      var d = effectiveDates(type);
      var lines = [t.hello, '', t.intro[type], '',
        t.name + ': ' + f.name.value.trim()];
      if (f.email.value.trim()) lines.push(t.email + ': ' + f.email.value.trim());
      if (f.wa.value.trim()) lines.push(t.whatsapp + ': ' + f.wa.value.trim());
      lines.push(t.guests + ': ' + (f.guests ? f.guests.value : '1'));
      if (d.text) lines.push(t.dates + ': ' + d.text + (type === 'open' && sel.start && !sel.openTrip ? ' (waitlist)'.replace('waitlist', lang === 'de' ? 'Warteliste' : 'waitlist') : ''));
      var price = priceText(type);
      if (price) lines.push(t.price + ': ' + price);
      var msg = f.message.value.trim();
      if (msg) lines.push('', t.message + ':', msg);
      if (type !== 'question') lines.push('', t.terms);
      lines.push('', t.footer);
      return lines.join('\n');
    }

    function showFallback(text, msgText) {
      statusMsg.textContent = msgText;
      statusText.value = text;
      copyBtn.textContent = t.copy;
      status.classList.add('show');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      currentChannel = 'form';
      ok.classList.remove('show');
      status.classList.remove('show');
      if (!validate(true, 'form')) return;
      if (f.hp && f.hp.checked) return; // bot

      var type = typeValue();
      var d = effectiveDates(type);
      var text = buildMessage();
      var fd = new FormData();
      fd.append('access_key', f.key.value);
      fd.append('subject', CONFIG.subjects[type]);
      fd.append('from_name', 'Twin Expeditions website');
      fd.append('requestType', CONFIG.modeMap[type]);
      fd.append('name', f.name.value.trim());
      fd.append('email', f.email.value.trim());
      if (f.wa.value.trim()) fd.append('whatsapp', f.wa.value.trim());
      fd.append('tourPersons', f.guests ? f.guests.value : '1');
      if (d.start) fd.append('tourStart', ddmmyyyy(d.start));
      if (d.end) fd.append('tourEnd', ddmmyyyy(d.end));
      var price = priceText(type);
      if (price) fd.append('priceShown', price);
      if (type !== 'question') fd.append('acceptAgb', 'yes');
      fd.append('page', location.pathname);
      fd.append('message', text);

      var old = sendBtn.textContent;
      sendBtn.disabled = true;
      sendBtn.textContent = t.sending;
      var post = window.rqPost || function (body) {
        return fetch('https://api.web3forms.com/submit', { method: 'POST', body: body, headers: { Accept: 'application/json' } })
          .then(function (r) { return r.json(); });
      };
      post(fd).then(function (res) {
        if (!res || !res.success) throw new Error((res && res.message) || 'failed');
        if (window.twinTrack) window.twinTrack('generate_lead', { request_mode: CONFIG.modeMap[type], form: 'request_inline' });
        okMsg.textContent = t.ok[type];
        ok.classList.add('show');
        form.querySelectorAll('input[type=text],input[type=email],input[type=tel],textarea').forEach(function (el) { if (!el.readOnly) el.value = ''; });
        f.terms.checked = false;
        try { ok.focus({ preventScroll: false }); } catch (err) { ok.focus(); }
      }).catch(function () {
        showFallback(text, t.fail);
      }).then(function () {
        sendBtn.disabled = false;
        sendBtn.textContent = old;
      });
    });

    waBtn.addEventListener('click', function () {
      currentChannel = 'wa';
      ok.classList.remove('show');
      if (!validate(true, 'wa')) return;
      var text = buildMessage();
      var url = 'https://wa.me/' + CONFIG.whatsappNumber + '?text=' + encodeURIComponent(text);
      var open = window.rqOpenUrl || function (u) {
        var win = window.open(u, '_blank');
        if (win) { try { win.opener = null; } catch (err) { /* ignore */ } } else window.location.href = u;
      };
      open(url);
      if (window.twinTrack) window.twinTrack('whatsapp_request_open', { request_mode: CONFIG.modeMap[typeValue()], form: 'request_inline' });
      showFallback(text, t.waOpened);
    });

    copyBtn.addEventListener('click', function () {
      var done = function () { copyBtn.textContent = t.copied; };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(statusText.value).then(done, function () { statusText.select(); });
      else { statusText.select(); try { if (document.execCommand('copy')) done(); } catch (err) { /* manual copy */ } }
    });

    // ---------- every "request" button on this page leads to the form ----------
    function smooth() { return !window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    function goForm() {
      var menu = document.getElementById('mobileMenu');
      var burger = document.getElementById('burger');
      if (menu && !menu.hidden && burger) burger.click();
      section.scrollIntoView({ behavior: smooth() ? 'smooth' : 'auto', block: 'start' });
      setTimeout(function () { try { f.name.focus({ preventScroll: true }); } catch (err) { f.name.focus(); } }, smooth() ? 650 : 0);
    }
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('[data-open-request]');
      if (!btn || btn.closest('#bookingView')) return;
      e.preventDefault();
      e.stopPropagation();
      var mode = btn.getAttribute('data-mode') || 'contact';
      if (btn.dataset.start && btn.dataset.end && window.twinCalendar) window.twinCalendar.preset(btn.dataset.start, btn.dataset.end);
      setType(mode === 'booking' ? 'private' : (mode === 'shared' ? 'open' : 'question'));
      if (window.twinTrack) window.twinTrack('open_request_form', { request_mode: mode, form: 'request_inline' });
      goForm();
    }, true);

    if (!typeValue()) setType('private');
    else onType();
    if (window.twinCalendar) window.twinCalendar.emit();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
