import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Client, getBoards, getFins, getShapers } from '../packages/data/dist/index.js';
import { publishInformation } from './information.mts';
import {
  aboutBoard, aboutFin, boardFacts, boardStart, boardTitle, dataFacts, escape, finFacts, finsStart, finStart, guide, homeFacts, homeStart, shaperFacts, shapersStart, shaperStart, SITE, styleOf,
} from './start.mts';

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

interface Words { title?: string; description?: string; pictures?: (string | undefined)[]; head?: string; body?: string }

const style = styleOf(fonts);
const onlyHere = `<script>
    if (Object.keys(localStorage).some((name) => name.startsWith('sb-')) || document.querySelector('link[rel=canonical]').getAttribute('href') !== '${SITE}' + location.pathname) document.getElementById('start').remove();
  </script>`;

function start(route: string | null, { title, description, pictures = [], head = '', body }: Words = {}): string {
  const preloads = pictures.flatMap((picture) => (picture ? `  <link rel="preload" as="image" href="${picture}">\n` : [])).join('');
  const address = route === null ? '  <meta name="robots" content="noindex">\n' : `  <link rel="canonical" href="${SITE}/${route}">\n  <meta property="og:url" content="${SITE}/${route}">\n`;
  let html = shell.replace('</head>', () => `${preloads}${address}${headStart}${head}${body ? style : ''}</head>`);
  if (body) html = html.replace('<div id="root">', () => `<div id="start">${body}</div>\n  ${onlyHere}\n  <div id="root">`);
  if (title) html = html.replace(/<title>[^<]*/, () => `<title>${escape(title)} | Glidr`).replace(/(og:title" content=")[^"]*/, (_, before) => `${before}${escape(title)}`);
  return description ? html.replace(/((?:name="|og:)description" content=")[^"]*/g, (_, before) => `${before}${escape(description)}`) : html;
}

const routes: string[] = [];
function write(route: string, words: Words) {
  const file = path.join(site, `${route || 'index'}.html`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, start(route, words));
  routes.push(route);
}

async function all<Item>(load: (page: { offset: number; limit: number }) => Promise<Item[]>): Promise<Item[]> {
  const items: Item[] = [];
  for (let offset = 0; offset === items.length; offset += PAGE) items.push(...await load({ offset, limit: PAGE }));
  return items;
}

const boards = await all((page) => getBoards(client, page));
const shapers = await getShapers(client);
const fins = await all((page) => getFins(client, page));

const shaperOf = new Map(shapers.map((shaper) => [shaper.id, shaper]));
const boardsOf = Map.groupBy(boards, ({ shaperId }) => shaperId);

write('', { head: homeFacts(), body: homeStart(boards, shapers) });
for (const board of boards) {
  const photo = board.photo?.by ? undefined : board.photo;
  const shaper = shaperOf.get(board.shaperId);
  write(`board/${board.id}`, {
    title: boardTitle(board), description: aboutBoard(board, shaper), pictures: [photo?.url],
    head: publish('glidrBoard', { ...board, photo }) + boardFacts(board, shaper), body: boardStart(board, shaper),
  });
}
for (const shaper of shapers) {
  const theirs = boardsOf.get(shaper.id) ?? [];
  write(`shaper/${shaper.id}`, {
    title: `${shaper.name} surfboards`, description: `All ${theirs.length} ${shaper.name} boards${shaper.location ? ` from ${shaper.location}` : ''}: sizes, volume and what surfers say they actually ride like.`,
    head: shaperFacts(shaper), body: shaperStart(shaper, theirs),
  });
}
write('shapers', { title: 'Surfboard shapers', description: `${shapers.length} shapers and what their boards actually ride like.`, body: shapersStart(shapers) });
for (const fin of fins) {
  write(`fin/${fin.id}`, { title: `${fin.maker} ${fin.name} fins`, description: aboutFin(fin), pictures: [fin.photo], head: finFacts(fin), body: finStart(fin) });
}
write('fins', { title: 'Surfboard fins', description: `${fins.length} fin sets rated by the surfers riding them, and the boards they go best in.`, pictures: fins.slice(0, HINT).map(({ photo }) => photo),
  head: '  <link rel="preload" as="fetch" crossorigin href="/shelf.json">\n', body: finsStart(fins) });

publishInformation(site, fonts, boards, fins);
for (const route of ['privacy', 'terms', 'community', 'data']) {
  const file = path.join(site, `${route}.html`);
  const head = `<link rel="canonical" href="${SITE}/${route}">${route === 'data' ? dataFacts(boards.length, fins.length) : ''}</head>`;
  writeFileSync(file, readFileSync(file, 'utf8').replace('</head>', () => head));
  routes.push(route);
}
writeFileSync(path.join(site, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes.map((route) => `<url><loc>${SITE}/${route}</loc></url>`).join('\n')}
</urlset>
`);
writeFileSync(path.join(site, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync(path.join(site, 'llms.txt'), guide(boards, shapers, fins));
const [lists] = await client.select('shelf_lists', { select: 'version,boards,fins' });
writeFileSync(path.join(site, 'shelf.json'), JSON.stringify({ ...lists, scores: { boards: {}, fins: {} } }));
writeFileSync(path.join(site, '404.html'), start(null));
console.log(`${boards.length} boards, ${shapers.length} shapers, ${fins.length} fins`);
