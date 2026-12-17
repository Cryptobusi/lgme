/**
 * Temporary publish for lgme.app.
 * Version 1 stays in the repo. This build does not ship it,
 * except the Egonomist poem, which Egonomic Anonymous still links.
 * Revert this file, package.json "build", and the vercel.json
 * build/output/redirect block to open version 1 again.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const dist = new URL("../dist/", import.meta.url);
mkdirSync(dist, { recursive: true });

for (const name of ["lgme-fishbowl.jpg", "lgme-fishbowl.mp4"]) {
  if (existsSync(name)) copyFileSync(name, new URL(name, dist));
}

if (existsSync("egonomist.html")) {
  const poem = readFileSync("egonomist.html", "utf8").replace(
    /\n\s*<script src="\/js\/site-nav\.js"><\/script>/,
    "",
  );
  writeFileSync(new URL("egonomist.html", dist), poem);
}

writeFileSync(
  new URL("lock.js", dist),
  `var V2 = "https://v2.lgme.app/";
var KEY = "lgme.v1.filmSeen";

if (sessionStorage.getItem(KEY) === "1") location.replace(V2);

function openV2() {
  try { sessionStorage.setItem(KEY, "1"); } catch (e) {}
  location.replace(V2);
}

var film = document.getElementById("film");
var seen = false;
function arm() {
  if (seen) return;
  seen = true;
  film.classList.add("is-seen");
}

if ("IntersectionObserver" in window) {
  var watch = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting && entry.intersectionRatio > 0.6) arm();
    });
  }, { threshold: [0.6] });
  watch.observe(film);
} else {
  arm();
}

function pastFilm() {
  if (!seen) return;
  if (window.scrollY > film.offsetHeight * 0.35) openV2();
}

addEventListener("scroll", pastFilm, { passive: true });
addEventListener("wheel", function (event) {
  if (seen && event.deltaY > 0) openV2();
}, { passive: true });

var touchY = null;
addEventListener("touchstart", function (event) {
  touchY = event.touches[0].clientY;
}, { passive: true });
addEventListener("touchmove", function (event) {
  if (!seen || touchY == null) return;
  if (touchY - event.touches[0].clientY > 48) openV2();
}, { passive: true });

document.getElementById("enter-v2").addEventListener("click", openV2);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(function () {});
}
`,
);

writeFileSync(
  new URL("sw.js", dist),
  `self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.map(function (key) { return caches.delete(key); }));
    await self.clients.claim();
  })());
});
`,
);

writeFileSync(
  new URL("index.html", dist),
  `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="#0c100c" />
  <title>lgme</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    html, body { margin: 0; background: #0c100c; color: #f4f1e8; }
    body { font-family: Figtree, ui-sans-serif, sans-serif; }
    #film {
      position: relative;
      height: 50dvh;
      min-height: 50dvh;
      background: #000 center / cover no-repeat url("/lgme-fishbowl.jpg");
    }
    #film iframe, #film video {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      border: 0;
      background: transparent;
    }
    .next {
      min-height: 50dvh;
      display: grid;
      align-content: center;
      justify-items: center;
      padding: 1.25rem 1.25rem 2rem;
      text-align: center;
    }
    .next p { margin: 0 auto; max-width: 28rem; line-height: 1.45; }
    .kicker {
      margin-bottom: 0.6rem;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #c6a15b;
      font-size: 0.72rem;
    }
    button {
      margin-top: 1.1rem;
      min-height: 48px;
      padding: 0.7rem 1.2rem;
      border: 0;
      border-radius: 999px;
      background: #c6a15b;
      color: #1a1408;
      font: inherit;
      font-weight: 700;
    }
    a { color: inherit; }
  </style>
</head>
<body>
  <section id="film" aria-label="Opening film">
    <iframe
      src="https://www.youtube-nocookie.com/embed/X1DRDcGlSsE?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1"
      title="Fishbowl"
      allow="autoplay; fullscreen; picture-in-picture"
      referrerpolicy="strict-origin-when-cross-origin"
    ></iframe>
  </section>
  <section class="next">
    <p class="kicker">Continue</p>
    <p>Continue to enter.</p>
    <button type="button" id="enter-v2">Continue to enter</button>
  </section>
  <noscript><p><a href="https://v2.lgme.app/">Open version 2</a></p></noscript>
  <script src="/lock.js"></script>
</body>
</html>
`,
);

console.log("version 1 locked. dist is the film, the poem, then version 2.");
