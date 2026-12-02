#!/usr/bin/env node
// Guards the theme colors:
//  1. No `hsl(var(--token))`: tokens are oklch(), so that syntax is an invalid color.
//  2. Text/background token pairs in app/globals.css meet WCAG AA in light and dark.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCAN_DIRS = ["packages/underverse/src", "app", "components", "lib", "hooks", "contexts"];
const THEME_FILE = "app/globals.css";

// [foreground token, background token, minimum ratio]
const CONTRAST_PAIRS = [
  ["foreground", "background", 4.5],
  ["foreground", "card", 4.5],
  ["muted-foreground", "background", 4.5],
  ["muted-foreground", "muted", 4.5],
  ["placeholder", "card", 4.5],
  ["placeholder", "muted", 4.5],
  ["primary-foreground", "primary", 4.5],
  ["secondary-foreground", "secondary", 4.5],
  ["success-foreground", "success", 4.5],
  ["warning-foreground", "warning", 4.5],
  ["info-foreground", "info", 4.5],
  ["destructive-foreground", "destructive", 4.5],
  // Brand colors are also used as link/accent text on the page background.
  ["primary", "background", 4.5],
];

const failures = [];

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const files = [];
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === "dist" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else if (/\.(tsx?|css|mjs)$/.test(entry.name)) files.push(full);
  }
  return files;
}

async function checkInvalidHslTokens() {
  for (const dir of SCAN_DIRS) {
    for (const file of await walk(path.join(ROOT, dir))) {
      const lines = (await fs.readFile(file, "utf8")).split("\n");
      lines.forEach((line, index) => {
        if (/hsl\(\s*var\(--/.test(line)) {
          failures.push(
            `${path.relative(ROOT, file)}:${index + 1}: hsl(var(--token)) is invalid because tokens are oklch(); use var(--token) or color-mix(in oklab, var(--token) N%, transparent).`,
          );
        }
      });
    }
  }
}

// ---------- color math ----------
function oklabToLinearSrgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.min(1, Math.max(0, v)));
}
const luminance = (lab) => {
  const [r, g, b] = oklabToLinearSrgb(lab);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const oklchToOklab = (L, C, H) => [L, C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)];
const oklabToOklch = ([L, a, b]) => [L, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];

// ---------- tiny CSS color evaluator ----------
function splitTopLevel(text, separator) {
  const parts = [];
  let depth = 0;
  let current = "";
  for (const char of text) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (depth === 0 && (separator === " " ? /\s/.test(char) : char === separator)) {
      if (current.trim()) parts.push(current.trim());
      current = "";
    } else current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function resolveVars(value, vars, seen = new Set()) {
  return value.replace(/var\((--[\w-]+)(?:,\s*([^)]+))?\)/g, (_, name, fallback) => {
    if (seen.has(name)) throw new Error(`circular var ${name}`);
    const raw = vars.get(name) ?? fallback;
    if (raw === undefined) throw new Error(`undefined var ${name}`);
    return resolveVars(raw, vars, new Set([...seen, name]));
  });
}

const number = (token) => (token.endsWith("%") ? parseFloat(token) / 100 : parseFloat(token));

// Returns { lab: [L, a, b], alpha }
function evaluateColor(expression) {
  const value = expression.trim();
  const fn = /^([a-z-]+)\((.*)\)$/s.exec(value);
  if (!fn) throw new Error(`unsupported color "${value}"`);
  const [, name, body] = fn;

  if (name === "oklch") {
    const [channels, alphaPart] = body.split("/");
    const [L, C, H] = splitTopLevel(channels, " ").map(number);
    return { lab: oklchToOklab(L, C, H), alpha: alphaPart ? number(alphaPart.trim()) : 1 };
  }

  if (name === "color-mix") {
    const [space, first, second] = splitTopLevel(body, ",");
    const parse = (part) => {
      const tokens = splitTopLevel(part, " ");
      const pct = tokens.find((t) => /^[\d.]+%$/.test(t));
      return { color: tokens.filter((t) => t !== pct).join(" "), pct: pct ? parseFloat(pct) / 100 : undefined };
    };
    const a = parse(first);
    const b = parse(second);
    const wa = a.pct ?? (b.pct !== undefined ? 1 - b.pct : 0.5);
    const wb = b.pct ?? 1 - wa;
    const total = wa + wb;
    const ca = a.color === "transparent" ? { lab: [0, 0, 0], alpha: 0 } : evaluateColor(a.color);
    const cb = b.color === "transparent" ? { lab: [0, 0, 0], alpha: 0 } : evaluateColor(b.color);
    const pa = (wa / total) * ca.alpha;
    const pb = (wb / total) * cb.alpha;
    const alpha = pa + pb;
    if (alpha === 0) return { lab: [0, 0, 0], alpha: 0 };
    if (space.includes("oklch")) {
      const [La, Ca, Ha] = oklabToOklch(ca.lab);
      const [Lb, Cb, Hb] = oklabToOklch(cb.lab);
      let delta = Hb - Ha;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      const t = pb / alpha;
      return { lab: oklchToOklab(La + (Lb - La) * t, Ca + (Cb - Ca) * t, Ha + delta * t), alpha };
    }
    return { lab: ca.lab.map((v, i) => (v * pa + cb.lab[i] * pb) / alpha), alpha };
  }

  throw new Error(`unsupported color function "${name}"`);
}

function parseBlock(css, selector) {
  const match = new RegExp(`${selector.replace(".", "\\.")}\\s*\\{([^}]*)\\}`).exec(css);
  if (!match) throw new Error(`${THEME_FILE}: missing ${selector} block`);
  const vars = new Map();
  for (const [, name, value] of match[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars.set(name, value.trim());
  return vars;
}

async function checkContrast() {
  const css = (await fs.readFile(path.join(ROOT, THEME_FILE), "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");
  const light = parseBlock(css, ":root");
  const dark = new Map([...light, ...parseBlock(css, ".dark")]);

  for (const [theme, vars] of [["light", light], ["dark", dark]]) {
    const color = (token) => evaluateColor(resolveVars(`var(--${token})`, vars));
    for (const [fgToken, bgToken, minimum] of CONTRAST_PAIRS) {
      try {
        const bg = color(bgToken);
        const fg = color(fgToken);
        const fgLab = fg.lab.map((v, i) => v * fg.alpha + bg.lab[i] * (1 - fg.alpha));
        const ratio = contrast(fgLab, bg.lab);
        if (ratio < minimum) {
          failures.push(`${THEME_FILE} [${theme}]: --${fgToken} on --${bgToken} is ${ratio.toFixed(2)}:1 (needs ${minimum}:1).`);
        }
      } catch (error) {
        failures.push(`${THEME_FILE} [${theme}]: cannot evaluate --${fgToken} on --${bgToken}: ${error.message}`);
      }
    }
  }
}

await checkInvalidHslTokens();
await checkContrast();

if (failures.length) {
  console.error(`[check:theme] ${failures.length} problem(s):\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log(`[check:theme] No invalid hsl(var()) colors; ${CONTRAST_PAIRS.length} contrast pairs pass in light and dark.`);
