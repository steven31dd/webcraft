# SiteCraft

A drag-and-drop, Canva-style website builder built on **Node.js + Express**.
Design visually, then export **clean, commented, human-readable HTML, CSS and JavaScript** that you can host anywhere.

## Quick start

```bash
npm install
npm start            # http://localhost:3000
# or: npm run dev    # restarts on file changes
```

No build step and no front-end framework, so the editor code is as readable as the sites it exports.

## What you can do

| Area | Features |
| --- | --- |
| **Canvas** | Click to select, drag to move, 8 resize handles, rotate handle, smart snapping guides (Alt disables), drag elements between sections, drag section bottoms to resize, zoom (Ctrl + wheel) |
| **Elements** | Headings, subheadings, body text, labels, quotes, buttons, images (upload, URL or drag a file onto the canvas), YouTube/Vimeo video, 9 shapes and lines, custom HTML embeds |
| **Text** | Double-click to type, bold/italic/underline/links on selected words, 17 fonts, size, weight, colour, alignment, line height, letter spacing, case. Corner handles scale text like Canva |
| **Styling** | Colours with a brand palette, gradients, borders, corner radius, padding, opacity, shadows, blur, hover effects (colour, grow, shadow), scroll-in animations, per-element custom CSS |
| **Sections** | 10 ready-made blocks (navbar, hero, features, gallery, about, testimonial, CTA, footer, portfolio intro, blank), background colour, gradient, image, overlay, parallax, sticky menus |
| **Site** | Multiple pages, SEO title and description per page, favicon, default font and colours, site-wide custom CSS and JavaScript |
| **Workflow** | Undo/redo (150 steps), autosave, layers panel (lock, hide, reorder), copy/paste/duplicate, keyboard shortcuts, templates, projects list, import/export project JSON |
| **Output** | Live preview at desktop/tablet/phone widths, export as .zip or straight to `exports/<site>/` on the server |
| **Responsive** | Desktop layout scales with the window; below 768px elements stack in natural reading order. Any element can be hidden on phones |

### Keyboard shortcuts

`Ctrl/Cmd+Z` undo · `Ctrl/Cmd+Shift+Z` or `Ctrl+Y` redo · `Ctrl/Cmd+D` duplicate · `Ctrl/Cmd+C / V` copy/paste · `Delete` remove · arrows nudge (Shift = 10px) · `Enter` edit text · `Esc` deselect · `Ctrl/Cmd+S` save now · `Ctrl/Cmd+0` fit

## What an export looks like

```
exports/brightside/
├── index.html      one file per page, indented, with a comment per section
├── about.html
├── styles.css      design tokens, base styles, one commented rule per element, mobile rules
├── script.js       scroll animations + your custom JavaScript (no dependencies)
├── assets/         uploaded images
└── project.json    the editable source; open it again in SiteCraft any time
```

Every element gets a readable class name from its layer name (`.hero-title`, `.nav-button`), so the CSS is easy to edit by hand.

Export from the command line (handy for CI/CD):

```bash
npm run export -- site-abc123            # a saved project id
npm run export -- ./my-site.json         # a project file
```

## Project structure

```
server.js                    Express app: API, static files, error handling
src/
  config.js                  ports and folders (all overridable with env vars)
  routes/projects.js         CRUD + export endpoints
  routes/uploads.js          image uploads
  services/exportService.js  writes a deployable folder
  storage/                   pluggable storage adapters (file, memory)
  utils/                     validation, HTTP helpers
shared/renderer.js           project JSON -> HTML/CSS/JS (used by BOTH browser and server)
public/                      the editor (plain JS, no build step)
  js/store.js                state, undo/redo, event bus
  js/canvas.js               rendering + drag/resize/rotate/snap/inline editing
  js/panels.js               properties panel
  js/left.js                 Add / Blocks / Layers / Pages tabs
  js/templates.js            presets, blocks and site templates (plain data)
  js/actions.js              editing commands
  js/api.js                  server API, with a localStorage fallback
scripts/
  build-standalone.js        bundles the editor into one offline HTML file
  export-cli.js              command-line export
```

### API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Server check |
| GET | `/api/projects` | List projects |
| POST | `/api/projects` | Create a project |
| GET / PUT / DELETE | `/api/projects/:id` | Read, save, delete |
| POST | `/api/projects/:id/export` | Write the site to `exports/<name>/` (viewable at `/sites/<name>/`) |
| POST | `/api/uploads` | Upload an image (`{ name, data: dataURL }`) |

## Scaling it up

* **Storage:** projects go through a tiny adapter interface (`list/get/save/remove`). Add `src/storage/postgresStore.js` (or Mongo, S3, ...), register it in `src/storage/index.js`, and run with `SITECRAFT_STORAGE=postgres`. A `memory` adapter is included as an example.
* **Uploads:** swap the body of `routes/uploads.js` for S3/Cloudinary and return the public URL; nothing else changes.
* **Stateless server:** all state lives in storage, so you can run several instances behind a load balancer once you use a shared store.
* **New element types:** add rendering in `shared/renderer.js` (`renderElement` + `visualDecls`), a preset in `templates.js`, a tile in `left.js`, and its controls in `panels.js`.
* **New blocks/templates:** they are plain data functions in `public/js/templates.js`.
* **Configuration:** `PORT`, `SITECRAFT_DATA_DIR`, `SITECRAFT_EXPORTS_DIR`, `SITECRAFT_STORAGE`, `SITECRAFT_JSON_LIMIT`.

## Running without the server

```bash
npm run build:standalone   # -> dist/sitecraft.html
```

Open that one file in any browser. Projects are saved in the browser, and exports download as a .zip.

## Notes and limits

* Authentication is not included. Before putting the editor on the public internet, add login (for example `express-session` + `passport`) in front of `/api` and the editor.
* SVG uploads are refused on the server because SVG files can contain scripts.
* The editor uses a free-form canvas (like Canva). The exported desktop layout scales horizontally with the window; text that wraps a lot on narrow laptops can overlap. Below 768px everything stacks, so phones stay clean.
* The phone layout hides navigation links that are marked "Hide on phones". Add your own hamburger menu with custom HTML/JS if you need one.
