// Shows one public Gracio collection: its name and businesses, nothing about who made it. The id is after
// "#", so it never reaches this website's server. Read through shared_collection() with the public key
// (the same one the app and admin page use); private, deleted or unknown collections return nothing.
(function () {
  var URL_ = 'https://afjoucvqxxtwfpbpweph.supabase.co';
  var KEY = 'sb_publishable_77n-uOCZ_p2ZI6JreiJylQ_1Mk4igKn';
  var LABELS = { restaurant: 'Restaurant', cafe: 'Café & bakery', bar: 'Bar', fastfood: 'Fast food', grocery: 'Grocery', retail: 'Shop',
    salon: 'Salon & barber', spa: 'Nails & spa', gym: 'Gym', medical: 'Doctor & dentist', pharmacy: 'Pharmacy', auto: 'Auto repair',
    home: 'Home services', hotel: 'Hotel', bank: 'Bank', pet: 'Pet care', cleaners: 'Dry cleaner', gov: 'Government office', pro: 'Professional service',
    learning: 'Classes & child care', community: 'Library & community', college: 'College & university', park: 'Park & outdoors',
    transit: 'Station & parking', worship: 'Place of worship', school: 'School', building: 'Building', misc: 'Other' };
  var $ = function (id) { return document.getElementById(id); };
  var id = decodeURIComponent(location.hash.slice(1));
  // An invite to add to someone's collection (#join-<code>): opened in the app, where you sign in and say yes. The
  // page asks the server nothing, so it can't name the collection.
  var invite = /^join-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(id);
  if (invite) {
    document.title = 'You’re invited · Gracio';
    $('name').textContent = 'You’re invited';
    $('meta').textContent = 'Someone invited you to add places to their collection on Gracio.';
    $('openLink').href = 'gracio://join/' + invite[1];
    $('openLink').textContent = 'Open the invite in the app';
    $('open').hidden = false;
    return;
  }
  var gone = function () {
    $('name').textContent = 'Not available';
    $('meta').textContent = 'This collection isn’t available. It may have been made private or deleted.';
  };
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return gone();
  fetch(URL_ + '/rest/v1/rpc/shared_collection', {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_id: id })
  })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (c) {
      if (!c || typeof c.name !== 'string') return gone();
      var places = Array.isArray(c.places) ? c.places : [];
      document.title = c.name + ' · Gracio';
      $('name').textContent = c.name;
      $('meta').textContent = 'A shared collection · ' + places.length + (places.length === 1 ? ' place' : ' places');
      var list = $('places');
      places.forEach(function (p) {
        var li = document.createElement('li');
        var b = document.createElement('strong');
        b.textContent = p.name;
        var s = document.createElement('span');
        s.textContent = [LABELS[p.category] || '', p.town || ''].filter(Boolean).join(' · ');
        li.appendChild(b); li.appendChild(s);
        list.appendChild(li);
      });
      list.hidden = places.length === 0;
      $('openLink').href = 'gracio://shared/' + id;
      $('open').hidden = false;
    })
    .catch(function () {
      $('meta').textContent = 'Couldn’t open this collection. Check your connection and reload the page.';
    });
})();
