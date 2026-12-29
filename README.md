# pixelpeas-site

Source for [pixelpeas.com](https://pixelpeas.com), a small hub of free tools that run in the browser. Served by GitHub Pages from `main` (custom domain in `CNAME`).

## Layout

- `index.html`: landing page listing the tools
- `tools/<name>/index.html`: one self-contained page per tool, served at `pixelpeas.com/tools/<name>/`
- `assets/css/site.css`: the one shared stylesheet. Colours, fonts and backgrounds live in the `--pp-*` tokens at the top; tools map their own variables onto them
- `assets/`: fonts and favicon
- `404.html`: shown by GitHub Pages for unknown URLs

## Adding a tool

1. Put the tool in `tools/<name>/index.html`. Link `/assets/css/site.css`, copy the `site-bar` nav from an existing tool, and use the `--pp-*` tokens for colours and fonts.
2. Copy a `tool-card` block in `index.html` and point it at `/tools/<name>/`.
3. SEO: copy the canonical, Open Graph and JSON-LD tags from an existing tool's `<head>` and update them, add the URL to `sitemap.xml`, and add a short section to `guide/index.html`.
4. AI: add the tool to `llms.txt` (one line) and `llms-full.txt` (the same section as the guide), and give it the `<noscript>` summary and `llms.txt` alternate link that the other tools have.

5. Usage counts: load `/assets/js/count.js`, call `countUse('image')` and `countUse('save')` where they apply, and add the tool's folder name to `TOOLS` in `worker/index.js`. Add the Cloudflare Web Analytics snippet before `</body>`.

No build step: open `index.html` through any static server (for example `python3 -m http.server`) to preview.

## Usage counts

`assets/js/count.js` posts to `/api/use`, which a small Cloudflare Worker (`worker/`) handles in front of GitHub Pages. It adds one to a daily total per tool in a D1 database: opened, loaded own image, saved a result, saved the sample. Each is counted once per page load, and only on pixelpeas.com. AI agents count too: an automated browser counts once it loads an image or saves something, because crawlers only open the page. No cookies, IP addresses or image details are sent or stored, and the site's privacy wording depends on that staying true.

Every page also loads Cloudflare Web Analytics (the beacon snippet before `</body>`), which records cookieless page views and referrers. Auto-injection didn't record anything for this site, so the snippet is added by hand; add it to new pages too. The guide's "Do you count visitors?" answer and `llms.txt` describe both.

The Worker needs a D1 binding `DB` (tables in `worker/schema.sql`), a secret `STATS_KEY` and the route `pixelpeas.com/api/use*`. See the totals at `/api/use?key=<STATS_KEY>`. It is deployed separately: merging to `main` doesn't update it.

## AI agent tools (WebMCP)

Each tool page registers named actions for AI agents through Chrome's WebMCP API (`document.modelContext.registerTool`), in a script block at the end of the page. `assets/js/agent-tools.js` holds the shared helpers: feature detection, turning an image link or data: URL into a File (https, same-site, or http://localhost / 127.0.0.1 so coding agents can serve a local folder), and error handling. Every action is also kept on `window.PixelPeasAgent` (`list()`, `call(name, args)`), so agents that can run page JavaScript can use them without WebMCP. The actions drive the same controls a person uses, so when a control changes, check its agent action still works, and keep llms.txt and the agent section of llms-full.txt in step with the actions. WebMCP is still an origin trial and its API changes often: see https://developer.chrome.com/docs/ai/webmcp/updates.

