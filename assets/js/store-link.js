// Points links with data-ios-href / data-android-href at the right app store
// for the visitor's phone or tablet. Everyone else keeps the plain href (the website).
(function () {
  var ua = navigator.userAgent || '';
  // iPadOS 13+ reports itself as a Mac, so also check for a touch screen.
  var isIOS = /iPhone|iPad|iPod/.test(ua) ||
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  if (!isIOS && !isAndroid) return;

  var attr = isIOS ? 'data-ios-href' : 'data-android-href';
  var label = isIOS ? 'Get it on the App Store' : 'Get it on Google Play';

  document.querySelectorAll('a[' + attr + ']').forEach(function (link) {
    var href = link.getAttribute(attr);
    if (!href) return;
    link.href = href;
    var go = link.querySelector('[data-store-label]');
    if (go) go.innerHTML = label + ' &rarr;';
  });
})();
