/*
  PixelPeas usage counter.

  Adds one to a daily total when a tool is opened, given an image, or used to save something.
  It sends only the tool's name and which of those happened: no image, file name, setting,
  cookie or visitor id. The totals are kept by the Worker in /worker.
  Never let this break a tool: every failure is ignored.
*/
(function () {
  const match = location.pathname.match(/^\/tools\/([a-z0-9-]+)\//);
  const live = location.hostname === 'pixelpeas.com';
  // Automated browsers are either crawlers or AI agents. Crawlers only open pages, so for these
  // the visit counts from the moment it loads an image or saves something.
  const automated = navigator.webdriver;
  const sent = new Set();

  // Counted at most once per page load, so the totals read as "visits that did this".
  window.countUse = function (event) {
    try {
      if (!live || !match || sent.has(event)) return;
      if (automated && event !== 'open') window.countUse('open');
      sent.add(event);
      fetch('/api/use', {
        method: 'POST',
        body: JSON.stringify({ tool: match[1], event }),
        keepalive: true,
        credentials: 'omit',
        referrerPolicy: 'no-referrer'
      }).catch(() => {});
    } catch (e) {}
  };

  // Wait until the page is really on screen, so preloaded and background tabs don't count.
  function countOpen() {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', countOpen);
    window.countUse('open');
  }
  if (!automated) {
    document.addEventListener('visibilitychange', countOpen);
    countOpen();
  }
})();
