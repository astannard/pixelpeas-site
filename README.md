# pixelpeas-site

Source for [pixelpeas.com](https://pixelpeas.com), a small hub of free tools that run in the browser. Served by GitHub Pages from `main` (custom domain in `CNAME`).

## Layout

- `index.html`: landing page listing the tools
- `tools/<name>/index.html`: one self-contained page per tool, served at `pixelpeas.com/tools/<name>/`
- `assets/`: shared CSS, fonts and favicon
- `404.html`: shown by GitHub Pages for unknown URLs

## Adding a tool

1. Put the tool in `tools/<name>/index.html`. Keep it self-contained (inline CSS/JS) and add a link back to `/`.
2. Copy a `tool-card` block in `index.html` and point it at `/tools/<name>/`.

No build step: open `index.html` through any static server (for example `python3 -m http.server`) to preview.
