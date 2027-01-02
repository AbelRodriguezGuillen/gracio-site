// One review shared from the Gracio app: https://gracioapp.com/r.html#<review id>. The id is after "#", so it never
// reaches this website's server. Everything shown is already public in the app, read with the public key p.html uses:
// the review's current version, the name its writer chose, its approved photos, and its milestone ribbon.
(function () {
  var URL_ = 'https://afjoucvqxxtwfpbpweph.supabase.co';
  var KEY = 'sb_publishable_77n-uOCZ_p2ZI6JreiJylQ_1Mk4igKn';
  var H = { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' };
  var WORDS = ['Rude', 'Cold', 'Fine', 'Polite', 'Gracious'], ORDER_WORDS = ['Poor', 'Fair', 'Fine', 'Good', 'Great'];
  var ORDER_NAMES = { here: 'Ate there', pickup: 'Picked up', delivery: 'Delivery' };
  var WINGS = 'M21 10 C18.14 7.61 13.84 1.41 4.3 0.93 C1.43 0.93 0 2.36 0 5.23 L0 14.77 C0 17.64 1.43 19.07 4.3 19.07 C13.84 18.59 18.14 12.39 21 10 Z M21 10 C23.86 7.61 28.16 1.41 37.7 0.93 C40.57 0.93 42 2.36 42 5.23 L42 14.77 C42 17.64 40.57 19.07 37.7 19.07 C28.16 18.59 23.86 12.39 21 10 Z';
  var $ = function (id) { return document.getElementById(id); };
  var id = location.hash.slice(1).toLowerCase();
  var gone = function () {
    $('name').textContent = 'Not available';
    $('meta').textContent = 'This review isn’t available on Gracio.';
  };
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) return gone();
  var send = function (path, body) {
    return fetch(URL_ + path, body ? { method: 'POST', headers: H, body: JSON.stringify(body) } : { headers: H })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  };
  var one = function (x) { return Array.isArray(x) ? x[0] : x; };
  // Bow ties like the app's (assets/p.js).
  var ties = function (value) {
    var out = '', shape = '<path d="' + WINGS + '"/><rect x="17.66" y="5.94" width="6.68" height="8.11" rx="2.15"/></g>';
    for (var i = 0; i < 5; i++) {
      var f = Math.max(0, Math.min(1, value - i));
      out += '<svg width="30" height="14.3" viewBox="0 0 42 20"><g fill="#391021" fill-opacity="0.18">' + shape +
        (f > 0 ? '<svg width="' + 42 * f + '" height="20" viewBox="0 0 ' + 42 * f + ' 20" overflow="hidden"><g fill="#391021">' + shape +
          (value > 4 ? '<rect x="17.66" y="5.94" width="6.68" height="8.11" rx="2.15" fill="#000" fill-opacity="0.2"/>' : '') + '</svg>' : '') + '</svg>';
    }
    return out;
  };
  var nth = function (n) {
    var t = n % 100, u = n % 10;
    return n.toLocaleString('en-US') + (t > 10 && t < 14 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th');
  };

  send('/rest/v1/reviews?id=eq.' + id + '&select=id,edited_at,place:places(id,name,town,address),author:profiles!reviews_author_id_fkey(display_name),review_entries(created_at,service,comment,order_type,delivered_by,review_photos(path,position,status))').then(function (rows) {
    var r = rows[0], p = r && one(r.place);
    var e = r && (r.review_entries || []).slice().sort(function (a, b) { return Date.parse(b.created_at) - Date.parse(a.created_at); })[0];
    if (!r || !p || !e) return gone();
    var author = one(r.author), d = new Date(e.created_at), v = Number(e.service);
    document.title = p.name + ' · A review on Gracio';
    $('name').textContent = p.name;
    $('meta').textContent = [p.address, p.town].filter(Boolean).join(', ');
    $('author').textContent = (author && author.display_name) || 'Gracio member';
    $('date').textContent = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) + (r.edited_at ? ' · Edited' : '');
    $('ties').innerHTML = ties(v);
    // How it was had (Dec 31 2026): the tag, and an order a delivery app brought has the order's own words.
    $('word').textContent = (e.order_type === 'delivery' && e.delivered_by === 'app' ? ORDER_WORDS : WORDS)[Math.min(5, Math.max(1, Math.round(v))) - 1] + ' · ' + v + ' of 5';
    if (ORDER_NAMES[e.order_type]) { $('order').textContent = ORDER_NAMES[e.order_type]; $('order').hidden = false; }
    if (e.comment) { $('comment').textContent = e.comment; $('comment').hidden = false; }
    // An app from before this link opens the business and leaves the rest of the address alone.
    window.Gracio.card('', 'gracio://place/' + p.id + '?review=' + id);
    $('placeLink').href = '/p.html#' + p.id;
    $('body').hidden = false;

    send('/rest/v1/rpc/review_ribbons', { p_ids: [id] }).then(function (b) {
      var m = b && b[0];
      if (!m || !(m.gracio || m.own)) return;
      $('ribbon').textContent = m.gracio ? 'Gracio’s ' + nth(m.gracio) + ' review' : 'Their ' + nth(m.own) + ' review';
      $('ribbon').hidden = false;
    }).catch(function () {});

    var photos = (e.review_photos || []).filter(function (x) { return x.status === 'approved'; }).sort(function (a, b) { return a.position - b.position; });
    if (!photos.length) return;
    send('/storage/v1/object/sign/review-photos', { expiresIn: 3600, paths: photos.map(function (x) { return x.path; }) }).then(function (signed) {
      (signed || []).forEach(function (x) {
        if (!x || !x.signedURL) return;
        var a = document.createElement('a'), img = document.createElement('img');
        a.href = img.src = URL_ + '/storage/v1' + x.signedURL; a.target = '_blank'; a.rel = 'noopener';
        img.alt = 'Photo from this review';
        a.appendChild(img); $('photos').appendChild(a);
        $('photos').hidden = false;
      });
    }).catch(function () {});
  }).catch(function () {
    $('meta').textContent = 'Couldn’t open this review. Check your connection and reload the page.';
  });
})();
