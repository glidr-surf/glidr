import { globSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { colors, display, icon, radius, space, stroke, text } from '../apps/mobile/src/theme.ts';
import { ICONS, LOGO } from '../apps/mobile/src/ui/icons.ts';

const ROOT = path.join(import.meta.dirname, '..');
const APP = path.join(ROOT, 'apps/iphone/ios/Glidr');
const ASSETS = path.join(APP, 'Assets.xcassets/Icons');
const LARGEST_GAP = space.at(-1)!;

const info = { author: 'xcode', version: 1 };
const json = (value: object) => `${JSON.stringify(value)}\n`;
const files = new Map<string, string>([[path.join(ASSETS, 'Contents.json'), json({ info })]]);

function addAsset(name: string, svg: string): void {
  const folder = path.join(ASSETS, `${name}.imageset`);
  files.set(path.join(folder, `${name}.svg`), `${svg}\n`);
  files.set(path.join(folder, 'Contents.json'), json({
    images: [{ filename: `${name}.svg`, idiom: 'universal' }], info,
    properties: { 'preserves-vector-representation': true, 'template-rendering-intent': 'template' },
  }));
}

for (const [name, outline] of Object.entries(ICONS)) {
  addAsset(name, `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 256 256"><path d="${outline}"/></svg>`);
}
addAsset('logo', `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="55" viewBox="0 0 128 55"><path transform="translate(-2.51 -46.04)" d="${LOGO}"/></svg>`);

const surf = (name: string) => (['red', 'yellow', 'blue'].includes(name) ? `surf${name[0]!.toUpperCase()}${name.slice(1)}` : name);
const swiftColors = Object.entries(colors)
  .filter(([, hex]) => hex.startsWith('#')).filter(([name]) => name !== 'white')
  .map(([name, hex]) => `  static let ${surf(name)} = Color(hex: 0x${hex.slice(1)})`);
const sizes = (type: string, values: Record<string, number>) => `enum ${type}: CGFloat { case ${Object.entries(values).map(([name, value]) => `${name} = ${value}`).join(', ')} }`;
files.set(path.join(APP, 'Design/Tokens.swift'), `import SwiftUI

extension Color {
${swiftColors.join('\n')}
}

${sizes('TextSize', text)}
${sizes('DisplaySize', display)}
${sizes('IconSize', icon)}

extension CGFloat {
  static let wellRadius: CGFloat = ${radius.well}
  static let cardRadius: CGFloat = ${radius.card}
  static let posterRadius: CGFloat = ${radius.poster}
  static let ruleLine: CGFloat = ${stroke.rule}
  static let inkLine: CGFloat = ${stroke.ink}
  static let onLine: CGFloat = ${stroke.on}
}
`);

const isGap = (value: string) => Number(value) === 0 || Number(value) > LARGEST_GAP || (space as readonly number[]).includes(Number(value));
const RULES = [
  { glob: 'apps/mobile/{app,src}/**/*.tsx', pattern: /\b(?:padding|margin|gap|rowGap|columnGap)(?:Top|Bottom|Left|Right|Horizontal|Vertical)?: -?([\d.]+)/g, allows: isGap, say: 'spacing outside the scale' },
  { glob: 'apps/iphone/ios/Glidr/**/*.swift', pattern: /(?:\.padding\([^()]*?|[sS]pacing: )-?(\d[\d.]*)/g, allows: isGap, say: 'spacing outside the scale' },
  { glob: 'apps/mobile/{app,src}/**/*.tsx', pattern: /fontSize: \d+|borderRadius: \d+|border\w*Width: [1-9][\d.]*|['"]#[\dA-Fa-f]{3,8}['"]/g, say: 'use a value from theme.ts' },
  { glob: 'apps/iphone/ios/Glidr/**/!(Theme|Tokens).swift', pattern: /\.system\(size|\.custom\(|cornerRadius: \d|lineWidth: \d|hex: 0x/g, say: 'use a value from Theme.swift or Tokens.swift' },
  { glob: 'apps/iphone/ios/Glidr/**/*.swift', pattern: /systemName|systemImage/g, say: 'draw it with Icon, from icons.ts' },
];

const strays = RULES.flatMap(({ glob, pattern, allows, say }) => globSync(glob, { cwd: ROOT }).flatMap((file) =>
  readFileSync(path.join(ROOT, file), 'utf8').split('\n').flatMap((line, index) =>
    [...line.matchAll(pattern)].filter(([, value]) => !allows?.(value!)).map(([found]) => `${file}:${index + 1}: ${found.trim()} (${say})`))));

const read = (file: string) => { try { return readFileSync(file, 'utf8'); } catch { return null; } };
const extra = readdirSync(ASSETS, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name)).filter((file) => !files.has(file));
const stale = [...files].filter(([file, content]) => read(file) !== content).map(([file]) => file);
const drifted = [...stale, ...extra].map((file) => path.relative(ROOT, file));

if (process.argv.includes('--check')) {
  if (drifted.length > 0) console.error(`The iPhone app has drifted from theme.ts and icons.ts. Run pnpm design:\n${drifted.join('\n')}`);
  if (strays.length > 0) console.error(`Outside the design system:\n${strays.join('\n')}`);
  process.exit(drifted.length + strays.length > 0 ? 1 : 0);
}
for (const file of extra) rmSync(path.dirname(file), { recursive: true, force: true });
for (const file of stale) { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, files.get(file)!); }
console.log(`${stale.length} files updated, ${extra.length} removed`);
