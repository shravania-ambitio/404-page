// The moving scene behind the lost page.
//
//   const stop = mountLighthouse(root, { assets: "/lost-page/" });
//   stop();   // when the page goes away
//
// `root` holds a <canvas> and an element marked [data-lost-copy]; the scene keeps clear of those words.
// If the browser has no WebGL2, or a picture fails to load, the words stay on the plain dawn colours from the CSS.

import { createPainter, loadImage } from "./webgl.js";
import { SCENE } from "./shader.js";

// Measured from the pictures. `sea` is where the horizon sits on the headland, `foot` where the lighthouse stands.
const LAND = { ratio: 2752 / 1041, sea: 0.1587, foot: [0.6095, 0.064] };
const TOWER = { ratio: 200 / 1192, lamp: 0.152 };
const STERN = { width: 522, height: 304 };
const BOW = { width: 560, height: 316 };

const PICTURES = {
  tCloudBank: "cloud-bank.webp",
  tCloudA: "cloud-small-a.webp",
  tCloudB: "cloud-small-b.webp",
  tStern: "boat-back.webp",
  tBow: "boat-front.webp",
  tWind: "headland-wind-map.png",
  tTower: "lighthouse.webp",
};

const STILL_AT = 6;          // the moment shown when the visitor prefers no motion
const DROPS = 6;             // ripples the cursor can leave at once
const { sin, cos, min, max } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const isPhone = (w, h) => w < 760 || w < h * 0.9;

export function mountLighthouse(root, { assets = "/lost-page/" } = {}) {
  const canvas = root.querySelector("canvas");
  const copy = root.querySelector("[data-lost-copy]");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const events = new AbortController();

  let painter = null, observer = null, frameId = 0, stopped = false;
  let width = 0, height = 0, density = min(2, window.devicePixelRatio || 1);
  let phone = null, scene = null, time = 0, last = 0, frames = 0, spent = 0;
  let aim = null, pointer = null, idle = 9, beam = still ? 1 : 0;
  const drops = new Float32Array(DROPS * 4);
  let nextDrop = 0, lastDrop = null;

  // ---------- where everything stands ----------
  const layout = () => {
    const w = (width = root.clientWidth), h = (height = root.clientHeight);
    const wordsEnd = copy.offsetTop + copy.offsetHeight;
    const sideways = h < 480 && w > 700;                 // a phone held sideways

    const horizon = phone ? clamp(h * 0.665, wordsEnd + 140, h * 0.78) : h * (sideways ? 0.74 : 0.705);
    const towerX = w * (phone ? 0.805 : sideways ? 0.9 : 0.815);

    let landHeight = phone
      ? min((1.6 * w) / LAND.ratio, (h - horizon) * 1.05)
      : max((h - horizon) / (1 - LAND.sea), (0.66 * w) / LAND.ratio);
    const landWidth = max(landHeight * LAND.ratio, (w - towerX) / (1 - LAND.foot[0]));
    landHeight = landWidth / LAND.ratio;
    const land = [towerX - LAND.foot[0] * landWidth, horizon - LAND.sea * landHeight, landWidth, landHeight];

    const towerTop = phone ? wordsEnd + 12 : max(16, h * 0.03);
    const towerHeight = land[1] + LAND.foot[1] * landHeight + 3 - towerTop;
    const towerWidth = towerHeight * TOWER.ratio;

    // `half` is the width of the back half. `waterY` is where the water meets the boat.
    const rocksEnd = land[1] + landHeight * 0.545;
    const half = phone ? min(w * 0.29, (h - rocksEnd) * 0.75) : min(w * 0.112, (h - horizon) * 0.72);
    const boatX = phone ? (w - half * 2.1) * 0.34 : w * 0.13;
    const waterY = phone ? rocksEnd + max(half * 0.36, (h - rocksEnd) * 0.44) : horizon + (h - horizon) * 0.46;
    const scale = half / STERN.width;
    const boatY = waterY - STERN.height * scale * 0.85;

    scene = {
      horizon, land, half,
      tower: [towerX - towerWidth / 2, towerTop, towerWidth, towerHeight],
      lamp: [towerX, towerTop + TOWER.lamp * towerHeight],
      sun: [w * (phone ? 0.34 : 0.5), horizon - min(w, h) * 0.05],
      stern: [boatX, boatY, half, STERN.height * scale],
      bow: [boatX + half * 1.01, boatY - 12 * scale, BOW.width * scale, BOW.height * scale],
    };
    painter.size(w, h, density);
    if (!aim || still) aim = [scene.sun[0], horizon];
  };

  // The headland for phones has no ground in front, so there is open water for the boat.
  const fit = async () => {
    if (stopped || !root.clientWidth) return;
    const nowPhone = isPhone(root.clientWidth, root.clientHeight);
    if (nowPhone !== phone) {
      const picture = await loadImage(assets + (nowPhone ? "headland-phone.webp" : "headland.webp"));
      if (stopped) return;
      phone = nowPhone;
      painter.texture("tLand", picture);
    }
    layout();
    if (still) paint(0);
  };

  // ---------- motion ----------
  const moveBeam = (step) => {
    idle += step;
    if (still) return;
    const { lamp, horizon } = scene;
    let to = pointer;
    if (!pointer || idle > 3.2) {                          // no cursor for a while: sweep slowly across the sea
      const s = 0.5 - 0.5 * cos(time * 0.46);
      const from = phone ? 0 : width * 0.12, until = lamp[0] - width * (phone ? 0.22 : 0.16);
      to = [from + (until - from) * s, horizon + (height - horizon) * (0.1 + 0.1 * sin(time * 0.31))];
    }
    const x = to[0] > lamp[0] + 40 ? to[0] : min(to[0], lamp[0] - 30);
    const y = max(to[1], lamp[1] - height * 0.3);
    const k = 1 - Math.exp(-step * (idle > 3.2 ? 1.5 : 5));
    aim = [aim[0] + (x - aim[0]) * k, aim[1] + (y - aim[1]) * k];
  };

  const paint = (step) => {
    if (!scene) return;
    for (let i = 0; i < DROPS; i++) if (drops[i * 4 + 2] > 0) drops[i * 4 + 2] += step;
    beam = min(1, beam + step / 1.1);
    moveBeam(step);
    const { half } = scene, t = time;
    painter.draw({
      uTime: t + 20,
      uLand: scene.land, uTower: scene.tower, uStern: scene.stern, uBow: scene.bow,
      uLamp: scene.lamp, uSun: scene.sun, uHorizon: scene.horizon, uAim: aim, uDrops: drops,
      // each half drifts, bobs and tilts at its own pace
      uSternMove: [
        sin(t * 0.21) * half * 0.025,
        (sin(t * 0.83) * 0.6 + sin(t * 1.31 + 1) * 0.4) * half * 0.02,
        sin(t * 0.67 + 0.4) * 0.034 + 0.012,
      ],
      uBowMove: [
        sin(t * 0.18 + 2) * half * 0.028,
        (sin(t * 0.76 + 2.1) * 0.6 + sin(t * 1.19) * 0.4) * half * 0.022,
        sin(t * 0.59 + 2.6) * 0.038 - 0.01,
      ],
      uPhone: phone ? 1 : 0,
      uBeam: beam * (beam < 1 ? 0.6 + 0.4 * sin(beam * 40) : 1),   // the lamp flickers on
    });
  };

  const tick = (now) => {
    frameId = requestAnimationFrame(tick);
    const ms = now - last;
    last = now;
    if (ms < 120) {                                        // on a slow device, draw fewer pixels
      spent += ms;
      if (++frames === 50) {
        if (spent / frames > 23 && density > 1) { density = max(1, density * 0.8); layout(); }
        frames = spent = 0;
      }
    }
    const step = min(0.05, ms / 1000);
    time += step;
    paint(step);
  };

  // ---------- cursor and touch ----------
  const point = (event, press) => {
    if (!scene || still) return;
    const box = root.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
    pointer = [x, y];
    idle = 0;
    const far = !lastDrop || Math.hypot(x - lastDrop[0], y - lastDrop[1]) > 70;
    if (y > scene.horizon + 14 && (press || far)) {
      drops.set([x, y, 0.02, 0], nextDrop * 4);
      nextDrop = (nextDrop + 1) % DROPS;
      lastDrop = [x, y];
    }
  };
  const listen = { signal: events.signal };
  root.addEventListener("pointermove", (e) => point(e, false), listen);
  root.addEventListener("pointerdown", (e) => { if (!e.target.closest("a, button")) point(e, true); }, listen);
  root.addEventListener("pointerleave", () => { idle = 9; }, listen);

  // ---------- start ----------
  (async () => {
    const names = Object.keys(PICTURES);
    const pictures = await Promise.all([...names.map((n) => loadImage(assets + PICTURES[n])), document.fonts?.ready]);
    if (stopped) return;
    painter = createPainter(canvas, SCENE);
    if (!painter) return;
    names.forEach((name, i) => painter.texture(name, pictures[i]));
    if (still) time = STILL_AT;
    await fit();
    if (stopped) return;
    observer = new ResizeObserver(() => fit().catch(() => {}));
    observer.observe(root);
    paint(0);
    root.setAttribute("data-lost-ready", "");
    if (still) return;
    last = performance.now();
    frameId = requestAnimationFrame(tick);
  })().catch((error) => console.warn("Lost page: showing the plain version.", error));

  return () => {
    stopped = true;
    cancelAnimationFrame(frameId);
    observer?.disconnect();
    events.abort();
  };
}
