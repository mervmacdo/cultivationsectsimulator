# Painted battle trial

A separate page that tests real art, bigger effects and sound on one fight. It shares no code or save with the game in `next/`.

- `art.js` lists every picture, its robe colour and its credit. To change the art, change that file and `art/`.
- `fx.js` holds the clock (slow motion, hit stop), effects and the bending mesh that makes a flat painting move.
- `battle.js` is the fight. `sound.js` makes all sound in code.

No build step: serve this folder and open `index.html`. The pictures in `art/` are Merv's own, made with an AI image generator and cut out from their plain backgrounds.
PixiJS 8.24.0 (MIT) is in `vendor/`.
