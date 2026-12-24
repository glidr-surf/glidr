import { Resvg } from '@resvg/resvg-js';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { markSVG, adaptiveForegroundSVG, wordmarkSVG, ogSVG, faviconSVG, logoSVG, lockupSVG } from './svg.mjs';

const font = {
  fontFiles: [fileURLToPath(new URL('fonts/BebasNeue-Regular.ttf', import.meta.url))],
  loadSystemFonts: false,
  defaultFontFamily: 'Bebas Neue',
};

const png = (svg, width) => new Resvg(svg, { font, fitTo: { mode: 'width', value: width } }).render().asPng();

function outline(text, fontSize) {
  const drawn = new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100"><text y="100" font-family="Bebas Neue" font-size="${fontSize}">${text}</text></svg>`,
    { font },
  );
  const { x, y, width, height } = drawn.getBBox();
  return { d: drawn.toString().match(/ d="([^"]+)"/)[1], x, y, width, height };
}

function write(path, content) {
  writeFileSync(new URL(`../${path}`, import.meta.url), content);
  console.log('wrote', path);
}

const g = outline('G', 92);
const glidr = outline('GLIDR', 76);

write('apps/mobile/assets/icon.png', png(markSVG(), 1024));
write('apps/mobile/assets/adaptive-icon.png', png(adaptiveForegroundSVG(), 1024));
write('apps/mobile/assets/splash-wordmark.png', png(wordmarkSVG(), 1200));
write('apps/mobile/public/og.png', png(ogSVG(), 1200));
write('apps/mobile/public/apple-touch-icon.png', png(markSVG(), 180));
write('apps/mobile/public/favicon-32.png', png(markSVG(), 32));
write('apps/mobile/public/favicon.svg', faviconSVG(g));
write('apps/mobile/public/glidr-logo.svg', logoSVG(glidr));
write('apps/mobile/public/glidr-lockup.svg', lockupSVG(g, glidr));
