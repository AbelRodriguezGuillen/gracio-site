// get.html: both ways to get the app, read from the database so they are always the newest build (assets/share.js).
['ios', 'android'].forEach(function (which) {
  window.Gracio.link(which).then(function (url) {
    if (!url) return;
    document.getElementById('get-' + which).href = url;
    document.getElementById('at-' + which).hidden = false;
    document.getElementById('none').hidden = true;
  });
});
