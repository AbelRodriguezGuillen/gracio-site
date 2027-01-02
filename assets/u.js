// One person's public profile: https://gracioapp.com/u.html#<person id> (Abel, Jan 2 2027). The id is after "#", so it never
// reaches this website's server. Everything shown is what the app shows anyone: public_profile() decides, so a private
// profile gives a name alone, and one that is suspended or gone nothing.
(function () {
  var G = window.Gracio, el = G.el, FIRST = 10, PHOTOS = 6;
  var WORDS = ['Rude', 'Cold', 'Fine', 'Polite', 'Gracious'];
  var $ = function (id) { return document.getElementById(id); };
  var id = location.hash.slice(1).toLowerCase();
  var gone = function () {
    $('name').textContent = 'Not available';
    $('meta').textContent = 'This profile isn’t available on Gracio.';
  };
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) return gone();
  G.rpc('public_profile', { p_id: id }).then(function (p) {
    if (!p || !p.name || (p.status !== 'public' && p.status !== 'private')) return gone();
    document.title = p.name + ' · Gracio';
    $('name').textContent = p.name;
    var pic = G.face(p.name, 72, /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : null);
    $('personTop').appendChild(pic);
    // Their approved picture over the letters.
    G.ask('/rest/v1/profiles?id=eq.' + id + '&select=avatar_path').then(function (rows) {
      var path = rows && rows[0] && rows[0].avatar_path;
      if (path) return G.sign('profile-photos', [path]).then(function (got) {
        if (!got[path]) return;
        var img = el('img');
        img.src = got[path]; img.alt = '';
        pic.appendChild(img);
      });
    }).catch(function () {});
    if (p.status === 'private') {
      $('meta').textContent = 'This profile is private.';
      return G.card('Follow ' + p.name + ' in Gracio to ask to see their reviews.', 'gracio://person/' + id);
    }
    var reviews = Array.isArray(p.reviews) ? p.reviews : [], n = Number(p.review_count) || 0;
    $('meta').textContent = [n + (n === 1 ? ' review' : ' reviews'),
      p.member_since ? 'Member since ' + new Date(p.member_since).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : ''].filter(Boolean).join(' · ');
    reviews.slice(0, FIRST).forEach(function (r) {
      var li = el('li'), top = el('div', 'review-top'), name = el('a', '', r.place_name), d = new Date(r.created_at), v = Number(r.service);
      name.href = '/p.html#' + r.place_id;
      top.appendChild(name);
      top.appendChild(el('span', '', d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })));
      var rate = el('div', 'review-rate');
      rate.appendChild(G.ties(v, 22));
      rate.appendChild(el('span', '', WORDS[Math.min(5, Math.max(1, Math.round(v))) - 1] + ' · ' + v + ' of 5'));
      li.appendChild(top); li.appendChild(rate);
      if (r.comment) li.appendChild(el('p', '', r.comment));
      $('reviewList').appendChild(li);
    });
    if (reviews.length > FIRST) { $('rest').textContent = 'More of their reviews are in the app.'; $('rest').hidden = false; }
    $('body').hidden = false;
    G.card('Follow ' + p.name + ' to see new reviews.', 'gracio://person/' + id);

    var paths = reviews.reduce(function (all, r) { return all.concat((r.photos || []).map(function (x) { return x.path; })); }, []).slice(0, PHOTOS);
    G.sign('review-photos', paths).then(function (got) {
      paths.forEach(function (path) {
        if (!got[path]) return;
        var img = el('img');
        img.src = got[path]; img.alt = 'Photo from one of their reviews'; img.loading = 'lazy';
        $('photos').appendChild(img);
        $('photos').hidden = false;
      });
    });
  }).catch(function () {
    $('meta').textContent = 'Couldn’t open this profile. Check your connection and reload the page.';
  });
})();
