/*
  PixelPeas agent tools (WebMCP).

  Lets AI agents in the browser use a tool page through named actions instead of
  clicking around. Uses Chrome's WebMCP API (document.modelContext.registerTool)
  where it exists. Everywhere else the same actions can be called from page
  JavaScript: PixelPeasAgent.list() and PixelPeasAgent.call(name, args).

  Everything still runs on the user's device. An agent passes images as a data:
  URL or a link; the page reads it in the browser and nothing is sent to PixelPeas.
  Docs: https://developer.chrome.com/docs/ai/webmcp
*/
(function () {
  const PP = (window.PixelPeasAgent = window.PixelPeasAgent || {});

  const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
  const EXT_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', avif: 'image/avif' };

  // Turns an image link or data: URL into a File the tool pages already know how to load.
  // Accepts https:// links, data: URLs, and http:// links to this computer (localhost or
  // 127.0.0.1), so a coding agent can serve a local folder and pass short links instead of
  // pasting whole images into the tool call. Either way the image goes from the user's own
  // computer or the link's host straight into this page; nothing is sent to PixelPeas.
  PP.fetchImage = async function (src, fallbackName) {
    const hint = 'Give an image as an https:// link, an http://localhost or http://127.0.0.1 link to a server on this computer, or a data: URL.';
    if (typeof src !== 'string' || !src.trim()) throw new Error(hint);
    src = src.trim();
    let url = null;
    if (!src.startsWith('data:')) {
      try { url = new URL(src, location.href); } catch (e) { throw new Error(hint); }
      const local = url.protocol === 'http:' && LOOPBACK.has(url.hostname);
      if (url.protocol !== 'https:' && !local && url.origin !== location.origin) throw new Error(hint);
    }
    const local = url && url.protocol === 'http:';
    let res;
    try {
      res = await fetch(src);
    } catch (e) {
      throw new Error(local
        ? 'Could not read that image from this computer. Check the local server is running, that it sends the header Access-Control-Allow-Origin: * (and Access-Control-Allow-Private-Network: true), and that the user allowed this site to reach their local network if Chrome asked.'
        : 'Could not read that image. If it is a link, the site that hosts it may block other pages from loading it; pass it as a data: URL instead, or use the upload button.');
    }
    if (!res.ok) throw new Error(`Could not read that image (HTTP ${res.status}).`);
    let blob = await res.blob();
    let name = fallbackName || 'image';
    if (url) {
      try { name = decodeURIComponent(url.pathname.split('/').pop()) || name; } catch (e) {}
    }
    // Simple local servers often label images as application/octet-stream; go by the file extension then.
    if (!/^image\//.test(blob.type)) {
      const guess = EXT_TYPES[(name.split('.').pop() || '').toLowerCase()];
      if (!guess) throw new Error(`That is not an image (got ${blob.type || 'unknown type'}).`);
      blob = blob.slice(0, blob.size, guess);
    }
    return new File([blob], name, { type: blob.type });
  };

  // Every tool is kept here as well, so agents that can run JavaScript on the page can use
  // them without WebMCP: PixelPeasAgent.list() and await PixelPeasAgent.call(name, args).
  PP.tools = PP.tools || {};

  PP.list = function () {
    return Object.values(PP.tools).map(t => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }));
  };

  PP.call = function (name, args) {
    const tool = PP.tools[name];
    if (!tool) return Promise.resolve(`Error: no tool called "${name}". Available: ${Object.keys(PP.tools).join(', ')}`);
    return tool.execute(args || {});
  };

  // WebMCP lives on document.modelContext in current Chrome. navigator.modelContext is the
  // older location, still used by some polyfills.
  const modelContext = () => {
    const mc = document.modelContext || navigator.modelContext;
    return mc && typeof mc.registerTool === 'function' ? mc : null;
  };

  const registered = new Set();
  function registerWithBrowser() {
    const mc = modelContext();
    if (!mc) return false;
    for (const tool of Object.values(PP.tools)) {
      if (registered.has(tool.name)) continue;
      registered.add(tool.name);
      try {
        const p = mc.registerTool(tool);
        if (p && typeof p.catch === 'function') p.catch((e) => console.warn('PixelPeas: could not register agent tool', tool.name, e));
      } catch (e) {
        console.warn('PixelPeas: could not register agent tool', tool.name, e);
      }
    }
    return true;
  }

  // Adds tools. Errors are reported back to the agent as text rather than thrown.
  PP.register = function (tools) {
    for (const tool of tools) {
      const run = tool.execute;
      PP.tools[tool.name] = Object.assign({}, tool, {
        execute: async (input) => {
          try {
            const out = await run(input || {});
            return typeof out === 'string' ? out : JSON.stringify(out, null, 2);
          } catch (e) {
            return `Error: ${e && e.message ? e.message : e}`;
          }
        }
      });
    }
    return registerWithBrowser();
  };

  // A polyfill or extension may add modelContext after the page script runs.
  window.addEventListener('load', () => setTimeout(registerWithBrowser, 0));
})();
