#!/usr/bin/env node
/**
 * WCAG contrast check for the glass design.
 *
 * Glass is translucent, so a colour pair cannot be measured on its own: the page behind it matters. This script reads the
 * colour tokens from src/app/globals.css, builds the WORST backdrop the aurora can produce in each theme (brightest spot in
 * night mode, darkest spot in day mode), lays every glass surface on top of it, and measures the text colours on the result.
 *
 *   node scripts/check-contrast.mjs        (exit code 1 when a pair fails)
 */
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");

function block(selector) {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) throw new Error(`no ${selector} block`);
  return css.slice(start, css.indexOf("\n}\n", start));
}
function tokens(selector) {
  const out = {};
  for (const m of block(selector).matchAll(/--([\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

/** "#rrggbb" | "rgb(r g b / a)" -> [r,g,b,a] */
function parse(v) {
  v = v.trim();
  if (v.startsWith("#")) {
    const h = v.length === 4 ? [...v.slice(1)].map((c) => c + c).join("") : v.slice(1);
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1);
  }
  const m = v.match(/rgb\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)/);
  if (!m) throw new Error(`cannot parse colour: ${v}`);
  return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
}
const over = (top, bottom) => {
  const a = top[3];
  return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1);
};
const lum = ([r, g, b]) => {
  const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const hex = (c) => "#" + c.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");

/**
 * Paint the aurora (the radial gradients in --aurora) on a pixel grid for a few common screen sizes and return the
 * brightest and darkest real backdrop. Layers listed first sit on top; each fades linearly to transparent (premultiplied).
 */
function backdrops(t) {
  const base = parse(t.background);
  const layers = [...t.aurora.matchAll(/radial-gradient\(([\d.]+)rem ([\d.]+)rem at (-?[\d.]+)% (-?[\d.]+)%, rgb\(([\d.]+) ([\d.]+) ([\d.]+) \/ ([\d.]+)\), transparent ([\d.]+)%\)/g)].map((m) => ({
    rx: +m[1] * 16, ry: +m[2] * 16, cx: +m[3] / 100, cy: +m[4] / 100, c: [+m[5], +m[6], +m[7]], a: +m[8], stop: +m[9] / 100,
  }));
  if (!layers.length) throw new Error("could not read the aurora gradients");
  let light = null, dark = null;
  for (const [W, H] of [[390, 844], [768, 1024], [1440, 900], [1920, 1080]]) {
    for (let y = 0; y <= H; y += H / 40) {
      for (let x = 0; x <= W; x += W / 40) {
        let px = [...base.slice(0, 3), 1];
        for (const l of [...layers].reverse()) {
          const d = Math.hypot((x - l.cx * W) / l.rx, (y - l.cy * H) / l.ry);
          const a = d >= l.stop ? 0 : l.a * (1 - d / l.stop);
          if (a > 0) px = over([...l.c, a], px);
        }
        if (!light || lum(px) > lum(light)) light = px;
        if (!dark || lum(px) < lum(dark)) dark = px;
      }
    }
  }
  return { lightest: light, darkest: dark };
}

const failures = [];
function report(theme, surface, label, fg, bg, min, note = "") {
  const r = ratio(fg, bg);
  const ok = r >= min;
  if (!ok) failures.push(`${theme}: ${label} on ${surface} = ${r.toFixed(2)} (needs ${min})`);
  console.log(`  ${ok ? "ok " : "FAIL"} ${r.toFixed(2).padStart(5)}  (>= ${min})  ${label} on ${surface} ${hex(bg)}${note}`);
}

for (const [theme, selector] of [["day", ":root"], ["night", ".dark"]]) {
  const t = { ...tokens(":root"), ...(selector === ".dark" ? tokens(".dark") : {}) };
  const bd = backdrops(t);
  // night text is light, so the LIGHTEST backdrop is the worst; day text is dark, so the DARKEST backdrop is the worst
  const worst = theme === "night" ? bd.lightest : bd.darkest;
  console.log(`\n== ${theme.toUpperCase()}  (worst backdrop ${hex(worst)}, range ${hex(bd.darkest)} .. ${hex(bd.lightest)})`);

  const surfaces = {
    "page": worst,
    "card": over(parse(t.card), worst),
    "glass (low)": over(parse(t["glass-b"]), worst),
    "glass (high)": over(parse(t["glass-a"]), worst),
    "popover": over(parse(t.popover), worst),
    "glass-strong": over(parse(t["glass-strong"]), worst),
  };
  // the weakest fill in day mode is the most transparent one, in night mode the most opaque (lightest) one
  for (const [name, bg] of Object.entries(surfaces)) {
    report(theme, name, "foreground", parse(t.foreground), bg, 4.5);
    report(theme, name, "muted text", parse(t["muted-foreground"]), bg, 4.5);
    report(theme, name, "accent text (tint-text)", parse(t["tint-text"]), bg, 4.5);
    report(theme, name, "success", parse(t.success), bg, 4.5);
    report(theme, name, "warning", parse(t.warning), bg, 4.5);
    report(theme, name, "info", parse(t.info), bg, 4.5);
    report(theme, name, "error", parse(t.destructive), bg, 4.5);
    if (name !== "page") report(theme, name, "form border", parse(t.input), bg, 3); // fields always sit inside a glass panel
  }
  const prim = parse(t.primary);
  report(theme, "primary button", "button text", parse(t["primary-foreground"]), prim, 4.5);
  report(theme, "glow button", "button text", parse(t["glow-foreground"]), parse(t.glow), 4.5);
  report(theme, "whatsapp button", "white text", [255, 255, 255, 1], parse("#1f7a4d"), 4.5);

  // text on photographs sits on dark glass (see .glass-dark) - assume a fairly bright photo pixel behind it
  const photo = [150, 150, 150, 1];
  const darkGlass = over([8, 22, 16, 0.46], photo);
  report(theme, "dark glass over a bright photo", "on-image", parse(t["on-image"]), darkGlass, 4.5);
  report(theme, "dark glass over a bright photo", "on-image muted", parse(t["on-image-muted"]), darkGlass, 4.5);
  report(theme, "dark glass over a bright photo", "on-image tint", parse(t["on-image-tint"]), darkGlass, 4.5);
}

console.log(failures.length ? `\n${failures.length} FAILURE(S):\n - ${failures.join("\n - ")}` : "\nAll pairs pass WCAG AA.");
process.exit(failures.length ? 1 : 0);
