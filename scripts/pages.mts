import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Client, getBoards, getFins, getShapers, type Board } from '../packages/data/dist/index.js';
import { publishInformation } from './information.mts';

const PAGE = 1000;
const [site, url, key] = process.argv.slice(2);
const client = new Client(url, key);
const fonts = globSync('assets/**/*.ttf', { cwd: site });
const HINT = 6;
const shell = readFileSync(path.join(site, 'index.html'), 'utf8')
  .replace('</head>', `${fonts.map((font) => `  <link rel="preload" as="font" type="font/ttf" crossorigin href="/${font}">\n`).join('')}  <link rel="preconnect" crossorigin href="${url}">\n</head>`);

const address = (request: string) => client.openAddress(`/rest/v1/rpc/${request}`);
const headStart = `  <script>
    window.glidrSeed = String(Math.random()).slice(2);
    window.glidrEarly = {};
    if (!Object.keys(localStorage).some((name) => name.startsWith('sb-'))) {
      const [, page, id] = location.pathname.split('/');
      const early = page === '' ? '${address('home_page?p_seed=SEED')}'.replace('SEED', window.glidrSeed)
        : page === 'board' ? '${address('board_page?p_board_id=ID')}'.replace('ID', id)
        : page === 'fin' ? '${address('fin_page?p_fin_id=ID')}'.replace('ID', id) : '';
      if (early) window.glidrEarly[early] = fetch(early);
      if (page === '') window.glidrEarly[early].then((home) => home.clone().json()).then(({ highlight }) => {
        if (highlight) new Image().src = '${client.fileUrl('')}' + highlight.board.image_path + '?v=' + highlight.board.image_id;
      }).catch(() => undefined);
    }
    if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
  </script>
`;

const publish = (name: string, value: unknown): string => `  <script>window.${name} = ${JSON.stringify(value).replaceAll('<', '\\u003c')};</script>\n`;

const start = (pictures: (string | undefined)[] = [], published = ''): string => shell.replace('</head>', () =>
  `${pictures.flatMap((picture) => (picture ? `  <link rel="preload" as="image" href="${picture}">\n` : [])).join('')}${headStart}${published}</head>`);

const escape = (text: string) => text.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`);

function write(route: string, title: string, description: string, pictures?: (string | undefined)[], published?: string) {
  const file = path.join(site, `${route}.html`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, start(pictures, published)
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

for (const board of boards) {
  const photo = board.photo?.by ? undefined : board.photo;
  write(`board/${board.id}`, `${board.name} by ${board.shaper}`, describe(board), [photo?.url], publish('glidrBoard', { ...board, photo }));
}
for (const { id, name, boardCount } of shapers) write(`shaper/${id}`, name, `${boardCount} boards by ${name}, and what surfers say they actually ride like.`);
write('shapers', 'Shapers', `${shapers.length} shapers and what their boards actually ride like.`);
for (const { id, maker, name, photo } of fins) write(`fin/${id}`, `${maker} ${name}`, `What surfers make of the ${name} by ${maker}, and the boards they ride it in.`, [photo]);
write('fins', 'Fins', 'Fins rated by the surfers riding them, and the boards they go best in.', fins.slice(0, HINT).map(({ photo }) => photo));
publishInformation(site, fonts, boards, fins);
const [lists] = await client.select('shelf_lists', { select: 'version,boards,fins' });
writeFileSync(path.join(site, 'shelf.json'), JSON.stringify({ ...lists, scores: { boards: {}, fins: {} } }));
writeFileSync(path.join(site, 'index.html'), start());
writeFileSync(path.join(site, '404.html'), start());
console.log(`${boards.length} boards, ${shapers.length} shapers, ${fins.length} fins`);
