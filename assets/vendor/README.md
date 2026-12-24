# Vendored libraries

The site has no build step. These two files are copied in so the page does not depend on a CDN.

| File | Source | Used by |
| --- | --- | --- |
| `anime.esm.min.js` | [anime.js](https://github.com/juliangarnier/anime) 5.1.0, `dist/bundles/anime.esm.min.js`, unchanged | `assets/fx.js`, `assets/ur3d.js` |
| `three.min.js` | [three.js](https://github.com/mrdoob/three.js) r188, tree-shaken to the classes `ur3d.js` imports | `assets/ur3d.js` (loaded only when the Ur section is near the viewport) |

## Rebuilding `three.min.js`

Needed only when `ur3d.js` starts importing a three.js class that is not in the bundle yet.

```bash
npm pack three@0.188.0 && tar -xzf three-0.188.0.tgz
```

Create `three-entry.js` next to the unpacked `package/` folder, listing every class `ur3d.js` imports:

```js
export { WebGLRenderer, Scene /* …the same names as the import in ur3d.js… */ } from './package/build/three.module.js';
```

```bash
npx esbuild three-entry.js --bundle --minify --format=esm --legal-comments=none --outfile=three.min.js
```

Both libraries are MIT licensed.
