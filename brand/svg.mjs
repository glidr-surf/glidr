import { light as colors } from '../apps/mobile/src/theme.ts';

const SEA = colors.brand;
const FOAM = colors.well;
const INK = colors.ink;
const SWELL = 'M0 72 C 24 58, 40 58, 52 65 C 64 72, 82 72, 100 62';

export function markSVG({ bg = SEA, fg = FOAM } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    ${bg ? `<rect width="100" height="100" fill="${bg}"/>` : ''}
    <path d="${SWELL}" fill="none" stroke="${fg}" stroke-width="6" stroke-linecap="round"/>
    <text x="50" y="76" text-anchor="middle" font-family="Bebas Neue" font-size="92" fill="${fg}" transform="rotate(7 50 50)">G</text>
  </svg>`;
}

export function ogSVG() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="${SEA}"/>
    <path d="M0 470 C 300 400, 520 400, 660 445 C 820 495, 980 495, 1200 415" fill="none" stroke="${FOAM}" stroke-opacity="0.22" stroke-width="14" stroke-linecap="round"/>
    <text x="600" y="330" text-anchor="middle" font-family="Bebas Neue" font-size="190" letter-spacing="14" fill="${FOAM}">GLIDR</text>
    <text x="600" y="400" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="34" fill="${FOAM}" fill-opacity="0.92">It's the board, silly</text>
  </svg>`;
}

const wordPath = ({ d, x, y }, fill = INK) =>
  `<path transform="translate(${(-x).toFixed(2)} ${(-y).toFixed(2)})" d="${d}" fill="${fill}"/>`;

const tile = ({ d, x, y, width, height }) =>
  `<rect width="100" height="100" rx="22" fill="${SEA}"/>` +
  `<path d="${SWELL}" fill="none" stroke="${FOAM}" stroke-width="6" stroke-linecap="round"/>` +
  `<path transform="rotate(7 50 50) translate(${(50 - x - width / 2).toFixed(2)} ${(50 - y - height / 2).toFixed(2)})" d="${d}" fill="${FOAM}"/>`;

export const faviconSVG = (mark) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${tile(mark)}</svg>`;

export const logoSVG = (word) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(word.width)} ${Math.ceil(word.height)}">${wordPath(word)}</svg>`;

const lockup = (mark, word, wordFill) => {
  const wordX = 90 + 24;
  const wordY = (100 - Math.ceil(word.height)) / 2;
  return {
    width: wordX + Math.ceil(word.width),
    body: `<g transform="translate(0 5) scale(0.9)">${tile(mark)}</g>` +
      `<g transform="translate(${wordX} ${wordY.toFixed(2)})">${wordPath(word, wordFill)}</g>`,
  };
};

export function lockupSVG(mark, word) {
  const { width, body } = lockup(mark, word, INK);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 100">${body}</svg>`;
}

export function socialCardSVG(mark, word) {
  const { width, body } = lockup(mark, word, FOAM);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640" viewBox="0 0 1280 640">
  <rect width="1280" height="640" fill="${SEA}"/>
  <svg x="260" y="158" width="760" height="314" viewBox="0 0 ${width} 100">${body}</svg>
  <text x="640" y="540" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="38" fill="${FOAM}">It&#39;s the board, silly</text>
</svg>
`;
}
