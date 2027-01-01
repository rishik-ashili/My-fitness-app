# Build tools

- `build_catalog.py` merges free-exercise-db with MoveKit's CC BY 4.0 metadata into `app/src/main/assets/www/catalog.json`, and tags each exercise with a 3D animation, equipment, calories and injury risks.
- `anim3d/anim3d.src.js` is the 3D demo engine. Rebuild the bundle with:
  `npm i three esbuild && npx esbuild anim3d/entry.js --bundle --minify --format=iife --outfile=../app/src/main/assets/www/anim3d.js`
- `anim3d/bodyfig.js` loads and skins the 3D body; `anim3d/thumbs.py` renders the small list pictures (`www/th/`).
- `body/` shapes the MakeHuman base mesh (CC0, from the mpfb2 repo), fits it to the demo skeleton, paints the muscle map and writes `body.bin` and `body.webp`. Run `bake1.py`, `bake2.py`, `muscles.py`, `export.py` in that order.
- `audit/audit.py` decides the main and helping muscles and the log type of every exercise; `audit/finalize.py` writes them to `catalog.json`, `exdb.json` and `exmeta.json`. Paths in these scripts point at the machine they were written on.
