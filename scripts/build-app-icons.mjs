// Renders the Home Screen icons from assets/app-icon.svg (alan's Cross Stroke star, chosen 2026-12-14; geometry kept exactly
// as given, recoloured gold star / cream cross stroke on warm charcoal) (run by hand after changing the artwork; the PNGs are
// committed). apple-icon.png is Next's apple-touch-icon file convention; public/app-icon/ holds the manifest icons.
import { readFileSync } from "node:fs";
import sharp from "sharp";

const svg = readFileSync(new URL("../assets/app-icon.svg", import.meta.url));
const out = [
  ["../app/apple-icon.png", 180],
  ["../public/app-icon/icon-192.png", 192],
  ["../public/app-icon/icon-512.png", 512],
];
for (const [file, size] of out) {
  await sharp(svg, { density: 144 }).resize(size, size).flatten({ background: "#171614" }).png().toFile(new URL(file, import.meta.url).pathname);
  console.log(file, size);
}
