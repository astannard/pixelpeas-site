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
