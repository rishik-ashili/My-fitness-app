# Build tools

- `build_catalog.py` merges free-exercise-db with MoveKit's CC BY 4.0 metadata into `app/src/main/assets/www/catalog.json`, and tags each exercise with a 3D animation, equipment, calories and injury risks.
- `anim3d/anim3d.src.js` is the 3D demo engine. Rebuild the bundle with:
  `npm i three esbuild && npx esbuild anim3d/entry.js --bundle --minify --format=iife --outfile=../app/src/main/assets/www/anim3d.js`
