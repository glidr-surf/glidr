import type { Board, BoardType, Fin, Shaper } from '../packages/data/dist/index.js';
import { drawnLength, feet, fraction, range } from '../apps/mobile/src/lib/dims.ts';
import { BOARD_TYPES, boardTitle, FINS, plural, sentence } from '../apps/mobile/src/lib/words.ts';
import { BAR, CHIP, display, fonts as names, light, PAD, PAGE, radius, TALL, text, TOUCH } from '../apps/mobile/src/theme.ts';
import { ICONS, LOGO } from '../apps/mobile/src/ui/icons.ts';

export const SITE = 'https://glidr.surf';
const colors = Object.fromEntries(Object.keys(light).map((name) => [name, `var(--${name})`])) as Record<keyof typeof light, string>;
const posters = { red: colors.posterRed, yellow: colors.yellow, blue: colors.posterBlue };
const KIND: Record<BoardType, string> = { FISH: 'fish', SHORT: 'shortboard', MID: 'mid-length', LOG: 'longboard', ALT: 'alternative board', GUN: 'gun' };
const TILES_WITH_EAGER_PHOTOS = 6;
const LETTER_WIDTH = 0.42;
const POLICIES = { terms: 'Terms', privacy: 'Privacy', community: 'Community rules and help', data: 'Open data' };

export const escape = (words: string): string => words.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`);
const and = (parts: string[]): string => parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
const inCredit = ({ photo }: Board): string | undefined => (photo?.by ? undefined : photo?.url);
const icon = (path: string, size: number, color: string): string => `<svg width="${size}" height="${size}" viewBox="0 0 256 256" style="fill:${color}" aria-hidden="true"><path d="${path}"/></svg>`;
const longestWord = (words: string): number => Math.max(...words.split(/\s+/).map(({ length }) => length));

export const styleOf = (files: string[]): string => {
  const faces = [names.regular, names.strong, names.bold, names.display].map((name) => {
    const file = files.find((font) => font.includes(name));
    return file ? `@font-face{font-family:${name};src:url('/${file}');font-display:fallback}` : '';
  }).join('');
  return `<style>${faces}
#start{position:fixed;inset:0;z-index:1;overflow:auto;background:${colors.paper};color:${colors.ink};font:${text.body}px/24px ${names.regular},sans-serif}
#start *{box-sizing:border-box}#start a{color:inherit;text-decoration:none}#start p,#start h1,#start h2,#start ul{margin:0;padding:0;list-style:none}
#start b,#start .strong{font-family:${names.strong},sans-serif;font-weight:400}#start small{font-size:${text.small}px;line-height:20px;color:${colors.mid};display:block}
#start h1{font:400 ${display.s}px/.94 ${names.display},sans-serif;letter-spacing:.005em}#start h2{font:400 ${text.title}px/27px ${names.bold},sans-serif;letter-spacing:-.4px;margin:32px 0 12px}
#start .page{max-width:${PAGE}px;margin:auto;padding:0 ${PAD}px ${BAR + 32}px}
#start nav{display:flex;align-items:center;gap:16px;min-height:64px}#start nav svg{display:block}#start .places{display:flex;margin-left:auto}
#start .places a{padding:0 16px;line-height:${TOUCH}px;border-radius:${radius.round}px;font:400 ${text.small}px/${TOUCH}px ${names.strong},sans-serif;color:${colors.mid}}#start .places .on{background:${colors.brandSoft};color:${colors.brand}}
#start .laptop{display:none}#start .round{display:grid;place-items:center;flex:none;width:${TOUCH}px;height:${TOUCH}px;border-radius:${radius.round}px}#start .page>.phone{margin:10px 0}#start .over{position:absolute;z-index:2;top:12px;left:${PAD}px;margin:0!important}#start .hero{padding:8px 0 12px}#start .hero p{color:${colors.mid};margin-top:4px}
#start .search{display:flex;align-items:center;gap:12px;flex:1;height:${TALL}px;padding:0 16px;border-radius:${radius.round}px;background:${colors.well};color:${colors.mid}}
#start .tools{display:flex;gap:8px;margin-top:20px}#start .tools i{display:grid;place-items:center;width:${TALL}px;height:${TALL}px;border-radius:${radius.round}px;background:${colors.well}}#start .chips{display:flex;gap:8px;overflow:hidden;padding:4px 0}#start .chips span{flex:none;padding:0 16px;border-radius:${radius.round}px;background:${colors.well};font:400 ${text.small}px/${CHIP}px ${names.strong},sans-serif}#start .chips span:first-child{background:${colors.brand};color:${colors.paper}}
#start .waiting{height:392px;margin:16px 0;border-radius:${radius.poster}px;background:${colors.well}}
#start .rows li{border-bottom:1px solid ${colors.line}}#start .rows a{display:flex;flex-direction:column;justify-content:center;min-height:72px}#start .rows .fin{flex-direction:row;align-items:center;justify-content:flex-start;gap:16px;min-height:88px}
#start .fin i{display:grid;place-items:center;width:64px;height:64px;border-radius:${radius.well}px;background:${colors.well}}#start .fin img{width:48px;height:48px;object-fit:contain}
#start .tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px 8px;margin-top:24px}#start .tiles i{display:flex;align-items:flex-end;justify-content:center;aspect-ratio:1/1.7;padding:12px;border-radius:${radius.card}px;background:${colors.well}}
#start .tiles img{max-width:100%;height:86%;object-fit:contain}#start .tiles a{min-width:0}#start .tiles i{min-height:0;overflow:hidden}#start .tiles b{display:block;margin:12px 4px 2px;font-size:${text.small}px;line-height:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#start .tiles small{margin:0 4px}
#start .poster{display:flex;min-height:480px;padding:72px ${PAD}px 32px;border-radius:0 0 ${radius.poster}px ${radius.poster}px}#start .words{flex:1;display:flex;flex-direction:column;justify-content:flex-end;z-index:1}
#start .words h1{font-size:min(${display.l}px,calc((100vw - 184px)/var(--letters)))}#start .words p{font-size:${text.small}px;line-height:20px;margin-top:8px}#start .maker{padding:8px 0}#start .credit{font:400 ${text.tiny}px/${TOUCH}px ${names.strong},sans-serif}
#start .stage{--tall:var(--short);display:flex;align-items:center;gap:12px}#start .stage img{height:var(--tall);max-width:46vw;object-fit:contain;filter:drop-shadow(0 12px 16px rgba(14,31,29,.28))}#start .ruler{display:flex;align-items:center;height:var(--tall);padding-left:12px;border-left:1.5px solid;font:400 ${text.tiny}px/16px ${names.strong},sans-serif}
#start .facts{padding:${PAD}px}#start .card{display:flex;align-items:center;gap:8px;padding:20px;border-radius:${radius.card}px;background:${colors.well}}#start .card b{margin-left:auto}#start .card .score{font:400 ${display.l}px/60px ${names.display},sans-serif}
#start table{width:100%;border-collapse:collapse;text-align:left}#start th,#start td{height:48px;border-bottom:1px solid ${colors.line};font-weight:400}#start thead th{height:32px;font-size:${text.tiny}px;color:${colors.mid}}#start tbody th{font-family:${names.strong},sans-serif}
#start .foot{padding:32px 0;color:${colors.mid};font-size:${text.small}px;line-height:20px}#start .foot div{display:flex;flex-wrap:wrap;gap:0 16px;color:${colors.ink};font-family:${names.strong},sans-serif;line-height:${TOUCH}px}
@media(min-width:761px){#start .laptop{display:flex}#start .phone{display:none}#start nav{min-height:80px}#start .places{margin:0}#start h1{font-size:${display.l}px}#start .hero{display:flex;align-items:flex-end;gap:48px;padding:32px 0 24px}#start .hero>:first-child{flex:1}#start .tools{width:440px;margin:0}
#start .rows{columns:3;column-gap:32px}#start .rows li{break-inside:avoid}#start .tiles{grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:24px 12px}#start .tiles i{aspect-ratio:1/1.4}
#start .board{display:grid;grid-template-columns:1.284fr 1fr;gap:32px;max-width:${PAGE}px;margin:auto;padding:0 ${PAD}px}#start .poster{height:calc(100vh - 100px);padding:88px 32px 32px;border-radius:${radius.poster}px;position:sticky;top:0}
#start .words h1{font-size:min(${display.xl}px,calc((min(100vw,${PAGE}px)/2 - 260px)/var(--letters)))}#start .stage{--tall:var(--taller)}#start .facts{padding:0 0 64px}}
</style>`;
};

const round = (glyph: string, label: string, fill: string, kind: string): string => `<a href="/" aria-label="${label}" class="round ${kind}" style="background:${fill}">${icon(glyph, 22, colors.ink)}</a>`;

function bar(here = '', onPhones = true): string {
  const places = [['/', 'Boards'], ['/fins', 'Fins'], ['/shapers', 'Shapers']];
  return `${here ? '' : round(ICONS.back, 'Back', onPhones ? colors.well : colors.paper, onPhones ? 'phone' : 'phone over')}<nav${here ? '' : ' class="laptop"'}><a href="/" aria-label="Glidr home"><svg width="70" height="30" viewBox="0 0 128 55"><path transform="translate(-2.51 -46.04)" style="fill:${colors.ink}" d="${LOGO}"/></svg></a><div class="places">${places.map(([href, label]) => `<a href="${href}"${href === here ? ' class="on"' : ''}>${label}</a>`).join('')}</div></nav>`;
}

const foot = `<div class="foot">Community-owned. <a class="strong" href="https://github.com/glidr-surf/glidr">Open source</a>. Nobody pays to be on here.<div>${Object.entries(POLICIES).map(([route, label]) => `<a href="/${route}">${label}</a>`).join('')}</div></div>`;
const hero = (title: string, words: string, prompt: string, hasFilter = false): string => `<div class="hero"><div><h1>${title}</h1><p>${escape(words)}</p></div><div class="tools"><div class="search">${icon(ICONS.search, 18, colors.mid)}${prompt}</div>${hasFilter ? `<i>${icon(ICONS.filter, 22, colors.ink)}</i>` : ''}</div></div>`;
const chips = (kinds: string[]): string => `<div class="chips">${['ALL', ...kinds].map((kind) => `<span>${sentence(kind)}</span>`).join('')}</div>`;
const page = (here: string, body: string): string => `<div class="page">${bar(here)}${body}${foot}</div>`;
const score = (rating: number, count: number): string => count === 0 ? 'No ratings yet' : `${rating.toFixed(1)} out of 5 (${plural(count, 'opinion')})`;
const verdict = (rating: number, count: number): string => `<div class="card">${count === 0 ? '<span class="strong">No ratings yet</span>' : `<span class="score">${rating.toFixed(1)}</span>${icon(ICONS.starFull, 22, colors.ink)}<b>${plural(count, 'opinion')}</b>`}</div>`;

function credit(maker: string, source: string | undefined, isPictured: boolean, color: string = colors.mid): string {
  if (!source || !URL.canParse(source) || !/^https?:$/.test(new URL(source).protocol)) return isPictured ? `<span class="credit" style="color:${color}">Catalogue photo · Source unavailable</span>` : '';
  return `<a class="credit" style="color:${color}" href="${escape(source.replace(/^http:/, 'https:'))}" rel="noopener noreferrer" target="_blank">${isPictured ? 'Catalogue photo' : 'Product page'} · ${escape(maker)}</a>`;
}

export function aboutBoard(board: Board, shaper?: Shaper): string {
  const sizes = board.stockSizes?.length ?? 0;
  const litres = range(board, 3, String);
  const spans = [range(board, 0, feet), litres && `${litres} litres`].filter(Boolean);
  return [
    `The ${board.name} is a ${KIND[board.type]} by ${board.shaper}${shaper?.location ? ` from ${shaper.location}` : ''}.`,
    board.constructions?.length && `Construction: ${and(board.constructions)}.`,
    sizes > 0 && `It comes in ${plural(sizes, 'stock size')}: ${spans.join(', ')}.`,
    board.opinionCount > 0 ? `Surfers give it ${score(board.rating, board.opinionCount)}.` : 'No ratings yet.',
  ].filter(Boolean).join(' ');
}

export function boardStart(board: Board, shaper?: Shaper): string {
  const url = inCredit(board);
  const ink = url ? board.photo!.ink : 'red';
  const onPoster = ink === 'yellow' ? colors.deep : colors.white;
  const length = drawnLength(board);
  const litres = range(board, 3, String);
  const sizes = board.stockSizes ?? [];
  const specs = [sentence(board.type), range(board, 0, feet) || (board.length && feet(board.length)), litres && `${litres} L`].flatMap((part) => (part ? part.replaceAll(' ', '&nbsp;') : [])).join(' · ');
  return `<div class="page" style="padding-bottom:0">${bar('', false)}</div><main class="board"><div class="poster" style="background:${posters[ink]};color:${onPoster}"><div class="words">
<a class="maker strong" href="/shaper/${board.shaperId}">${escape(board.shaper)}</a><h1 style="--letters:${longestWord(board.name) * LETTER_WIDTH}">${escape(board.name)}</h1><p>${specs}</p>${credit(board.shaper, board.sourceUrl, !!url, onPoster)}</div>
<div class="stage" style="--short:${Math.min(400, 300 + (length - 66) * 2.5)}px;--taller:min(62vh,${520 + (length - 66) * 4}px)">${url ? `<img src="${url}" alt="${escape(`${board.name} surfboard by ${board.shaper}`)}" fetchpriority="high">` : ''}${board.length ? `<div class="ruler">${feet(board.length)}</div>` : ''}</div></div>
<div class="facts">${verdict(board.rating, board.opinionCount)}<h2>About it</h2><p>${escape(aboutBoard(board, shaper))}</p>${sizes.length ? `<h2>Stock sizes</h2><table><thead><tr><th>Length</th><th>Width × thickness</th><th>Volume</th></tr></thead><tbody>${sizes.map(([long, wide, thick, volume]) => `<tr><th>${feet(long)}</th><td>${fraction(wide)} × ${fraction(thick)}</td><td>${volume ? `${volume} L` : ''}</td></tr>`).join('')}</tbody></table>` : ''}
<h2>More from ${escape(board.shaper)}</h2><p><a class="strong" href="/shaper/${board.shaperId}">See all their boards</a></p>${foot}</div></main>`;
}

export function shaperStart(shaper: Shaper, boards: Board[]): string {
  const tile = (board: Board, place: number) => {
    const url = inCredit(board);
    return `<a href="/board/${board.id}"><i>${url ? `<img src="${url}" alt="${escape(`${board.name} by ${board.shaper}`)}"${place < TILES_WITH_EAGER_PHOTOS ? '' : ' loading="lazy"'}>` : ''}</i><b>${escape(board.name)}</b><small>${[sentence(board.type), range(board, 0, feet)].filter(Boolean).join(', ')}</small><small>${score(board.rating, board.opinionCount)}</small></a>`;
  };
  const sorted = [...boards].sort((a, b) => drawnLength(a) - drawnLength(b));
  return page('', `<div class="hero"><div><h1>${escape(shaper.name)}</h1><p>${escape([shaper.location, plural(boards.length, 'board')].filter(Boolean).join(' · '))}</p>${shaper.bio ? `<p>${escape(shaper.bio)}</p>` : ''}</div></div><main class="tiles">${sorted.map(tile).join('')}</main>`);
}

export const shapersStart = (shapers: Shaper[]): string => page('/shapers', `${hero('Shapers', `${shapers.length} of them. Missing one? Add their board and they're in.`, 'Shaper')}<main><ul class="rows">${[...shapers].sort((a, b) => a.name.localeCompare(b.name))
  .map(({ id, name, location, boardCount }) => `<li><a href="/shaper/${id}"><b>${escape(name)}</b><small>${escape([plural(boardCount, 'board'), location].filter(Boolean).join(' · '))}</small></a></li>`).join('')}</ul></main>`);

export const finsStart = (fins: Fin[]): string => page('/fins', `${hero('Fins', 'Same board, different fins, different board.', 'Fins or maker')}${chips(FINS.filter((setup) => setup !== 'FINLESS'))}<main><ul class="rows">${fins
  .map(({ id, name, maker, photo }, place) => `<li><a class="fin" href="/fin/${id}"><i>${photo ? `<img src="${photo}" alt=""${place < TILES_WITH_EAGER_PHOTOS ? '' : ' loading="lazy"'}>` : ''}</i><span><b>${escape(name)}</b><small>${escape(maker)}</small></span></a></li>`).join('')}</ul></main>`);

export function aboutFin({ name, maker, setups, systems, sizes, rating, opinionCount }: Fin): string {
  return [
    `The ${name} by ${maker}${setups.length ? ` is a ${and(setups.map((setup) => setup.toLowerCase()))} fin set` : ' is a surfboard fin'}${systems.length ? ` for ${and(systems)}` : ''}.`,
    sizes.length > 0 && `Sizes: ${sizes.join(', ')}.`,
    opinionCount > 0 ? `Surfers give it ${score(rating, opinionCount)}.` : 'No ratings yet.',
  ].filter(Boolean).join(' ');
}

export const finStart = (fin: Fin): string => page('', `<main><div class="hero">${fin.photo ? `<img src="${fin.photo}" alt="${escape(`${fin.maker} ${fin.name} surfboard fins`)}" height="240" fetchpriority="high" style="object-fit:contain;max-width:100%">` : ''}<div><b>${escape(fin.maker)}</b><h1>${escape(fin.name)}</h1><p>${escape(aboutFin(fin))}</p>${credit(fin.maker, fin.sourceUrl, !!fin.photo)}</div></div>${verdict(fin.rating, fin.opinionCount)}</main>`);

export function homeStart(boards: Board[], shapers: Shaper[]): string {
  const rated = boards.filter(({ opinionCount }) => opinionCount > 0);
  const biggest = [...shapers].sort((a, b) => b.boardCount - a.boardCount).slice(0, 24);
  const row = (href: string, name: string, words: string) => `<li><a href="${href}"><b>${escape(name)}</b><small>${escape(words)}</small></a></li>`;
  return page('/', `${hero("It's the board, silly.", 'What boards actually ride like, from the people riding them.', 'Board or shaper', true)}${chips(BOARD_TYPES)}<div class="waiting"></div><main>
<h2>Rated by surfers</h2><ul class="rows">${rated.slice(0, 24).map((board) => row(`/board/${board.id}`, board.name, `${board.shaper} · ${score(board.rating, board.opinionCount)}`)).join('')}</ul>
<h2>Shapers</h2><ul class="rows">${biggest.map(({ id, name, boardCount }) => row(`/shaper/${id}`, name, plural(boardCount, 'board'))).join('')}</ul><p><a class="strong" href="/shapers">All ${shapers.length} shapers</a></p></main>`);
}

const trail = (...steps: [string, string][]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: steps.map(([name, path], place) => ({ '@type': 'ListItem', position: place + 1, name, item: `${SITE}${path}` })),
});
const product = (path: string, name: string, brand: string, about: string, image: string | undefined, rating: number, count: number) => count > 0 && {
  '@type': 'Product', name, description: about, image, brand: { '@type': 'Brand', name: brand }, url: `${SITE}${path}`,
  aggregateRating: { '@type': 'AggregateRating', ratingValue: rating, ratingCount: count, bestRating: 5, worstRating: 1 },
};
export const facts = (...things: (object | false)[]): string =>
  `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': things.filter(Boolean) }).replaceAll('<', '\\u003c')}</script>\n`;

export const homeFacts = (): string => facts(
  { '@type': 'WebSite', '@id': `${SITE}/#site`, name: 'Glidr', url: `${SITE}/`, description: 'Community-owned surfboard opinions: what boards actually ride like, from the people riding them.', publisher: { '@id': `${SITE}/#glidr` } },
  { '@type': 'Organization', '@id': `${SITE}/#glidr`, name: 'Glidr', url: `${SITE}/`, logo: `${SITE}/apple-touch-icon.png`, sameAs: ['https://github.com/glidr-surf/glidr'] },
);
export const boardFacts = (board: Board, shaper?: Shaper): string => facts(
  trail(['Shapers', '/shapers'], [board.shaper, `/shaper/${board.shaperId}`], [board.name, `/board/${board.id}`]),
  product(`/board/${board.id}`, board.name, board.shaper, aboutBoard(board, shaper), inCredit(board), board.rating, board.opinionCount),
);
export const shaperFacts = ({ id, name }: Shaper): string => facts(trail(['Shapers', '/shapers'], [name, `/shaper/${id}`]));
export const finFacts = (fin: Fin): string => facts(
  trail(['Fins', '/fins'], [`${fin.maker} ${fin.name}`, `/fin/${fin.id}`]),
  product(`/fin/${fin.id}`, fin.name, fin.maker, aboutFin(fin), fin.photo, fin.rating, fin.opinionCount),
);
export const dataFacts = (boards: number, fins: number): string => facts({
  '@type': 'Dataset', name: 'Glidr surfboard and fin catalogue', url: `${SITE}/data`, license: 'https://creativecommons.org/publicdomain/zero/1.0/', isAccessibleForFree: true,
  description: `Open catalogue of ${boards.toLocaleString('en-GB')} surfboard models and ${fins.toLocaleString('en-GB')} fin sets, with shapers, board types and stock sizes in inches and litres.`,
  keywords: ['surfboards', 'surfboard dimensions', 'surfboard volume', 'surfboard fins', 'shapers'], creator: { '@type': 'Organization', name: 'Glidr', url: `${SITE}/` },
  distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${SITE}/catalogue.json` }],
});

export const guide = (boards: Board[], shapers: Shaper[], fins: Fin[]): string => `# Glidr

> Community-owned catalogue of surfboards and fins, with opinions from the surfers who ride them. Nobody pays to be listed. ${boards.length.toLocaleString('en-GB')} boards, ${shapers.length} shapers, ${fins.length} fin sets.

Each board page has its shaper, type (${and(BOARD_TYPES.map((type) => KIND[type]))}), stock sizes (length, width, thickness, volume) and rating out of five where surfers have rated it. Sizes come from the shapers. "No ratings yet" means nobody has rated it on Glidr.

## Start here

- [Boards](${SITE}/): search, filter and compare boards
- [Shapers](${SITE}/shapers): every shaper and their boards
- [Fins](${SITE}/fins): fin sets and what surfers make of them
- [Open data](${SITE}/data): what the free download contains
- [Catalogue as JSON](${SITE}/catalogue.json): all boards and fins with sizes and sources, CC0
- [Sitemap](${SITE}/sitemap.xml): every page

## Shapers

${[...shapers].sort((a, b) => a.name.localeCompare(b.name)).map(({ id, name, location, boardCount }) => `- [${name}](${SITE}/shaper/${id}): ${[plural(boardCount, 'board'), location].filter(Boolean).join(', ')}`).join('\n')}
`;

export { boardTitle };
