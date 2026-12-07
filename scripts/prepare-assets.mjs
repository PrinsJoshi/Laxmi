/**
 * Builds web-ready assets from the originals in /images (kept untouched).
 *   - copies service photos into public/images/services/<slug>-{desktop,mobile}.webp
 *   - builds 1200x630 share cards into public/images/og/<slug>.jpg
 *     (+ the poster versions with baked-in text into public/images/posters)
 *   - converts logo.jpeg (white background) into transparent PNGs for light AND dark themes
 *   - creates favicon / apple icon / Open Graph image
 * Run:  npm run assets
 */
import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "images");
const pub = path.join(root, "public");

const SLUGS = ["haircut", "beard-shave", "head-massage", "hair-spa", "facial", "hair-color"];

async function ensure(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function copyPhotos() {
  const services = path.join(pub, "images/services");
  const posters = path.join(pub, "images/posters");
  await ensure(services);
  await ensure(posters);
  const og = path.join(pub, "images/og");
  await ensure(og);
  for (const s of SLUGS) {
    // 1200x630 JPEG share card (WhatsApp / Facebook / LinkedIn previews do not all support WebP)
    await sharp(path.join(src, "laptopscreen", `laxmi-${s}-desktop.webp`))
      .resize(1200, 630, { fit: "cover", position: "centre" })
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile(path.join(og, `${s}.jpg`));
    // clean (no text) versions -> used with HTML text overlay
    for (const [form, w, h] of [["desktop", 1920, 1080], ["mobile", 1080, 1920]]) {
      await sharp(path.join(src, `laxmi-notext-${s}-${form}.webp`))
        .resize(w, h, { fit: "cover" })
        .webp({ quality: 80 })
        .toFile(path.join(services, `${s}-${form}.webp`));
    }
    // poster versions with the baked-in gold title -> used in the gallery
    await sharp(path.join(src, "laptopscreen", `laxmi-${s}-desktop.webp`))
      .webp({ quality: 80 })
      .toFile(path.join(posters, `${s}-desktop.webp`));
    await sharp(path.join(src, "mobile", `laxmi-${s}-mobile.webp`))
      .webp({ quality: 80 })
      .toFile(path.join(posters, `${s}-mobile.webp`));
  }
}

/**
 * White-background -> transparent. For each pixel we recover the colour that, composited over
 * white, gives the observed pixel with the smallest alpha possible. Anti-aliased edges stay smooth.
 * `recolor` lets us lighten the dark-green parts for the dark theme.
 */
async function transparentLogo(recolor) {
  const { data, info } = await sharp(path.join(src, "logo.jpeg"))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    let r = data[i], g = data[i + 1], b = data[i + 2];
    // treat near-white as fully transparent (kills JPEG noise)
    const minC = Math.min(r, g, b);
    let a = (255 - minC) / 255;
    if (a < 0.04) { out[j] = out[j + 1] = out[j + 2] = out[j + 3] = 0; continue; }
    a = Math.min(1, a * 1.02);
    let R = Math.round((r - 255 * (1 - a)) / a);
    let G = Math.round((g - 255 * (1 - a)) / a);
    let B = Math.round((b - 255 * (1 - a)) / a);
    R = Math.max(0, Math.min(255, R)); G = Math.max(0, Math.min(255, G)); B = Math.max(0, Math.min(255, B));
    if (recolor) [R, G, B] = recolor(R, G, B);
    out[j] = R; out[j + 1] = G; out[j + 2] = B; out[j + 3] = Math.round(a * 255);
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } });
}

/**
 * Dark theme variant. Instead of un-premultiplying (which makes thin copper lines look dim and
 * brown on a dark surface) we classify each pixel as green ink or copper ink, paint it with a
 * bright fixed ink colour and derive alpha from coverage.
 */
async function darkLogo() {
  const { data, info } = await sharp(path.join(src, "logo.jpeg")).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  const GREEN = [228, 239, 231];
  const COPPER = [226, 168, 122];
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const minC = Math.min(r, g, b);
    const cov = (255 - minC) / 255;
    if (cov < 0.05) { out[j + 3] = 0; continue; }
    const copper = r - g > 10;
    const ink = copper ? COPPER : GREEN;
    const denom = copper ? 0.5 : 0.8; // copper lines are light, so reach full opacity sooner
    const a = Math.min(1, cov / denom);
    out[j] = ink[0]; out[j + 1] = ink[1]; out[j + 2] = ink[2]; out[j + 3] = Math.round(a * 255);
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } });
}

// erase the top of the wordmark "L" which intrudes into the lotus crop
async function cropMark(buf, box) {
  const cut = await sharp({ create: { width: 120, height: 40, channels: 4, background: "#000" } }).png().toBuffer();
  return sharp(buf).extract(box).composite([{ input: cut, left: 0, top: 672, blend: "dest-out" }, { input: cut, left: 760, top: 690, blend: "dest-out" }]).png().toBuffer();
}

async function logos() {
  const dir = path.join(pub, "brand");
  await ensure(dir);
  const light = await transparentLogo(null);
  const dark = await darkLogo();
  const fullBox = { left: 150, top: 90, width: 960, height: 1030 }; // trim empty margins
  const markBox = { left: 190, top: 110, width: 880, height: 710 }; // lotus + figures, no wordmark

  const lightPng = await light.png().toBuffer();
  const darkPng = await dark.png().toBuffer();

  await sharp(lightPng).extract(fullBox).resize({ width: 900 }).png({ compressionLevel: 9 }).toFile(path.join(dir, "logo-full-light.png"));
  await sharp(darkPng).extract(fullBox).resize({ width: 900 }).png({ compressionLevel: 9 }).toFile(path.join(dir, "logo-full-dark.png"));
  await sharp(await cropMark(lightPng, markBox)).resize({ width: 520 }).png({ compressionLevel: 9 }).toFile(path.join(dir, "logo-mark-light.png"));
  await sharp(await cropMark(darkPng, markBox)).resize({ width: 520 }).png({ compressionLevel: 9 }).toFile(path.join(dir, "logo-mark-dark.png"));

  // favicon / app icon: lotus mark on a deep emerald rounded square
  const mark = await sharp(await cropMark(darkPng, markBox)).resize({ width: 380 }).png().toBuffer();
  const mkIcon = async (size, file, radius) => {
    const bg = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#0B1C15"/></svg>`
    );
    const m = await sharp(mark).resize({ width: Math.round(size * 0.78) }).toBuffer();
    await sharp(bg).composite([{ input: m, gravity: "center" }]).png().toFile(file);
  };
  await mkIcon(512, path.join(root, "src/app/icon.png"), 112);
  await mkIcon(180, path.join(root, "src/app/apple-icon.png"), 0);
}

async function ogImage() {
  const W = 1200, H = 630;
  const bg = await sharp(path.join(src, "laxmi-notext-haircut-desktop.webp")).resize(W, H, { fit: "cover" }).toBuffer();
  const overlay = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#07110D" stop-opacity=".94"/><stop offset=".55" stop-color="#07110D" stop-opacity=".6"/><stop offset="1" stop-color="#07110D" stop-opacity="0"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#g)"/>
      <!-- frosted-glass panel, same look as the website -->
      <rect x="44" y="352" width="640" height="236" rx="30" fill="#ffffff" fill-opacity=".08" stroke="#ffffff" stroke-opacity=".22" stroke-width="1.5"/>
      <text x="76" y="418" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="300" font-size="48" fill="#F1F6F2">New Hair, New Look,</text>
      <text x="76" y="478" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="300" font-size="48" fill="#D2E6A6">New Confidence!</text>
      <text x="76" y="530" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="300" font-size="24" fill="#CDDAD2">Haircut · Beard · Hair Spa · Facial · Colour</text>
      <text x="76" y="566" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="300" font-size="24" fill="#F1F6F2">Ajmer, Rajasthan   |   Book online</text>
    </svg>`
  );
  const logo = await sharp(path.join(pub, "brand/logo-full-dark.png")).resize({ height: 270 }).toBuffer();
  await sharp(bg)
    .composite([{ input: overlay }, { input: logo, left: 56, top: 40 }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(root, "src/app/opengraph-image.png"));
  // same card at a stable public URL: pages that define their own openGraph must reference it explicitly
  await fs.copyFile(path.join(root, "src/app/opengraph-image.png"), path.join(pub, "images/og/default.png"));
}

/** installable-app icons for the web manifest */
async function appIcons() {
  const dir = path.join(pub, "icons");
  await ensure(dir);
  for (const size of [192, 512]) {
    await sharp(path.join(root, "src/app/icon.png")).resize(size, size).png({ compressionLevel: 9 }).toFile(path.join(dir, `icon-${size}.png`));
  }
}

await copyPhotos();
await logos();
await ogImage();
await appIcons();
console.log("assets ready");
