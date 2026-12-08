# geumul-io.github.io

Geumul's website and docs, served by GitHub Pages from `main` at `/` to
https://geumul-io.github.io/. A push to `main` deploys.

Static site with no build step and no third-party requests: plain HTML, CSS,
vanilla JS, self-hosted fonts and a pure-WebGL companion scene (`mesh.js`).

| File | What |
|---|---|
| `index.html`, `site.css`, `site.js` | the landing page: live 3D hero that cycles through the shade modes (`Shaded`, `Wireframe`, `Normals`, `Studio rig`) and CLI dock, Studio walkthrough that pins and steps through seven screens as you scroll, 3-column architecture strip, interactive Workflow Workbench, Mycelium section, What the agent sees (interactive wake/ref/inspect readout + agent toolkit strip), clickable On-Disk File Inspector and Install plate synced with `release.json`; colors follow Geumul design variables in both light and dark modes (system default + nav toggle) |
| `release.json`, `.github/workflows/release-info.yml` | hourly workflow (plus `workflow_dispatch`) that queries `geumul-io/geumul/releases/latest`, updates `release.json` with the latest tag and available desktop builds, and requests a GitHub Pages rebuild |
| `mesh.js` | pure-WebGL live 3D companion: undulating `그물` net with bojagi cloth patches and the 3D `그물` mark driven by scroll, with CSS fallback and `prefers-reduced-motion` support |
| `docs/index.html` | docs pointer linking to the repository README |
| `screens/` | `1x` and `@2x` light + dark screenshots of Geumul (`app-studio`, `app-viewer`, `app-library`, `app-home`), a working `geumul render` with metrics bar (`agent-render`), Blender vs Geumul `.usdz` comparison (`usd-blender`), and code/terminal cards (`scene-file`, `cli-loop`) |
| `img/` | the 3D logo (360 and 720 px, WebP and PNG), the SVG marks from Geumul, and Mycelium's logo (`mycelium-logo-256.png`, from mycelium-io.github.io) |
| `og.png` | the link preview, 1200 × 630, made from `assets/logo/geumul-banner.png` |
| `logo-256.png`, `apple-touch-icon.png` | raster icons from the SVG mark |
| `fonts/` | IBM Plex Sans, Cormorant Garamond (italic) and Geist Mono, all self-hosted under the SIL Open Font License (`fonts/OFL.txt`) |

The site's code is Apache-2.0 (`LICENSE`).
