/*
  PixelPeas agent tools (WebMCP).

  Lets AI agents in the browser use a tool page through named actions instead of
  clicking around. Uses Chrome's WebMCP API (document.modelContext.registerTool),
  and does nothing in browsers that don't have it.

  Everything still runs on the user's device. An agent passes images as a data:
  URL or a link; the page reads it in the browser and nothing is sent to PixelPeas.
  Docs: https://developer.chrome.com/docs/ai/webmcp
*/
(function () {
  const PP = (window.PixelPeasAgent = window.PixelPeasAgent || {});

  // Turns an image link or data: URL into a File the tool pages already know how to load.
  PP.fetchImage = async function (src, fallbackName) {
    if (typeof src !== 'string' || !src.trim()) throw new Error('Give an image as a data: URL or an https:// link.');
    let res;
    try {
      res = await fetch(src.trim());
    } catch (e) {
      throw new Error('Could not read that image. If it is a link, the site that hosts it may block other pages from loading it; pass it as a data: URL instead, or use the upload button.');
    }
    if (!res.ok) throw new Error(`Could not read that image (HTTP ${res.status}).`);
    const blob = await res.blob();
    if (!/^image\//.test(blob.type)) throw new Error(`That is not an image (got ${blob.type || 'unknown type'}).`);
    let name = fallbackName || 'image';
    if (!src.startsWith('data:')) {
      try { name = decodeURIComponent(new URL(src, location.href).pathname.split('/').pop()) || name; } catch (e) {}
    }
    return new File([blob], name, { type: blob.type });
  };

  // Registers tools if the browser supports WebMCP. Errors are reported back to the agent as text.
  PP.register = function (tools) {
    const mc = document.modelContext;
    if (!mc || typeof mc.registerTool !== 'function') return false;
    for (const tool of tools) {
      const run = tool.execute;
      const wrapped = Object.assign({}, tool, {
        execute: async (input) => {
          try {
            const out = await run(input || {});
            return typeof out === 'string' ? out : JSON.stringify(out, null, 2);
          } catch (e) {
            return `Error: ${e && e.message ? e.message : e}`;
          }
        }
      });
      try {
        const p = mc.registerTool(wrapped);
        if (p && typeof p.catch === 'function') p.catch((e) => console.warn('PixelPeas: could not register agent tool', tool.name, e));
      } catch (e) {
        console.warn('PixelPeas: could not register agent tool', tool.name, e);
      }
    }
    return true;
  };
})();
