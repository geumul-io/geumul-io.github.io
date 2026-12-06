# geumul-io.github.io

geumul's website and docs, served by GitHub Pages from `main` at `/` to
https://geumul-io.github.io/. A push to `main` deploys.

For now it is a splash page (`index.html`) and a docs stub (`docs/`). It is
static: no build step, no scripts and no third-party requests.

| File | What |
|---|---|
| `index.html`, `site.css` | the splash page; colours are geumul's tokens, light and dark follow the system |
| `docs/index.html` | "docs are coming", so the URL exists |
| `img/` | the 3D logo (360 and 720 px, WebP and PNG) and the SVG marks, copied from `geumul-io/geumul` (`assets/logo/`, `web/src/assets/brand/`, `web/public/favicon.svg`) because the repo is private |
| `og.png` | the link preview, 1200 × 630, made from `assets/logo/geumul-banner.png` |
| `logo-256.png`, `apple-touch-icon.png` | raster icons from the SVG mark |
| `fonts/` | IBM Plex Sans (variable, Latin), self-hosted, under the SIL Open Font License (`fonts/OFL.txt`) |

The site's code is Apache-2.0 (`LICENSE`). The layout follows the shape of
mycelium-io.github.io, but none of its code or content is copied.
