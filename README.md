# إسراء

A 48-second, endlessly looping particle artwork. Up to about 150,000 GPU particles become a rose, a bouquet, a spiral, Esraa's portrait, a poem and a heart. It starts by itself when the page opens.

## Publish with GitHub Desktop

1. Unzip the project. In GitHub Desktop choose **File > Add local repository**, select the `esraa` folder, then click **create a repository** when it offers to.
2. Click **Publish repository**.
3. On github.com open the repository, then **Settings > Pages > Build and deployment > Source** and choose **GitHub Actions**.
4. Open the **Actions** tab, select **Deploy to GitHub Pages**, and click **Run workflow**. (The first automatic run may fail because it started before step 3.)
5. The site appears at `https://<your-username>.github.io/<repository-name>/`. Every later push republishes it.

All paths are relative, so any repository name works.

**Privacy:** a GitHub Pages site can be opened by anyone who has the link, and on the free plan the repository must be public too, so the photo in `src/assets` can be downloaded. The page asks search engines not to index it, but that is a request, not a lock.

### Without GitHub Actions

`dist/` is a finished production build. Upload its contents to any static host.

## Run on your computer

Needs [Node.js](https://nodejs.org) 20 or newer.

```
npm install
npm run dev                # live preview
npm run build              # production build in dist/
npm run build:standalone   # everything in one HTML file, in standalone/
```

## Change things

| What | Where |
| --- | --- |
| Name, poem, when each verse begins | `src/config.ts` (also the hidden text in `index.html`, for screen readers) |
| Camera path | `src/timeline.ts` |
| Roses, leaves, wrapping, ribbon | `src/geometry/` |
| Motion, light and colour | `src/shaders/` |
| Particle counts per device | `src/quality.ts` |
| Photo | `python tools/prepare_portrait.py cutout.png src/assets/esraa.webp`, then adjust `FACE` in `src/config.ts` |

`prepare_portrait.py` needs a picture whose background is already transparent, plus `pip install opencv-python numpy`.

Two address options help while editing: `?t=24` freezes the artwork at second 24, and `?q=high`, `?q=medium` or `?q=low` forces a quality level.

## How it works

- One set of particles carries a position for every scene. The vertex shader blends between them, so nothing is swapped or cross-faded.
- Petals are parametric curved sheets. Particles are spread over them by Poisson-disc sampling and drawn as tiny discs lying in the surface, with baked soft shadows.
- The portrait is never drawn as an image. Each particle reads its own colour from the original photo; the face gets the densest particles.
- Verses and name are shaped by the browser's Arabic text engine, then sampled into particles. The verse particles later form the heart.
- If a device runs slowly, the page lowers resolution first, then particle count.

## Credits

[three.js](https://threejs.org) (MIT). Fonts: Amiri and Aref Ruqaa (SIL Open Font License, texts in `src/assets`).
