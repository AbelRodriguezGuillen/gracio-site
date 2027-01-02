// What every page opened from a shared link has in common (c.html, r.html, p.html, u.html; Abel, Jan 2 2027): the Get buttons,
// the card at the foot, and small pieces drawn the same way on each. Loaded before the page's own script.
// Get: on an iPhone TestFlight, on Android the app's file, both read from the database (they change with each build; the
// App Store will take their place there); anywhere else, or if that can't be read, get.html, which has both.
window.Gracio = (function () {
  var URL_ = 'https://afjoucvqxxtwfpbpweph.supabase.co';
  var KEY = 'sb_publishable_77n-uOCZ_p2ZI6JreiJylQ_1Mk4igKn';
  var H = { apikey: KEY, 'Content-Type': 'application/json' };
  var WINGS = 'M21 10 C18.14 7.61 13.84 1.41 4.3 0.93 C1.43 0.93 0 2.36 0 5.23 L0 14.77 C0 17.64 1.43 19.07 4.3 19.07 C13.84 18.59 18.14 12.39 21 10 Z M21 10 C23.86 7.61 28.16 1.41 37.7 0.93 C40.57 0.93 42 2.36 42 5.23 L42 14.77 C42 17.64 40.57 19.07 37.7 19.07 C28.16 18.59 23.86 12.39 21 10 Z';
  // The app's own picture colours (src/theme.ts avatarColors) and the way it picks one (CollectionParts.tsx personColor).
  var COLORS = ['#3F9A96', '#391021', '#2A1A2E', '#C9B44E', '#4A6FA5', '#6B8E5A'];
  var $ = function (id) { return document.getElementById(id); };

  var ask = function (path, body) {
    return fetch(URL_ + path, body ? { method: 'POST', headers: H, body: JSON.stringify(body) } : { headers: H })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  };
  var rpc = function (name, args) { return ask('/rest/v1/rpc/' + name, args || {}); };
  /** Links that show these stored photos for an hour, by path; the ones it can't get are left out. */
  var sign = function (bucket, paths) {
    if (!paths.length) return Promise.resolve({});
    return ask('/storage/v1/object/sign/' + bucket, { expiresIn: 3600, paths: paths }).then(function (rows) {
      var out = {};
      (rows || []).forEach(function (x) { if (x && x.path && x.signedURL) out[x.path] = URL_ + '/storage/v1' + x.signedURL; });
      return out;
    }).catch(function () { return {}; });
  };
  var el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  var ties = function (value, width) {
    var h = (width / 2.1).toFixed(1), shape = '<path d="' + WINGS + '"/><rect x="17.66" y="5.94" width="6.68" height="8.11" rx="2.15"/></g>', out = '';
    for (var i = 0; i < 5; i++) {
      var f = Math.max(0, Math.min(1, value - i));
      out += '<svg width="' + width + '" height="' + h + '" viewBox="0 0 42 20"><g fill="#391021" fill-opacity="0.18">' + shape +
        (f > 0 ? '<svg width="' + 42 * f + '" height="20" viewBox="0 0 ' + 42 * f + ' 20" overflow="hidden"><g fill="#391021">' + shape +
          (value > 4 ? '<rect x="17.66" y="5.94" width="6.68" height="8.11" rx="2.15" fill="#000" fill-opacity="0.2"/>' : '') + '</svg>' : '') + '</svg>';
    }
    var s = el('span', 'ties');
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', value + ' of 5');
    s.innerHTML = out;
    return s;
  };
  /** A person's circle with the first letters of their first and last names. */
  var face = function (name, size, color) {
    var w = String(name).trim().split(/\s+/), n = 0;
    for (var i = 0; i < name.length; i++) n += name.charCodeAt(i);
    var a = el('span', 'face face-' + size, (w[0].charAt(0) + (w.length > 1 ? w[w.length - 1].charAt(0) : '')).toUpperCase());
    a.setAttribute('aria-hidden', 'true');
    a.style.background = color || COLORS[n % COLORS.length];
    return a;
  };
  var together = function (names) {
    if (names.length < 2) return names.join('');
    if (names.length > 3) return names[0] + ', ' + names[1] + ' and ' + (names.length - 2) + ' others';
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  };

  // The Get buttons.
  var phone = /android/i.test(navigator.userAgent) ? 'android' : /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'ios' : null;
  var safe = { ios: /^https:\/\/(testflight|apps)\.apple\.com\//, android: /^https:\/\/(expo\.dev|play\.google\.com)\// };
  var one = function (x) { return Array.isArray(x) ? x[0] : x; };
  var link = function (which) {
    return rpc(which === 'ios' ? 'app_release_info' : 'android_release_info').then(function (r) {
      var u = (one(r) || {})[which === 'ios' ? 'testflight_url' : 'url'];
      return typeof u === 'string' && safe[which].test(u) ? u : null;
    }).catch(function () { return null; });
  };
  var gets = document.querySelectorAll('[data-get]');
  if (phone && gets.length) link(phone).then(function (u) {
    if (u) gets.forEach(function (a) { a.href = u; });
  });
  gets.forEach(function (a) { a.addEventListener('click', function () { if ($('after')) $('after').hidden = false; }); });

  return {
    ask: ask, rpc: rpc, sign: sign, el: el, ties: ties, face: face, together: together, link: link, owner: COLORS[0],
    /** Shows the card: what it says, and where "I have it" opens the app. */
    card: function (line, app) {
      if (line) $('cardLine').textContent = line;
      $('openLink').href = app;
      $('card').hidden = false;
    }
  };
})();
