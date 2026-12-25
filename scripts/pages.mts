import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Client, getBoards, getFins, getShapers, type Board } from '../packages/data/dist/index.js';

const PAGE = 1000;
const [site, url, key] = process.argv.slice(2);
const client = new Client(url, key);
const fonts = globSync('assets/**/*.ttf', { cwd: site });
const shell = readFileSync(path.join(site, 'index.html'), 'utf8')
  .replace('</head>', `${fonts.map((font) => `  <link rel="preload" as="font" type="font/ttf" crossorigin href="/${font}">\n`).join('')}  <link rel="preconnect" crossorigin href="${url}">\n</head>`);

const escape = (text: string) => text.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`);

function write(route: string, title: string, description: string) {
  const file = path.join(site, `${route}.html`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, shell
    .replace(/<title>[^<]*/, `<title>${escape(title)} | Glidr`)
    .replace(/(og:title" content=")[^"]*/, `$1${escape(title)}`)
    .replace(/((?:name="|og:)description" content=")[^"]*/g, `$1${escape(description)}`));
}

function describe({ name, shaper, rating, opinionCount }: Board): string {
  if (opinionCount === 0) return `Ridden the ${name} by ${shaper}? Be the first to say what it actually rides like.`;
  const from = opinionCount === 1 ? 'one surfer' : `${opinionCount} surfers`;
  return `${rating.toFixed(1)} out of 5 from ${from}. What the ${name} by ${shaper} actually rides like.`;
}

async function all<Item>(load: (page: { offset: number; limit: number }) => Promise<Item[]>): Promise<Item[]> {
  const items: Item[] = [];
  for (let offset = 0; offset === items.length; offset += PAGE) items.push(...await load({ offset, limit: PAGE }));
  return items;
}

const boards = await all((page) => getBoards(client, page));
const shapers = await getShapers(client);
const fins = await all((page) => getFins(client, page));

for (const board of boards) write(`board/${board.id}`, `${board.name} by ${board.shaper}`, describe(board));
for (const { id, name, boardCount } of shapers) write(`shaper/${id}`, name, `${boardCount} boards by ${name}, and what surfers say they actually ride like.`);
write('shapers', 'Shapers', `${shapers.length} shapers and what their boards actually ride like.`);
for (const { id, maker, name } of fins) write(`fin/${id}`, `${maker} ${name}`, `What surfers make of the ${name} by ${maker}, and the boards they ride it in.`);
write('fins', 'Fins', 'Fins rated by the surfers riding them, and the boards they go best in.');
for (const page of ['index.html', '404.html']) writeFileSync(path.join(site, page), shell);
console.log(`${boards.length} boards, ${shapers.length} shapers, ${fins.length} fins`);
