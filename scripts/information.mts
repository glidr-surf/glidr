import { writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Board, Fin } from '../packages/data/dist/index.js';
import { colors, fonts as names } from '../apps/mobile/src/theme.ts';

const contact = '<a href="mailto:contact@glidr.surf">contact@glidr.surf</a>';
const cc0 = '<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>';
const pages = {
  privacy: ['Privacy', `
    <p>I’m Dominik Harz, the UK-based operator and data controller for Glidr’s website and iPhone app. Reach me at ${contact}.</p>
    <h2>What other surfers see</h2>
    <p>Anyone can read your display name, opinions, scores and published board photos, even without an account. A nickname is fine. Don’t include contact details or anything you want to keep private.</p>
    <p>Height and weight are optional and private by default. Glidr uses them to put opinions from similar-sized surfers first. If you choose to share, your exact measurements are public alongside your opinions and on your profile. Switch sharing off in Settings at any time. This stops future display but can’t recall copies others have made.</p>
    <h2>What stays private</h2>
    <p>Browse without signing in. To post or save things, you need an email for sign-in codes. Your email, follows, blocks, individual votes, wishlist and which boards you own aren’t public. Glidr shows vote totals and puts surfers you follow higher up. New board and fin suggestions stay between you and Glidr until reviewed.</p>
    <h2>Why and where</h2>
    <p>I use account details and contributions to provide the service you request under the <a href="/terms">terms</a>. Public sharing of measurements relies on your consent. My legitimate interests are keeping Glidr working, answering requests and preventing abuse. I also keep or disclose information when legally required.</p>
    <p><strong>Your right to object.</strong> You can object to uses based on legitimate interests at any time. Email ${contact} and explain your situation.</p>
    <p>Supabase hosts accounts, photos and opinions in Ireland. GitHub Pages serves the site. Cloudflare routes support mail and may use AI to sort subject lines. Mail providers handle delivery. Hosts and security providers process IP addresses and request times. For overseas transfers that need safeguards, I rely on UK adequacy regulations or approved contract terms. Ask me for a copy.</p>
    <p>Glidr uses device storage for sign-in and caching, not advertising. Playing a video connects you to <a href="https://policies.google.com/privacy">YouTube</a>.</p>
    <h2>Leaving and getting a copy</h2>
    <p>In Settings you can change your details, download your data and photos, or delete your account. You can also delete individual opinions. I keep account data while you have an account. Deletion removes your profile, opinions and uploads from the live service. Approved catalogue facts stay without your name. Anonymous statistics and copies saved by others may remain.</p>
    <p>Reports are cleared when resolved. I keep correspondence only as long as needed to handle the issue or a legal claim. Technical logs and any backup copies expire on providers’ retention schedules.</p>
    <p>To see, correct, delete, transfer or restrict the use of your data, or to complain, email ${contact}. I’ll acknowledge privacy complaints within 30 days, keep you informed and respond without undue delay. You can also <a href="https://ico.org.uk/make-a-complaint/">complain to the ICO</a>.</p>`],
  terms: ['Terms', `
    <p>I’m Dominik Harz. I run Glidr, a free surfboard and fin catalogue, from the UK. You must be at least 13 to have an account. By signing in you agree to these terms and the <a href="/community">community rules</a>.</p>
    <h2>Your opinions are yours</h2>
    <p>Only post what you have the right to share. You keep your rights. You let me and my hosting providers store, resize, cut out and display your contributions worldwide, free of charge, to run Glidr. This ends when you delete them, apart from copies temporarily held in backups or required by law.</p>
    <p>Your name, opinions and photos are public when published. Glidr checks proposed catalogue entries before publication. Approved board and fin facts stay in the catalogue even if you leave. Glidr releases its rights in the <a href="/data">open dataset</a> under ${cc0}. That doesn’t include your writing or photos.</p>
    <h2>Using Glidr</h2>
    <p>Keep sign-in codes to yourself. Don’t impersonate anyone, rig votes or interfere with the service. I can hide content or suspend accounts to enforce the rules or comply with the law. You can <a href="/community">report a problem or appeal</a> without signing in.</p>
    <p>Opinions are personal, not safety advice. Check dimensions with the shaper before buying. Nothing here limits your statutory rights or excludes liability that can’t legally be excluded.</p>
    <p>See <a href="/privacy">privacy</a> for how your information is used. Questions? ${contact}.</p>`],
  community: ['Community rules', `
    <p>Review the board, not the person who shaped it.</p>
    <h2>Ridden it?</h2>
    <p>Share first-hand experience. Say if you got a freebie, a discount, sponsorship or have a connection to the maker. No made-up opinions, hidden incentives, vote rings or adverts. Good and bad opinions get the same checks.</p>
    <h2>Keep it safe</h2>
    <p>No harassment, threats, hate, sexual or exploitative material, encouragement of self-harm, illegal content or private details. Only upload board photos you have permission to share. Leave people, number plates and addresses out of the shot.</p>
    <h2>Report something</h2>
    <p>Use Report on an opinion or profile. Block a surfer to hide their opinions from your signed-in view. Anyone can email ${contact}, including without an account. For immediate danger contact local emergency services.</p>
    <p>Send the page link, what’s wrong and how to reach you. For copyright or a photo takedown, identify your work and your authority to act. Don’t send illegal images or videos.</p>
    <h2>What happens next</h2>
    <p>Automatic checks catch some links, email addresses and abusive language. I review reports, prioritise immediate risks, remove illegal material promptly and notify the authorities where required. I can hide opinions or suspend accounts. To challenge a decision or a missed report, email me the details. I’ll review it and explain the outcome.</p>`],
  data: ['Open data', `
    <p>Take the catalogue with you. Build a different app, compare shapes or settle an argument about volume.</p>
    <p><a class="download" href="/catalogue.json" download>Download the catalogue · JSON</a></p>
    <h2>What’s inside</h2>
    <p>Published board and fin facts and sources, updated when the site ships. Stock sizes are length, width and thickness in inches, then volume in litres. Unknown values are left out or shown as null. Average scores out of five are included only after at least ten opinions, rounded to the nearest half star.</p>
    <p>Glidr dedicates its rights in this download to the public under ${cc0}. No photos, written opinions, individual scores or personal profiles. Third-party rights, including trade marks, stay with their owners.</p>
    <h2>Make your own Glidr</h2>
    <p>The <a href="https://github.com/glidr-surf/glidr">source code</a> is MIT licensed. To download your own opinions and photos, sign in and open Settings.</p>`],
} as const;

function aggregate(item: Board | Fin) {
  return item.opinionCount >= 10 ? Math.round(item.rating * 2) / 2 : undefined;
}

export function publishInformation(site: string, fonts: string[], boards: Board[], fins: Fin[]) {
  const catalogue = {
    licence: 'https://creativecommons.org/publicdomain/zero/1.0/',
    boards: boards.filter(b => !b.pending).map(b => ({ id: b.id, shaper: b.shaper, name: b.name, type: b.type,
      length: b.length, width: b.width, thickness: b.thickness, volume: b.volume, stockSizes: b.stockSizes,
      source: b.sourceUrl, rating: aggregate(b) })),
    fins: fins.filter(f => !f.pending).map(f => ({ id: f.id, maker: f.maker, name: f.name, setups: f.setups,
      systems: f.systems, sizes: f.sizes, source: f.sourceUrl, rating: aggregate(f) })),
  };
  writeFileSync(path.join(site, 'catalogue.json'), JSON.stringify(catalogue));
  const faces = [names.regular, names.bold, names.display].map(name => {
    const file = fonts.find(font => font.includes(name));
    return file ? `@font-face{font-family:${name};src:url('/${file}');font-display:swap}` : '';
  }).join('');
  const links = Object.entries(pages).map(([route, [title]]) => `<a href="/${route}">${title}</a>`).join('');
  for (const [route, [title, body]] of Object.entries(pages)) {
    writeFileSync(path.join(site, `${route}.html`), `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | Glidr</title><link rel="icon" href="/favicon.svg"><style>
${faces}
body{max-width:660px;margin:auto;padding:32px 20px 48px;color:${colors.ink};font:17px/1.55 ${names.regular},sans-serif}
a{color:${colors.blue};text-underline-offset:3px;overflow-wrap:anywhere}header,nav{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:15px}
header img{display:block;width:94px}h1{font:clamp(48px,10vw,88px)/1 ${names.display},sans-serif;letter-spacing:-.02em;margin:48px 0 16px}
h2{font:22px/1.25 ${names.bold},sans-serif;margin:32px 0 12px}p{margin:0 0 16px}nav{margin-top:48px;border-top:1px solid ${colors.line};padding-top:16px}nav a,header a{display:flex;align-items:center;min-height:48px}
.download{display:inline-block;background:${colors.yellow};color:${colors.ink};border-radius:12px;font-family:${names.bold},sans-serif;text-decoration:none;padding:12px 16px}
</style></head><body><header><a href="/"><img alt="Glidr" src="/glidr-logo.svg"></a>${contact}</header>
<main><h1>${title}</h1>${body}</main><nav>${links}</nav></body></html>`);
  }
}
