# ThreeAsciiJs

A full-screen, chapter-by-chapter ASCII experiment built with Three.js, GSAP, and Vite.

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. `npm run build` creates the production build in `dist/`; `npm run preview` serves that build.

The same GPU particle field morphs through a vortex, capsule, sphere, bonded molecule, molecular system, and returning vortex — always centred, one screen per chapter. A wheel flick, swipe, arrow key, or Space moves exactly one chapter (GSAP Observer); each chapter's single line animates in word by word and stays until the next move. The capsule and sphere chapters add a matrix-style glyph rain on the flanks. The pointer displaces nearby glyphs. The Playground controls motion, character count, and cursor influence. Day/night mode is stored locally. Reduced-motion preferences pause automatic rotation.

Source: `src/main.js` contains shape generation, glyph shaders, animation, and controls. `src/style.css` contains responsive layouts and theme tokens. The manifesto lives in `index.html`.
