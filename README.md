# varjiboy-site

Personal site at [varjiboy.net](https://www.varjiboy.net).

A spinning Minecraft head (Varjiboy's skin) over a starfield, with an "Enter"
gate that starts the music and social links in the corner.

## Structure

```
index.html          markup
css/styles.css      all styles
js/script.js        starfield, head, gate + audio
assets/song.m4a     background music
```

No build step, no dependencies — plain HTML/CSS/JS.

## Run locally

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

Then visit http://localhost:8000. Serve it over HTTP rather than opening the
file directly — browsers block audio and some canvas APIs on `file://`.

## Deploy

```sh
vercel --prod
```

## Notes

- The head is a CSS 3D cube; each face is an 8×8 crop of the skin texture
  inlined as a base64 data URI in `css/styles.css`.
- Music only starts after the Enter click, because browsers block autoplay
  without a user gesture.
- Social link URLs are placeholders (`href="#"`) — set the real YouTube and
  Discord URLs in `index.html`.
