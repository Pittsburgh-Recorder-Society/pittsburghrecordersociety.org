/**
 * Verifies WCAG 2.2 contrast for every text/background pairing the design
 * uses, reading the colors straight from src/styles/global.css so the
 * numbers in its header comment can't drift from the tokens.
 *
 * Run: node scripts/check-contrast.ts   (exits 1 if any pair fails)
 */
import { readFileSync } from 'node:fs';

type Hex = `#${string}`;
type TokenName = string;

interface Pairing {
  readonly text: TokenName;
  readonly background: TokenName;
  /** 4.5 for body text, 3 for large display text and UI outlines. */
  readonly minimum: 4.5 | 3;
}

const PAIRINGS: readonly Pairing[] = [
  { text: 'ink', background: 'paper', minimum: 4.5 },
  { text: 'ink', background: 'vellum', minimum: 4.5 },
  { text: 'ink-soft', background: 'paper', minimum: 4.5 },
  { text: 'ink-soft', background: 'vellum', minimum: 4.5 },
  { text: 'ink-muted', background: 'paper', minimum: 4.5 },
  { text: 'ink-muted', background: 'vellum', minimum: 4.5 },
  { text: 'rubric', background: 'paper', minimum: 4.5 },
  { text: 'rubric', background: 'vellum', minimum: 4.5 },
  { text: 'rubric', background: 'rubric-soft', minimum: 4.5 },
  { text: 'gold-deep', background: 'paper', minimum: 4.5 },
  { text: 'gold', background: 'night', minimum: 4.5 },
  { text: 'gold-light', background: 'night', minimum: 4.5 },
  { text: 'paper', background: 'night', minimum: 4.5 },
  { text: 'night', background: 'gold', minimum: 4.5 },
  { text: 'paper', background: 'ink', minimum: 4.5 },
  { text: 'paper', background: 'rubric', minimum: 4.5 },
];

function readTokens(css: string): ReadonlyMap<TokenName, Hex> {
  const tokens = new Map<TokenName, Hex>();
  for (const match of css.matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    const [, name, hex] = match;
    if (name !== undefined && hex !== undefined) tokens.set(name, hex as Hex);
  }
  return tokens;
}

function luminance(hex: Hex): number {
  const channels = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function ratio(a: Hex, b: Hex): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

const tokens = readTokens(readFileSync(new URL('../src/styles/global.css', import.meta.url), 'utf8'));
let failures = 0;
for (const { text, background, minimum } of PAIRINGS) {
  const fg = tokens.get(text);
  const bg = tokens.get(background);
  if (fg === undefined || bg === undefined) {
    console.error(`missing token: ${fg === undefined ? text : background}`);
    failures += 1;
    continue;
  }
  const r = ratio(fg, bg);
  const pass = r >= minimum;
  if (!pass) failures += 1;
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${text} on ${background}: ${r.toFixed(2)}:1 (needs ${minimum})`);
}
process.exit(failures === 0 ? 0 : 1);
