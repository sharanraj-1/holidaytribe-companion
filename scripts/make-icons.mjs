// Regenerates the installable PWA icons in public/icons from the official Holiday Tribe icon.
// Usage: node scripts/make-icons.mjs
//
// The official source files (public/brand/icon.webp 96x96, icon.png 75x75) are small, so the 192 and
// 512 renditions are upscaled and will look slightly soft. Replace public/brand/icon.webp with a
// larger or vector original from the Holiday Tribe brand team and re-run this script to sharpen them.
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public", "icons");
const source = join(root, "public", "brand", "icon.webp");
mkdirSync(out, { recursive: true });

const INK = "#0F0F0F";

/** The icon scaled to `size` px (lanczos), keeping its own rounded corners and transparency. */
const scaled = (size) => sharp(source).resize(size, size, { kernel: "lanczos3" }).png().toBuffer();

// "any" icons: the icon fills the canvas
await sharp(await scaled(192)).toFile(join(out, "icon-192.png"));
await sharp(await scaled(512)).toFile(join(out, "icon-512.png"));

// "maskable": the OS crops to a circle or squircle, so keep the artwork inside the 80% safe zone on a solid ink background
const inner = Math.round(512 * 0.6);
await sharp({ create: { width: 512, height: 512, channels: 4, background: INK } })
  .composite([{ input: await scaled(inner), gravity: "centre" }])
  .png()
  .toFile(join(out, "icon-maskable-512.png"));

console.log("Icons written to", out);
