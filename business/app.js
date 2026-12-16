// Gracio for business: sign-in with an emailed code (no password) or Google, two-step sign-in (required for business accounts), claim a business,
// your claims and your businesses. Everything is checked again on the server (submit_business_claim and the
// other functions); this page only shows what they answer. Uses the public key, like the app.
(function () {
  'use strict';
  var URL_ = 'https://afjoucvqxxtwfpbpweph.supabase.co';
  var KEY = 'sb_publishable_77n-uOCZ_p2ZI6JreiJylQ_1Mk4igKn';
  var HOME = { lat: 40.9276, lng: -73.9976 }; // Bergenfield, NJ: search starts here
  var STATUS = { pending: 'Being checked', approved: 'Approved', declined: 'Not approved', withdrawn: 'Taken back' };
  var DECLINED = { not_verified: 'We couldn’t confirm it by phone.', not_owner: 'We couldn’t confirm you own or run it.', duplicate: 'It was already claimed or sent twice.', other: '' };
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  var $ = function (id) { return document.getElementById(id); };
  var show = function (id, on) { $(id).hidden = on === false; };
  var hideAll = function () { ['signedOut', 'twoStep', 'home'].forEach(function (s) { $(s).hidden = true; }); };
  var setStatus = function (t) { $('status').textContent = t; };
  // When the view changes, the keyboard and a screen reader go to its heading (or the button you came from), not back to the top of the page (WCAG 2.4.3).
  // still: the page has just scrolled to the top on purpose, so focusing must not move it.
  var focusTo = function (e, still) {
    if (!e) return;
    if (!/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && !e.hasAttribute('tabindex')) e.tabIndex = -1;
    e.focus(still ? { preventScroll: true } : undefined);
  };
  // Says a result out loud without moving the keyboard (the visually hidden #announce, role="status").
  var announce = function (t) { var a = $('announce'); if (!a) return; a.textContent = ''; setTimeout(function () { a.textContent = t; }, 50); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var day = function (t) { return t ? new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : ''; };

  var sb, factorId = null, picked = null, requestId = null, searchTimer = null, searchSeq = 0;

  // How a reply or a change that is not live yet is waiting (Dec 10 2026). Gracio checks replies, changes and
  // pictures automatically, and most go live at once. my_post_checks() lists the signed-in owner's ones that are
  // not live: 'checking' (being checked, live in a moment) or 'held' (waiting for a Gracio moderator). It never
  // says what a check found, and this page never shows more than those two states. A database without the
  // function, or a read that fails, leaves the list empty and the page says "waiting for approval", as before.
  var WAITING = { checking: 'being checked', held: 'waiting for Gracio' };
  var postChecks = {};
  function loadPostChecks() {
    return sb.rpc('my_post_checks').then(function (r) {
      var next = {};
      if (!r.error && Array.isArray(r.data)) {
        r.data.forEach(function (c) { if (c && c.target_id && WAITING[c.outcome]) next[c.kind + ':' + c.target_id] = c.outcome; });
      }
      postChecks = next;
    }, function () { postChecks = {}; });
  }
  // 'checking', 'held' or null (not listed: it waits the old way).
  function waitingAs(kind, id) { return (id && postChecks[kind + ':' + id]) || null; }
  var cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };

  function start() {
    if (!window.supabase) { setStatus('This page couldn’t load. Refresh to try again.'); return; }
    sb = window.supabase.createClient(URL_, KEY, { auth: { persistSession: true, storageKey: 'gracio-business-auth', flowType: 'pkce' } });
    // ?place=<id> from a link in the app goes straight to that business.
    var q = new URLSearchParams(location.search).get('place');
    if (q && UUID.test(q)) { try { sessionStorage.setItem('gracio-business-place', q); } catch (e) {} }
    sb.auth.getSession().then(function (r) { r.data.session ? signedIn(r.data.session) : signedOut(); });
  }

  function signedOut() {
    hideAll();
    $('who').textContent = '';
    show('account', false);
    setStatus('Claim your business and reply to your reviews.');
    emailStep();
    show('signedOut');
  }

  // ---------- sign in with an emailed code (Nov 30): no password ----------
  var sentTo = null, resendTimer = null, sentAt = 0, clockTimer = null;
  var CODE_LASTS = 15 * 60 * 1000; // the same 15 minutes the email says
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  // A problem shows next to what it is about (Dec 2: it used to sit at the very bottom of the page, where
  // Abel never saw it): under the code box while the code step shows, otherwise under the email button.
  function signInProblem(t) {
    var onCode = !$('codeStep').hidden;
    $('codeError').textContent = onCode ? t || '' : '';
    $('signInError').textContent = onCode ? '' : t || '';
    $('emailCode').classList.toggle('bad', onCode && !!t);
  }
  function emailStep() {
    sentTo = null; clearInterval(resendTimer); clearInterval(clockTimer);
    show('codeStep', false); show('emailStep');
    signInProblem('');
  }
  // The code's clock: counts down from 15:00; at 0:00 the box gives way to "That code has expired".
  function expired() {
    clearInterval(clockTimer);
    $('expiredTo').textContent = sentTo || '';
    var wasIn = $('codeLive').contains(document.activeElement);
    show('codeLive', false); show('codeExpired');
    if (wasIn) focusTo($('resendExpired'));
  }
  function clock() {
    var left = Math.max(0, Math.ceil((sentAt + CODE_LASTS - Date.now()) / 1000));
    $('codeLeft').textContent = Math.floor(left / 60) + ':' + (left % 60 < 10 ? '0' : '') + (left % 60);
    if (left <= 0) expired();
  }
  function startClock() {
    sentAt = Date.now();
    clearInterval(clockTimer);
    show('codeExpired', false); show('codeLive');
    clock();
    clockTimer = setInterval(clock, 1000);
  }
  function resendWait() {
    var left = 60, b = $('resend');
    clearInterval(resendTimer);
    b.disabled = true; b.textContent = 'Send again in 1:00';
    resendTimer = setInterval(function () {
      left -= 1;
      if (left <= 0) { clearInterval(resendTimer); b.disabled = false; b.textContent = 'Send a new code'; return; }
      b.textContent = 'Send again in 0:' + (left < 10 ? '0' : '') + left;
    }, 1000);
  }
  function sendCode(address, button) {
    address = String(address || '').trim().toLowerCase();
    if (!EMAIL.test(address)) { signInProblem('Enter your email address, like name@yourbusiness.com.'); return; }
    signInProblem('');
    button.disabled = true;
    sb.auth.signInWithOtp({ email: address, options: { emailRedirectTo: location.origin + '/business/', shouldCreateUser: true } }).then(function (r) {
      button.disabled = false;
      if (r.error) {
        var t = ((r.error.code || '') + ' ' + (r.error.message || '')).toLowerCase();
        signInProblem(r.error.status === 429 || t.indexOf('rate limit') >= 0 || t.indexOf('security purposes') >= 0
          ? 'A code was sent a moment ago. Wait a minute, then try again.'
          : t.indexOf('signups not allowed') >= 0 || t.indexOf('signup_disabled') >= 0 || t.indexOf('email_provider_disabled') >= 0
          ? 'Email sign-in isn’t open yet. Please use Google for now.'
          : 'We couldn’t send the code. Check your connection and try again.');
        return;
      }
      sentTo = address;
      $('sentTo').textContent = address;
      $('emailCode').value = '';
      show('emailStep', false); show('codeStep');
      signInProblem('');
      startClock();
      resendWait();
      $('emailCode').focus();
    }, function () { button.disabled = false; signInProblem('We couldn’t send the code. Check your connection and try again.'); });
  }
  function checkCode() {
    var code = $('emailCode').value.replace(/\D/g, '');
    if (!sentTo) return;
    if (code.length !== 6) { signInProblem('Enter the 6-digit code from the email.'); return; }
    signInProblem('');
    $('checkCode').disabled = true;
    sb.auth.verifyOtp({ email: sentTo, token: code, type: 'email' }).then(function (r) {
      $('checkCode').disabled = false;
      if (r.error || !r.data || !r.data.session) {
        if (r.error && r.error.status === 429) { signInProblem('Too many tries. Wait a few minutes, then send a new code.'); return; }
        // Too old, or just wrong? This page knows when it asked for the code.
        if (Date.now() - sentAt >= CODE_LASTS) { expired(); return; }
        signInProblem('That code doesn’t match. Check the newest email from Gracio and try again.');
        $('emailCode').select();
        return;
      }
      emailStep();
      $('signInEmail').value = '';
      signedIn(r.data.session);
    }, function () { $('checkCode').disabled = false; signInProblem('We couldn’t check the code. Check your connection and try again.'); });
  }
  $('sendCode').onclick = function () { sendCode($('signInEmail').value, $('sendCode')); };
  $('signInEmail').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('sendCode').click(); });
  $('resend').onclick = function () { if (sentTo) sendCode(sentTo, $('resend')); };
  $('resendExpired').onclick = function () { if (sentTo) sendCode(sentTo, $('resendExpired')); };
  $('otherEmail').onclick = emailStep;
  $('checkCode').onclick = checkCode;
  $('emailCode').addEventListener('input', function () { if ($('emailCode').value.replace(/\D/g, '').length === 6) checkCode(); });
  $('emailCode').addEventListener('keydown', function (e) { if (e.key === 'Enter') checkCode(); });

  $('google').onclick = function () {
    $('signInError').textContent = '';
    sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/business/' } }).then(function (r) {
      if (r.error) $('signInError').textContent = r.error.message;
    });
  };

  $('signOut').onclick = function () {
    sb.auth.signOut().finally(function () { picked = null; signedOut(); });
  };

  function signedIn(session) {
    $('who').textContent = session.user.email || '';
    show('account');
    sb.auth.mfa.getAuthenticatorAssuranceLevel().then(function (r) {
      if (r.data && r.data.currentLevel === 'aal2') enter();
      else twoStep();
    }, twoStep);
  }

  // ---------- two-step sign-in ----------
  function twoStep() {
    hideAll();
    setStatus('One more step.');
    $('twoStepError').textContent = '';
    $('code').value = '';
    show('enroll', false);
    show('twoStep');
    sb.auth.mfa.listFactors().then(function (r) {
      if (r.error) { $('twoStepError').textContent = r.error.message; return; }
      var ready = (r.data.totp || [])[0];
      if (ready) { factorId = ready.id; $('askCode').textContent = 'Enter the 6-digit code from your authenticator app.'; $('code').focus(); return; }
      // First time: clear any unfinished setup, then show a new code to scan.
      var unfinished = (r.data.all || []).filter(function (f) { return f.factor_type === 'totp' && f.status !== 'verified'; });
      return Promise.all(unfinished.map(function (f) { return sb.auth.mfa.unenroll({ factorId: f.id }); })).then(function () {
        return sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Gracio business ' + new Date().toISOString().slice(0, 16) });
      }).then(function (en) {
        if (en.error) { $('twoStepError').textContent = en.error.message; return; }
        factorId = en.data.id;
        $('qr').src = en.data.totp.qr_code;
        $('secret').textContent = en.data.totp.secret;
        $('askCode').textContent = 'Then enter the 6-digit code it shows.';
        show('enroll');
        $('code').focus();
      });
    });
  }

  $('verify').onclick = function () {
    var code = $('code').value.replace(/\D/g, '');
    if (code.length !== 6 || !factorId) { $('twoStepError').textContent = 'Enter the 6-digit code.'; return; }
    $('twoStepError').textContent = '';
    $('verify').disabled = true;
    sb.auth.mfa.challengeAndVerify({ factorId: factorId, code: code }).then(function (r) {
      $('verify').disabled = false;
      if (r.error) { $('twoStepError').textContent = 'That code didn’t work. Check the time on your phone and try the newest code.'; return; }
      enter();
    });
  };
  $('code').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('verify').click(); });

  // ---------- signed in ----------
  function enter() {
    hideAll();
    setStatus('');
    show('home');
    loadMine();
    var p = null;
    try { p = sessionStorage.getItem('gracio-business-place'); sessionStorage.removeItem('gracio-business-place'); } catch (e) {}
    if (p) {
      sb.from('places').select('id, name, town, address, phone').eq('id', p).maybeSingle().then(function (r) { if (r.data) pick(r.data); });
    }
  }

  // back: { id, kind } when coming back from a business's reviews or details, so the keyboard returns to the button that opened them.
  function loadMine(back) {
    sb.rpc('my_businesses').then(function (r) {
      var list = $('owned');
      var returnTo = null;
      list.textContent = '';
      (r.data || []).forEach(function (b) {
        var li = el('li', 'card');
        li.appendChild(el('strong', null, b.place_name));
        li.appendChild(el('span', 'small', [b.town, 'since ' + day(b.since)].filter(Boolean).join(' · ')));
        var open = el('button', 'link', 'Reviews and replies');
        open.type = 'button';
        open.onclick = function () { openReviews(b); };
        li.appendChild(open);
        var details = el('button', 'link', 'Business details');
        details.type = 'button';
        details.onclick = function () { openDetails(b); };
        li.appendChild(details);
        // The daily email about new reviews (on unless switched off).
        var daily = el('label', 'check');
        var box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = b.digest_email !== false;
        box.onchange = function () {
          box.disabled = true;
          sb.rpc('set_review_digest', { p_place_id: b.place_id, p_on: box.checked }).then(function (w) {
            box.disabled = false;
            if (w.error) { box.checked = !box.checked; alert(w.error.message); }
          });
        };
        daily.appendChild(box);
        daily.appendChild(document.createTextNode(' Email me when there are new reviews (once a day, at 10 AM)'));
        li.appendChild(daily);
        list.appendChild(li);
        if (back && back.id === b.place_id) returnTo = back.kind === 'details' ? details : open;
      });
      show('ownedBox', !!(r.data && r.data.length));
      if (back) focusTo(returnTo || $('status'));
    });
    sb.rpc('my_business_claims').then(function (r) {
      var list = $('claims');
      list.textContent = '';
      (r.data || []).forEach(function (c) {
        var li = el('li', 'card');
        li.appendChild(el('strong', null, c.place_name));
        var line = [c.town, 'sent ' + day(c.submitted_at)].filter(Boolean).join(' · ');
        li.appendChild(el('span', 'small', line));
        var st = el('span', 'pill ' + c.status, STATUS[c.status] || c.status);
        li.appendChild(st);
        if (c.status === 'declined' && DECLINED[c.decision_code]) li.appendChild(el('p', 'small', DECLINED[c.decision_code] + ' Questions? Email support@gracioapp.com.'));
        if (c.status === 'pending') {
          // Who calls whom (Abel, Dec 2: "Waiting for our call" did not say).
          if (c.listing_phone) {
            li.appendChild(el('p', 'small claim-next', 'We’ll call the business at ' + c.listing_phone + ', the number on its Gracio listing, and ask for you by name, usually within a few business days. There is nothing you need to do.'));
            li.appendChild(el('p', 'small claim-next', 'Wrong or old number? Email support@gracioapp.com with another way to confirm.'));
          } else if (c.listing_phone === null) {
            // The listing has no number to call.
            li.appendChild(el('p', 'small claim-next', 'This business has no phone number on its Gracio listing, so we can’t confirm by calling. Email support@gracioapp.com with another way to confirm you run it.'));
          } else {
            li.appendChild(el('p', 'small claim-next', 'We’ll call the business on the phone number shown on its Gracio listing and ask for you by name, usually within a few business days. There is nothing you need to do.'));
            li.appendChild(el('p', 'small claim-next', 'Wrong or old number on the listing? Email support@gracioapp.com with another way to confirm.'));
          }
          var b = el('button', 'link', 'Take back');
          b.type = 'button';
          b.onclick = function () {
            if (!confirm('Take back your claim for ' + c.place_name + '?')) return;
            b.disabled = true;
            sb.rpc('withdraw_business_claim', { p_claim_id: c.id }).then(function (w) {
              if (w.error) { b.disabled = false; alert(w.error.message); return; }
              loadMine();
            });
          };
          li.appendChild(b);
        }
        list.appendChild(li);
      });
      show('claimsBox', !!(r.data && r.data.length));
    });
  }

  // ---------- business details ----------
  var DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
  var EDIT_DECLINED = { wrong_info: 'It didn’t look right to us.', not_allowed: 'It isn’t allowed on Gracio.', promotion: 'It was advertising.', other: '' };
  var FIELD_NAMES = { phone: 'Phone', website: 'Website', about: 'Description', hours: 'Hours', picture: 'Business picture' };
  var detailsPlace = null, detailsReq = null;

  // One row per day: Open / Closed, then from and to.
  (function buildHours() {
    var box = $('dHours');
    DAYS.forEach(function (d) {
      var row = el('div', 'hours-row');
      var name = el('span', 'day', d[1]);
      var closed = el('label', 'closed');
      var cb = el('input'); cb.type = 'checkbox'; cb.id = 'h-' + d[0] + '-closed';
      closed.appendChild(cb); closed.appendChild(document.createTextNode(' Closed'));
      cb.setAttribute('aria-label', d[1] + ' closed'); // seven boxes all named "Closed" didn't say which day (WCAG 1.3.1)
      var from = el('input'); from.type = 'time'; from.id = 'h-' + d[0] + '-open'; from.value = '09:00'; from.setAttribute('aria-label', d[1] + ' opens');
      var to = el('input'); to.type = 'time'; to.id = 'h-' + d[0] + '-close'; to.value = '17:00'; to.setAttribute('aria-label', d[1] + ' closes');
      var dash = el('span', 'small', 'to');
      cb.onchange = function () { from.disabled = to.disabled = cb.checked; };
      [name, closed, from, dash, to].forEach(function (x) { row.appendChild(x); });
      box.appendChild(row);
    });
  })();
  $('dHoursOn').onchange = function () {
    var on = $('dHoursOn').checked;
    show('dHours', on); show('dNoteLabel', on); show('dNote', on);
  };
  $('dAbout').oninput = function () { $('dAboutCount').textContent = $('dAbout').value.length + ' / 300'; };

  function openDetails(b) {
    detailsPlace = b;
    setStatus('');
    ['ownedBox', 'claimsBox', 'claimArea'].forEach(function (id) { show(id, false); });
    $('detailsTitle').textContent = 'Details of ' + b.place_name;
    $('dError').textContent = '';
    show('detailsBox');
    loadPicture();
    loadDetails();
    window.scrollTo(0, 0);
    focusTo($('detailsTitle'), true);
  }

  $('detailsBack').onclick = function () {
    var was = detailsPlace;
    detailsPlace = null;
    show('detailsBox', false);
    show('claimArea');
    loadMine(was && { id: was.place_id, kind: 'details' });
  };

  function fillHours(h) {
    $('dHoursOn').checked = !!h;
    DAYS.forEach(function (d) {
      var r = h && h[d[0]] && h[d[0]][0];
      var cb = $('h-' + d[0] + '-closed');
      cb.checked = !!h && !r;
      $('h-' + d[0] + '-open').value = r ? r.open : '09:00';
      $('h-' + d[0] + '-close').value = r ? r.close : '17:00';
      cb.onchange();
    });
    $('dNote').value = (h && h.note) || '';
    $('dHoursOn').onchange();
  }

  // ---------- business picture ----------
  // The ready-made pictures (the gold bow tie is not one: a business must not look like Gracio answering).
  // The same five the app draws (src/components/BusinessPicture.tsx there); initials worked out the same way.
  // Nothing is saved or sent until "Save picture" is pressed (Abel, Dec 2): tapping a ready-made one only selects
  // it, and a picture of the owner's own is first cut and adjusted here (move, zoom, turn).
  var PICTURES = [['initials_plum', 'Initials, plum'], ['initials_teal', 'Initials, teal'], ['letter_ivory', 'Letter, ivory'], ['category', 'Your category'], ['shopfront', 'Shop front']];
  var SKIP_WORDS = { the: 1, a: 1, an: 1, and: 1, of: 1, at: 1, 'in': 1, on: 1, 'for': 1, by: 1, '&': 1 };
  function initials(name) {
    var words = String(name || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/['’`.]/g, '').split(/[^\p{L}\p{N}&]+/u).filter(Boolean);
    var telling = words.filter(function (w) { return !SKIP_WORDS[w.toLowerCase()]; });
    var use = (telling.length ? telling : words.filter(function (w) { return w !== '&'; })).slice(0, 2);
    return use.map(function (w) { return Array.from(w)[0].toUpperCase(); }).join('') || '•';
  }
  function iconSvg(key) {
    var set = window.GRACIO_ICONS || { box: 512, icons: {} };
    var icon = set.icons[key] || set.icons.misc;
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + set.box + ' ' + set.box);
    svg.setAttribute('aria-hidden', 'true');
    if (icon) { var path = document.createElementNS(NS, 'path'); path.setAttribute('d', icon.d); svg.appendChild(path); }
    return svg;
  }
  function pictureTile(kind, name, cat) {
    var tile = el('span', 'bp ' + kind);
    if (kind === 'category') tile.appendChild(iconSvg(cat));
    else if (kind === 'shopfront') tile.appendChild(iconSvg('shopfront'));
    else tile.textContent = kind === 'letter_ivory' ? Array.from(initials(name))[0] : initials(name);
    return tile;
  }

  var PICTURE_BUCKET = 'business-pictures', PICTURE_SIZE = 512;
  // approved / pending: the files that show and that wait (everything else in the folder is old and is cleared).
  // saved: the ready-made picture in use now ('own' for an uploaded one). choice: what is selected but not saved.
  var pictureState = { approved: null, pending: null, known: false, detailsKnown: false, saved: null, choice: null, waiting: false };
  var edit = null; // the owner's own picture being adjusted: { img, zoom, x, y, turn }
  function newId() { return crypto.randomUUID ? crypto.randomUUID() : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, function (c) { return (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16); }); }
  // Old files (replaced, declined or taken back) are removed once we know which one shows and which one waits.
  function tidyPictures(forPlace) {
    if (!pictureState.known || !pictureState.detailsKnown || detailsPlace !== forPlace) return;
    var keep = [pictureState.approved, pictureState.pending].filter(Boolean);
    sb.storage.from(PICTURE_BUCKET).list(forPlace.place_id, { limit: 100 }).then(function (r) {
      var old = (r.data || []).map(function (f) { return forPlace.place_id + '/' + f.name; }).filter(function (n) { return keep.indexOf(n) < 0; });
      if (old.length) sb.storage.from(PICTURE_BUCKET).remove(old);
    });
  }
  function pictureNotice(text, kind) {
    var n = $('picNotice');
    n.textContent = text || '';
    n.className = 'pic-notice' + (kind ? ' ' + kind : '');
    show('picNotice', !!text);
    if (text && n.scrollIntoView) n.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  // What "Save picture" would do right now, and whether it can.
  function pictureButtons() {
    var c = pictureState.choice;
    var changed = !!c && (c === 'own' ? !!edit : c !== pictureState.saved);
    $('picSave').disabled = !changed || (c === 'own' && pictureState.waiting);
    $('picSave').textContent = c === 'own' ? 'Send picture for approval' : 'Save picture';
    show('picUnsaved', changed);
    $('picUpload').disabled = pictureState.waiting;
    show('picWait', pictureState.waiting);
    $('picChoices').querySelectorAll('.pic-choice').forEach(function (x) { x.setAttribute('aria-checked', String(x.dataset.picture === (c || pictureState.saved))); });
  }

  // ----- adjusting the owner's own picture: a square window onto it; drag to move, slide to zoom, turn by quarters -----
  function turned() { return edit.turn % 2 === 1; }
  function drawPicture(canvas) {
    var N = canvas.width, g = canvas.getContext('2d');
    var w = edit.img.naturalWidth, h = edit.img.naturalHeight;
    var s = (N / Math.min(w, h)) * edit.zoom;
    // Keep the picture covering the whole square.
    var spanX = ((turned() ? h : w) * s - N) / 2, spanY = ((turned() ? w : h) * s - N) / 2;
    edit.x = Math.max(-spanX / N, Math.min(spanX / N, edit.x));
    edit.y = Math.max(-spanY / N, Math.min(spanY / N, edit.y));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, N, N);
    g.translate(N / 2 + edit.x * N, N / 2 + edit.y * N);
    g.rotate(edit.turn * Math.PI / 2);
    g.scale(s, s);
    g.drawImage(edit.img, -w / 2, -h / 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  function openEditor(img) {
    edit = { img: img, zoom: 1, x: 0, y: 0, turn: 0 };
    $('picZoom').value = '1';
    show('picEditor');
    drawPicture($('picCanvas'));
    pictureState.choice = 'own';
    pictureNotice('');
    pictureButtons();
    $('picEditor').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function closeEditor() { edit = null; show('picEditor', false); }
  function readPicture(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('That file couldn’t be read.')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('That file isn’t a picture we can use. Try a JPEG or PNG.')); };
        img.onload = function () {
          if (Math.min(img.naturalWidth, img.naturalHeight) < 128) reject(new Error('That picture is too small. Choose one at least 128 pixels wide and tall.'));
          else resolve(img);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }
  (function () {
    var canvas = $('picCanvas'), drag = null;
    canvas.onpointerdown = function (e) { if (!edit) return; drag = { px: e.clientX, py: e.clientY, x: edit.x, y: edit.y }; canvas.setPointerCapture(e.pointerId); };
    canvas.onpointermove = function (e) {
      if (!drag || !edit) return;
      var shown = canvas.getBoundingClientRect().width;
      edit.x = drag.x + (e.clientX - drag.px) / shown;
      edit.y = drag.y + (e.clientY - drag.py) / shown;
      drawPicture(canvas);
    };
    canvas.onpointerup = canvas.onpointercancel = function () { drag = null; };
    // Arrow keys move it too, for people not using a pointer.
    canvas.onkeydown = function (e) {
      var step = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] }[e.key];
      if (!step || !edit) return;
      e.preventDefault();
      edit.x += step[0]; edit.y += step[1];
      drawPicture(canvas);
    };
    $('picZoom').oninput = function () { if (!edit) return; edit.zoom = Number($('picZoom').value) || 1; drawPicture(canvas); };
    $('picRotate').onclick = function () { if (!edit) return; edit.turn = (edit.turn + 1) % 4; edit.x = 0; edit.y = 0; drawPicture(canvas); };
    $('picCancel').onclick = function () { closeEditor(); pictureState.choice = null; pictureNotice(''); pictureButtons(); };
  })();
  $('picUpload').onclick = function () { $('picFile').value = ''; $('picFile').click(); };
  $('picFile').onchange = function () {
    var file = $('picFile').files && $('picFile').files[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { pictureNotice('That file is too big. Choose a picture under 20 MB.', 'bad'); return; }
    readPicture(file).then(openEditor, function (e) { pictureNotice(e.message, 'bad'); });
  };
  $('picSave').onclick = function () {
    var forPlace = detailsPlace, c = pictureState.choice, btn = $('picSave');
    if (!c) return;
    btn.disabled = true;
    if (c !== 'own') {
      pictureNotice('Saving…');
      sb.rpc('set_business_picture', { p_place_id: forPlace.place_id, p_picture: c }).then(function (w) {
        if (detailsPlace !== forPlace) return;
        if (w.error) { pictureNotice(w.error.message, 'bad'); pictureButtons(); return; }
        pictureState.saved = c;
        pictureState.choice = null;
        pictureState.approved = null;
        var own = $('picChoices').querySelector('.pic-choice.own');
        if (own) own.remove();
        tidyPictures(forPlace);
        pictureButtons();
        pictureNotice('Saved. People see your new picture the next time they open the Gracio app.', 'good');
      });
      return;
    }
    // The owner's own picture: made into a 512 by 512 JPEG as adjusted above, uploaded, then sent for approval.
    pictureNotice('Sending your picture…');
    var out = document.createElement('canvas');
    out.width = out.height = PICTURE_SIZE;
    drawPicture(out);
    var path = forPlace.place_id + '/' + newId() + '.jpg';
    new Promise(function (resolve, reject) { out.toBlob(function (blob) { blob ? resolve(blob) : reject(new Error('That picture couldn’t be prepared.')); }, 'image/jpeg', 0.86); }).then(function (blob) {
      return sb.storage.from(PICTURE_BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false }).then(function (u) {
        if (u.error) throw new Error('The picture couldn’t be uploaded. Please try again.');
        return sb.rpc('submit_place_edit', { p_place_id: forPlace.place_id, p_changes: { picture: path }, p_request_id: newId() }).then(function (r) {
          if (r.error) { sb.storage.from(PICTURE_BUCKET).remove([path]); throw new Error(r.error.message); }
          // What became of it: the answer says whether it is live already, and my_post_checks() how it waits.
          var sentEdit = r.data && typeof r.data === 'object' ? r.data : { id: typeof r.data === 'string' ? r.data : null };
          return loadPostChecks().then(function () { return sentEdit; });
        });
      });
    }).then(function (sentEdit) {
      if (detailsPlace !== forPlace) return;
      closeEditor();
      pictureState.choice = null;
      var live = sentEdit.status === 'approved', how = live ? null : waitingAs('edit', sentEdit.id);
      // Live already: the tiles are read again first (that clears the notice, which is written just below).
      if (live) loadPicture();
      pictureState.waiting = !live;
      pictureButtons();
      pictureNotice(live ? 'Your picture is live. People see it the next time they open the Gracio app.'
        : how === 'checking' ? 'Your picture was sent and is being checked. It usually shows within a few minutes; your current picture stays until then.'
        : how === 'held' ? 'Your picture was sent and is waiting for Gracio. You’ll get a message when it’s decided; your current picture stays until then.'
        : 'Your picture was sent. Gracio checks every picture before it shows, usually within a day. You’ll get a message when it’s decided; your current picture stays until then.', 'good');
      loadDetails();
    }, function (e) {
      pictureButtons();
      pictureNotice(e && e.message ? e.message : 'Something went wrong. Please try again.', 'bad');
    });
  };

  function loadPicture() {
    var forPlace = detailsPlace, box = $('picChoices');
    box.textContent = '';
    closeEditor();
    pictureNotice('');
    pictureState = { approved: null, pending: null, known: false, detailsKnown: false, saved: null, choice: null, waiting: false };
    pictureButtons();
    sb.rpc('place_pictures', { p_place_ids: [forPlace.place_id] }).then(function (r) {
      if (detailsPlace !== forPlace) return;
      if (r.error) { pictureNotice(r.error.message, 'bad'); return; }
      var row = (r.data || [])[0] || {};
      pictureState.saved = row.picture || 'initials_plum';
      pictureState.approved = row.picture === 'own' ? row.path : null;
      pictureState.known = true;
      tidyPictures(forPlace);
      // The owner's own approved picture, shown as the one in use. Saving a ready-made one replaces it.
      if (row.picture === 'own' && row.path) {
        var mine = el('span', 'pic-choice own');
        mine.setAttribute('role', 'radio');
        mine.dataset.picture = 'own';
        var frame = el('span', 'bp own');
        var img = document.createElement('img');
        img.alt = '';
        frame.appendChild(img);
        mine.appendChild(frame);
        mine.appendChild(el('span', '', 'Your picture'));
        box.appendChild(mine);
        sb.storage.from(PICTURE_BUCKET).createSignedUrl(row.path, 3600).then(function (u) { if (u.data && u.data.signedUrl) img.src = u.data.signedUrl; });
      }
      PICTURES.forEach(function (p) {
        var b = el('button', 'pic-choice');
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.dataset.picture = p[0];
        b.appendChild(pictureTile(p[0], forPlace.place_name, row.category || 'misc'));
        b.appendChild(el('span', '', p[1]));
        // Selecting is not saving: "Save picture" does that.
        b.onclick = function () {
          closeEditor();
          pictureState.choice = p[0] === pictureState.saved ? null : p[0];
          pictureNotice('');
          pictureButtons();
        };
        box.appendChild(b);
      });
      pictureButtons();
    });
  }

  // sent: just after "Send changes", so the new state is also said out loud.
  function loadDetails(sent) {
    var forPlace = detailsPlace;
    // How a waiting change is waiting is read alongside (it never fails: see loadPostChecks).
    Promise.all([sb.rpc('business_place_details', { p_place_id: forPlace.place_id }), loadPostChecks()]).then(function (both) {
      var r = both[0];
      if (detailsPlace !== forPlace) return;
      if (r.error) { $('dError').textContent = r.error.message; return; }
      var d = (r.data || [])[0] || {};
      pictureState.pending = (d.pending_changes && d.pending_changes.picture) || null;
      pictureState.detailsKnown = true;
      tidyPictures(forPlace);
      // One change at a time waits for approval (the same rule as the details below).
      pictureState.waiting = !!d.pending_id;
      pictureButtons();
      $('dPhone').value = d.phone || '';
      $('dWebsite').value = d.website || '';
      $('dAbout').value = d.about || '';
      $('dAbout').oninput();
      fillHours(d.hours);
      detailsReq = crypto.randomUUID ? crypto.randomUUID() : null;
      var st = $('detailsState');
      st.textContent = '';
      if (d.pending_id) {
        // Being checked (live in a moment), waiting for Gracio, or, when the database doesn't say, as before.
        var how = waitingAs('edit', d.pending_id);
        st.appendChild(el('span', 'pill', 'Changes ' + (WAITING[how] || 'waiting for approval')));
        if (how === 'checking') st.appendChild(el('p', 'small', 'They’re checked automatically and usually show within a few minutes.'));
        if (how === 'held') st.appendChild(el('p', 'small', 'A Gracio moderator will look at them. You’ll get a message when it’s decided.'));
        st.appendChild(el('p', 'small', (how === 'checking' ? 'Being checked: ' : 'Waiting: ') + Object.keys(d.pending_changes || {}).map(function (k) { return FIELD_NAMES[k] || k; }).join(', ') + ' · sent ' + day(d.pending_at)));
        var back = el('button', 'link', 'Take back');
        back.type = 'button';
        back.onclick = function () {
          if (!confirm('Take back these changes before they’re live?')) return;
          back.disabled = true;
          sb.rpc('withdraw_place_edit', { p_edit_id: d.pending_id }).then(function (w) {
            if (w.error) { back.disabled = false; alert(w.error.message); return; }
            loadDetails();
            focusTo($('detailsTitle')); // Take back goes away with the changes
          });
        };
        st.appendChild(back);
      } else if (d.last_status === 'declined') {
        st.appendChild(el('span', 'pill declined', 'Your last changes weren’t approved'));
        if (EDIT_DECLINED[d.last_code]) st.appendChild(el('p', 'small', EDIT_DECLINED[d.last_code] + ' You can send new ones.'));
      } else if (d.last_status === 'approved') {
        st.appendChild(el('span', 'pill approved', 'Your last changes are live · ' + day(d.last_decided_at)));
      }
      show('detailsState', !!st.children.length);
      show('detailsForm', !d.pending_id);
      var pill = st.querySelector('.pill');
      if (sent === true) announce('Changes sent.' + (pill ? ' ' + pill.textContent + '.' : ''));
    });
  }

  $('dSend').onclick = function () {
    var err = $('dError');
    err.textContent = '';
    var changes = { phone: $('dPhone').value.trim(), website: $('dWebsite').value.trim(), about: $('dAbout').value.trim() };
    if ($('dHoursOn').checked) {
      var h = {};
      for (var i = 0; i < DAYS.length; i++) {
        var d = DAYS[i][0];
        if ($('h-' + d + '-closed').checked) { h[d] = []; continue; }
        var o = $('h-' + d + '-open').value, c = $('h-' + d + '-close').value;
        if (!o || !c || o === c) { err.textContent = 'Check the hours for ' + DAYS[i][1] + '.'; return; }
        h[d] = [{ open: o, close: c }];
      }
      if ($('dNote').value.trim()) h.note = $('dNote').value.trim();
      changes.hours = h;
    }
    $('dSend').disabled = true;
    sb.rpc('submit_place_edit', { p_place_id: detailsPlace.place_id, p_changes: changes, p_request_id: detailsReq }).then(function (r) {
      $('dSend').disabled = false;
      if (r.error) { err.textContent = r.error.message; return; }
      loadDetails(true);
      window.scrollTo(0, 0);
      focusTo($('detailsTitle'), true); // the form is replaced by its state, so the keyboard would be lost
    });
  };

  // ---------- reviews and replies ----------
  var REPLY_DECLINED = { not_respectful: 'It wasn’t respectful.', private_info: 'It shared private details about the customer.', off_topic: 'It didn’t answer the review.', promotion: 'It was advertising.', other: '' };
  var place = null, reviewsShown = 0, PAGE = 10;


  function openReviews(b) {
    place = b;
    setStatus('');
    ['ownedBox', 'claimsBox', 'claimArea'].forEach(function (id) { show(id, false); });
    $('reviewsTitle').textContent = 'Reviews of ' + b.place_name;
    $('reviews').textContent = '';
    $('reviewsError').textContent = '';
    reviewsShown = 0;
    show('reviewsBox');
    loadReviews();
    window.scrollTo(0, 0);
    focusTo($('reviewsTitle'), true);
  }

  $('backToHome').onclick = function () {
    var was = place;
    place = null;
    show('reviewsBox', false);
    show('claimArea');
    loadMine(was && { id: was.place_id, kind: 'reviews' }); // shows your businesses and claims again
  };

  $('moreReviews').onclick = loadReviews;

  function loadReviews() {
    var forPlace = place;
    $('moreReviews').disabled = true;
    // How each waiting reply is waiting is read alongside (it never fails: see loadPostChecks).
    Promise.all([sb.rpc('business_reviews', { p_place_id: forPlace.place_id, p_limit: PAGE, p_offset: reviewsShown }), loadPostChecks()]).then(function (both) {
      var r = both[0];
      $('moreReviews').disabled = false;
      if (place !== forPlace) return;
      if (r.error) { $('reviewsError').textContent = r.error.message; return; }
      var rows = r.data || [];
      if (!reviewsShown && !rows.length) $('reviews').appendChild(el('li', 'small', 'No reviews yet.'));
      rows.forEach(function (v) { $('reviews').appendChild(reviewItem(v)); });
      reviewsShown += rows.length;
      show('moreReviews', rows.length === PAGE);
    });
  }

  function reviewItem(v) {
    var li = el('li', 'card review');
    li.appendChild(el('strong', null, v.reviewer));
    li.appendChild(el('span', 'small', v.service + ' of 5 · ' + day(v.reviewed_at) + (v.verified ? ' · Verified visit' : '')));
    if (v.comment) li.appendChild(el('p', 'quote', v.comment));
    // The private shout-out (Dec 14 2026, Abel): the reviewer thanked someone by name. Only the business and the
    // reviewer see it; it is not on the review in the app.
    if (v.shout_out) {
      var shout = el('p', 'shout');
      shout.appendChild(el('strong', null, 'Private shout-out: ' + v.shout_out));
      shout.appendChild(el('span', 'small', ' Only you and the reviewer see this. It isn’t on the review.'));
      li.appendChild(shout);
    }
    var state = el('div', 'reply-state');
    li.appendChild(state);
    var takeBack = function (id, label, ask) {
      var b = el('button', 'link', label);
      b.type = 'button';
      b.onclick = function () {
        if (!confirm(ask)) return;
        b.disabled = true;
        sb.rpc('withdraw_business_reply', { p_reply_id: id }).then(function (w) {
          if (w.error) { b.disabled = false; alert(w.error.message); return; }
          refresh(li, v.review_id, label === 'Take it down' ? 'Reply taken down.' : 'Reply taken back.');
        });
      };
      return b;
    };
    if (v.reply_id) {
      state.appendChild(el('span', 'pill approved', 'Your reply, shown in the app'));
      state.appendChild(el('p', 'quote', v.reply_body));
      state.appendChild(takeBack(v.reply_id, 'Take it down', 'Take down your reply? It disappears from the app.'));
    }
    if (v.pending_id) {
      // Being checked (live in a moment), waiting for Gracio, or, when the database doesn't say, as before.
      var how = waitingAs('reply', v.pending_id), words = WAITING[how] || 'waiting for approval';
      state.appendChild(el('span', 'pill', v.reply_id ? 'New reply ' + words : cap(words)));
      state.appendChild(el('p', 'quote', v.pending_body));
      if (how === 'checking') state.appendChild(el('p', 'small', 'It’s checked automatically and usually shows within a few minutes.'));
      if (how === 'held') state.appendChild(el('p', 'small', 'A Gracio moderator will look at it. You’ll get a message when it’s decided.'));
      state.appendChild(takeBack(v.pending_id, 'Take back', 'Take back this reply before it’s live?'));
    } else {
      if (v.declined_code) {
        state.appendChild(el('span', 'pill declined', 'Your last reply wasn’t approved'));
        if (REPLY_DECLINED[v.declined_code]) state.appendChild(el('p', 'small', REPLY_DECLINED[v.declined_code] + ' You can write a new one.'));
      }
      state.appendChild(replyForm(li, v));
    }
    return li;
  }

  function replyForm(li, v) {
    var box = el('div', 'reply-form');
    var id = 'reply-' + v.review_id;
    var label = el('label', null, v.reply_id ? 'Write a new reply (it replaces yours once it’s live)' : 'Reply');
    label.htmlFor = id;
    var text = el('textarea');
    text.id = id;
    text.rows = 3;
    text.maxLength = 600;
    var count = el('span', 'small', '0 / 600');
    text.oninput = function () { count.textContent = text.value.length + ' / 600'; };
    var send = el('button', 'btn primary', 'Send reply');
    send.type = 'button';
    var err = el('p', 'error');
    err.setAttribute('role', 'alert');
    var req = crypto.randomUUID ? crypto.randomUUID() : null;
    send.onclick = function () {
      var body = text.value.trim();
      if (body.length < 2) { err.textContent = 'Write your reply first.'; return; }
      send.disabled = true;
      err.textContent = '';
      sb.rpc('submit_business_reply', { p_review_id: v.review_id, p_body: body, p_request_id: req }).then(function (r) {
        send.disabled = false;
        if (r.error) { err.textContent = r.error.message; return; }
        refresh(li, v.review_id, 'Reply sent.');
      });
    };
    [label, text, count, send, err].forEach(function (x) { box.appendChild(x); });
    return box;
  }

  // Shows one review again after a change (asks for this business's reviews and picks it out).
  // said: what just happened, said out loud with the review's new state ("Reply sent.").
  function refresh(li, reviewId, said) {
    var forPlace = place;
    Promise.all([sb.rpc('business_reviews', { p_place_id: forPlace.place_id, p_limit: 50, p_offset: 0 }), loadPostChecks()]).then(function (both) {
      var r = both[0];
      if (place !== forPlace || r.error) return;
      var v = (r.data || []).filter(function (x) { return x.review_id === reviewId; })[0];
      if (v) {
        var next = reviewItem(v);
        // On this review, or lost to the page when its button was greyed out while sending.
        var a = document.activeElement, had = !a || a === document.body || li.contains(a);
        li.replaceWith(next);
        // The keyboard stays on this review (it was on the Send button, now gone), and its new state is said out loud.
        if (had) focusTo(next.querySelector('button, textarea, a') || next);
        var pills = next.querySelectorAll('.pill'), pill = pills[pills.length - 1];
        if (said) announce(said + (pill ? ' ' + pill.textContent + '.' : ''));
      } else openReviews(forPlace); // an older review: show the list again from the top
    });
  }

  // ---------- find a business ----------
  $('search').addEventListener('input', function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(search, 300);
  });

  var searchPage = 0;
  $('moreResults').onclick = function () { searchPage += 1; search(true); };

  function search(more) {
    var text = $('search').value.trim();
    var list = $('results');
    if (more !== true) searchPage = 0;
    if (text.length < 2) { list.textContent = ''; show('moreResults', false); return; }
    var seq = ++searchSeq;
    sb.rpc('search_places', { search: text, only_categories: null, near_lat: HOME.lat, near_lng: HOME.lng, within_miles: null, page_size: 8, page_number: searchPage })
      .then(function (r) {
        if (seq !== searchSeq) return; // an older search answered late
        if (searchPage === 0) list.textContent = '';
        show('moreResults', !r.error && !!r.data && r.data.length === 8);
        if (searchPage > 0 && (r.error || !r.data || !r.data.length)) return;
        if (r.error) { list.appendChild(el('li', 'small', 'Search isn’t working right now. Try again in a minute.')); return; }
        if (!r.data || !r.data.length) { list.appendChild(el('li', 'small', 'No businesses match that name.')); return; }
        r.data.forEach(function (p) {
          var li = el('li');
          var b = el('button', 'result');
          b.type = 'button';
          b.appendChild(el('strong', null, p.name));
          b.appendChild(el('span', 'small', [p.address, p.town].filter(Boolean).join(', ')));
          b.onclick = function () { pick(p); };
          li.appendChild(b);
          list.appendChild(li);
        });
      });
  }

  function pick(p) {
    picked = p;
    requestId = (crypto.randomUUID ? crypto.randomUUID() : null);
    $('pickedName').textContent = p.name;
    $('pickedWhere').textContent = [p.address, p.town].filter(Boolean).join(', ');
    // A listing with no phone number can't be called: say so, and what we'll ask for instead.
    $('proofNote').textContent = p.phone === ''
      ? 'This listing has no phone number, so we can’t call it. After you send the claim, we’ll email you to ask for one of the proofs below.'
      : 'We’ll call the phone number on the business’s Gracio listing to confirm.';
    $('formError').textContent = '';
    show('find', false);
    show('form');
    $('first').focus();
  }

  $('change').onclick = function () {
    picked = null;
    show('form', false);
    show('find');
    $('search').focus();
  };

  $('send').onclick = function () {
    if (!picked) return;
    var v = function (id) { return $(id).value.trim(); };
    var err = $('formError');
    err.textContent = '';
    if (!v('first')) { err.textContent = 'Enter your first name.'; return $('first').focus(); }
    if (!v('last')) { err.textContent = 'Enter your last name.'; return $('last').focus(); }
    if (v('role').length < 2) { err.textContent = 'Enter your role at the business.'; return $('role').focus(); }
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v('email'))) { err.textContent = 'Enter a work email address.'; return $('email').focus(); }
    if (v('phone').replace(/\D/g, '').length < 10) { err.textContent = 'Enter a phone number with area code.'; return $('phone').focus(); }
    if (!$('confirm').checked) { err.textContent = 'Please confirm that you own or are authorized to represent this business.'; return; }
    $('send').disabled = true;
    sb.rpc('submit_business_claim', {
      p_place_id: picked.id, p_name: v('first') + ' ' + v('last'), p_role: v('role'), p_email: v('email'), p_phone: v('phone'),
      p_note: v('note'), p_confirm: true, p_request_id: requestId,
    }).then(function (r) {
      $('send').disabled = false;
      if (r.error) { err.textContent = r.error.message; return; }
      if (r.data && r.data.status === 'refused') { err.textContent = r.data.message; return; }
      ['first', 'last', 'role', 'email', 'phone', 'note', 'search'].forEach(function (id) { $(id).value = ''; });
      $('confirm').checked = false;
      $('results').textContent = '';
      picked = null;
      show('form', false);
      show('find');
      setStatus('Claim sent. We’ll confirm it and email you when it’s decided.');
      loadMine();
      window.scrollTo(0, 0);
      focusTo($('status'), true); // the form just closed under the keyboard
    });
  };

  start();
})();
