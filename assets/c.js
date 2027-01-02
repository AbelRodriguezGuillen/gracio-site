// c.html#<id>: one public Gracio collection, its name, cover and businesses, nothing about who made it.
// c.html#join-<code>: an invite to add to someone's collection (Abel's pick A4, Jan 2 2027): the collection itself, who is in
// it, and a spot for you; adding needs the app and an account.
// What is after "#" never reaches this website's server. Read with the public key (assets/share.js) through
// shared_collection(), open_collection() and collection_invite_preview(); one that is private, deleted or off gives nothing.
(function () {
  var G = window.Gracio, el = G.el;
  var LABELS = { restaurant: 'Restaurant', cafe: 'Café & bakery', bar: 'Bar', fastfood: 'Fast food', grocery: 'Grocery', retail: 'Shop',
    salon: 'Salon & barber', spa: 'Nails & spa', gym: 'Gym', medical: 'Doctor & dentist', pharmacy: 'Pharmacy', auto: 'Auto repair',
    home: 'Home services', hotel: 'Hotel', bank: 'Bank', pet: 'Pet care', cleaners: 'Dry cleaner', gov: 'Government office', pro: 'Professional service',
    learning: 'Classes & child care', community: 'Library & community', college: 'College & university', park: 'Park & outdoors',
    transit: 'Station & parking', worship: 'Place of worship', school: 'School', building: 'Building', misc: 'Other' };
  var UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
  var $ = function (id) { return document.getElementById(id); };
  var id = decodeURIComponent(location.hash.slice(1));
  var many = function (n) { return n + (n === 1 ? ' place' : ' places'); };
  var say = function (name, meta) { $('name').textContent = name; $('meta').textContent = meta; };
  var broken = function () { $('meta').textContent = 'Couldn’t open this collection. Check your connection and reload the page.'; };

  var showCover = function (c) {
    if (!c || !c.path || (c.bucket !== 'review-photos' && c.bucket !== 'profile-photos')) return;
    G.sign(c.bucket, [c.path]).then(function (got) {
      if (!got[c.path]) return;
      $('cover').src = got[c.path];
      $('cover').hidden = false;
    });
  };
  var tile = function (p) {
    var li = el('li'), top = el('div', 'place-top'), a = el('a', 'place-name', p.name);
    a.href = '/p.html#' + p.id;
    top.appendChild(a);
    if (p.reviews > 0) top.appendChild(el('strong', 'place-score', Number(p.score).toFixed(1)));
    li.appendChild(top);
    if (p.reviews > 0) li.appendChild(G.ties(Number(p.score), 23));
    li.appendChild(el('span', '', [p.kind || LABELS[p.category] || '', [p.address, p.town].filter(Boolean).join(', ')].filter(Boolean).join(' · ')));
    if (p.by) {
      var by = el('span', 'place-by');
      by.appendChild(G.face(p.by.name, 24));
      by.appendChild(document.createTextNode('Added by ' + p.by.name));
      li.appendChild(by);
    }
    return li;
  };
  var showPlaces = function (places) {
    var tiles = places.map(tile);
    tiles.forEach(function (t) { $('places').appendChild(t); });
    $('places').hidden = !places.length;
    var small = function (path) { return path.replace(/\.jpg$/, '.thumb.jpg'); };
    var paths = places.reduce(function (all, p) { return all.concat(p.photos || []); }, []);
    // Small copies in a request of their own: older photos have none, and that mustn't cost the full ones.
    Promise.all([G.sign('review-photos', paths), G.sign('review-photos', paths.map(small))]).then(function (got) {
      places.forEach(function (p, i) {
        var row = el('div', 'place-photos');
        (p.photos || []).forEach(function (path) {
          if (!got[0][path]) return;
          var img = el('img');
          img.src = got[1][small(path)] || got[0][path]; img.alt = 'Photo of ' + p.name; img.loading = 'lazy'; img.width = img.height = 112;
          row.appendChild(img);
        });
        if (row.firstChild) tiles[i].appendChild(row);
      });
    });
  };

  var invite = new RegExp('^join-(' + UUID + ')$', 'i').exec(id);
  if (invite) {
    var app = 'gracio://join/' + invite[1];
    document.title = 'You’re invited · Gracio';
    $('getCard').textContent = 'Get Gracio to join';
    G.rpc('collection_invite_preview', { p_code: invite[1] }).then(function (c) {
      if (!c || typeof c.name !== 'string') return say('Not available', 'This invite is no longer on. Ask for a new link.');
      var people = Array.isArray(c.people) ? c.people : [], list = Array.isArray(c.list) ? c.list : [];
      document.title = c.name + ' · Gracio';
      say(c.name, many(list.length) + ' · ' + G.together(people.map(function (p) { return p.name; })));
      showCover(c.cover);
      showPlaces(list);
      var spots = el('div', 'spots');
      var spot = function (what, name) {
        var s = el('div');
        s.appendChild(what); s.appendChild(el('span', '', name));
        spots.appendChild(s);
      };
      people.slice(0, 2).forEach(function (p, i) { spot(G.face(p.name, 56, i === 0 && G.owner), p.name); });
      var seat = el('span', 'seat', '+');
      seat.setAttribute('aria-hidden', 'true');
      spot(seat, 'You');
      var card = $('cardIn');
      card.insertBefore(spots, card.firstChild);
      var title = el('h2', 'card-title', c.owner + ' saved you a spot');
      card.insertBefore(title, $('cardLine'));
      if (people.length > 2) {
        var all = el('button', 'quiet', 'View all ' + people.length + ' collaborators');
        all.type = 'button'; all.id = 'peopleAll';
        card.insertBefore(all, title);
        people.forEach(function (p, i) {
          var li = el('li'), words = el('div');
          var n = list.filter(function (x) { return x.by && x.by.name === p.name; }).length;
          li.appendChild(G.face(p.name, 40, i === 0 && G.owner));
          words.appendChild(el('strong', '', p.name));
          words.appendChild(el('span', '', i === 0 ? 'Made this collection' : n ? 'Added ' + many(n) : 'Can add places'));
          li.appendChild(words);
          $('peopleList').appendChild(li);
        });
        all.addEventListener('click', function () { $('people').showModal(); });
        $('peopleClose').addEventListener('click', function () { $('people').close(); });
      }
      G.card('Add your own places to this collection', app);
    }).catch(function () {
      // Not answered: the app can still open it.
      say('You’re invited', 'Someone invited you to add places to their collection on Gracio.');
      G.card('Open the invite in the app to see it and add places.', app);
    });
    return;
  }

  var gone = function () { say('Not available', 'This collection isn’t available. It may have been made private or deleted.'); };
  if (!new RegExp('^' + UUID + '$', 'i').test(id)) return gone();
  G.rpc('shared_collection', { p_id: id }).then(function (c) {
    if (!c || typeof c.name !== 'string') return gone();
    var places = Array.isArray(c.places) ? c.places : [];
    document.title = c.name + ' · Gracio';
    say(c.name, 'A shared collection · ' + many(places.length));
    showPlaces(places);
    G.card('', 'gracio://shared/' + id);
    G.rpc('open_collection', { p_id: id }).then(function (o) { showCover(o && o.cover); }).catch(function () {});
  }).catch(broken);
})();
