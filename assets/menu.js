// The phone Menu closes when one of its links is tapped (same-page links like /#how would otherwise leave it open).
document.querySelectorAll('.nav-menu nav a').forEach(function (a) { a.addEventListener('click', function () { a.closest('details').open = false; }); });
// Escape closes it and puts the keyboard back on Menu; it also closes when Tab moves past it, so it can't cover the next link (WCAG 2.4.11).
document.querySelectorAll('details.nav-menu').forEach(function (d) {
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && d.open) { d.open = false; d.querySelector('summary').focus(); } });
  d.addEventListener('focusout', function (e) { if (d.open && e.relatedTarget && !d.contains(e.relatedTarget)) d.open = false; });
});
