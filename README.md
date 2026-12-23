# Brito family Christmas card 2026

`index.html` is the card. It opens on a sealed envelope, plays a 44-second film with sound, then hands over to the interactive paper card. If the film cannot load, the paper envelope opens instead.

- `film/`: the finished films (landscape and portrait) and their first frames
- `video/`: the film's source, built with Remotion and three.js

## Rebuild the film

```bash
cd video && npm ci
```

```bash
npm run score && npm run render
```

`npm run score` needs Python 3 with NumPy. It writes the music, an original arrangement of the traditional "We Wish You a Merry Christmas". `npm run render` writes both masters to `video/out/`.

Every scene time is in `video/src/timing.ts`, and the words are in `video/src/Titles.tsx`.
