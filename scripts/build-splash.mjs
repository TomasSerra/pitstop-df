// Builds the iOS launch images (public/splash/<w>x<h>.png) and the logo of the
// in-app splash (public/logo-splash.png). Both must look the same as AuthSplash
// (lib/firebase/auth-context.tsx) so the launch image hands over without a jump:
// same page background (body in app/globals.css), same logo size, centered.
import { mkdir, readFile, rm } from "node:fs/promises";
import sharp from "sharp";

const LOGO_WIDTH = 146; // CSS px, as in AuthSplash
const BACKGROUND = "#fef9f9"; // --background (oklch) in sRGB
const GLOWS = [
  // [rx, ry, cx, cy] in % of the screen, color, opacity
  [120, 60, 50, -10, "rgb(255,214,220)", 0.75],
  [80, 50, 110, 40, "rgb(255,228,232)", 0.7],
  [70, 45, -10, 80, "rgb(255,236,239)", 0.8],
];

const root = new URL("../", import.meta.url);
const path = (p) => new URL(p, root).pathname;
const screens = JSON.parse(await readFile(path("lib/splash-screens.json"), "utf8"));

// The icon is the sharpest source of the logo; it sits on white, so it is
// multiplied over the background instead of needing an alpha channel.
const logo = await sharp(path("public/icon-512x512.png")).trim({ threshold: 12 }).png().toBuffer();
await sharp(logo).toFile(path("public/logo-splash.png"));

function background(w, h) {
  const pct = (v, size) => (v / 100) * size;
  // First CSS layer is the topmost one, so paint them in reverse.
  const layers = GLOWS.map(([rx, ry, cx, cy, color, opacity], i) => ({
    def: `<radialGradient id="g${i}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1"
      gradientTransform="translate(${pct(cx, w)} ${pct(cy, h)}) scale(${pct(rx, w)} ${pct(ry, h)})">
      <stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/>
      <stop offset="0.6" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
    rect: `<rect width="100%" height="100%" fill="url(#g${i})"/>`,
  })).reverse();
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs>${layers.map((l) => l.def).join("")}</defs>
    <rect width="100%" height="100%" fill="${BACKGROUND}"/>${layers.map((l) => l.rect).join("")}</svg>`);
}

await rm(path("public/splash"), { recursive: true, force: true });
await mkdir(path("public/splash"), { recursive: true });

for (const { width, height, ratio, landscape } of screens) {
  const mark = await sharp(logo).resize({ width: LOGO_WIDTH * ratio }).toBuffer();
  const sizes = [[width, height], ...(landscape ? [[height, width]] : [])];
  for (const [w, h] of sizes) {
    const name = `${w * ratio}x${h * ratio}.png`;
    const { size } = await sharp(background(w * ratio, h * ratio))
      .composite([{ input: mark, gravity: "centre", blend: "multiply" }])
      .removeAlpha()
      .png({ palette: true, quality: 100, effort: 10 })
      .toFile(path(`public/splash/${name}`));
    console.log(name, `${Math.round(size / 1024)} KB`);
  }
}
