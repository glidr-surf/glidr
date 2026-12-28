import { writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Board, Fin } from '../packages/data/dist/index.js';
import { colors, fonts as names } from '../apps/mobile/src/theme.ts';

const contact = '<a href="mailto:contact@glidr.surf">contact@glidr.surf</a>';
const cc0 = '<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>';
const pages = {
  privacy: ['Privacy', `
    <p>Dominik Harz (UK) runs Glidr and is the data controller for the website and app. Contact: ${contact}.</p>
    <h2>Public or private?</h2>
    <p>Anyone can see your display name, published opinions, scores and photos. You can use a nickname. Your email, follows, blocks, votes, wishlist and ownership history are private. We show vote totals.</p>
    <p>Height and weight are optional and private by default. If you consent to sharing, your exact measurements are public. Switch sharing off in Settings to withdraw consent. This can’t recall copies others have saved.</p>
    <h2>What we use</h2>
    <p>To provide Glidr under our <a href="/terms">terms</a>, we use your account details and contributions. You can browse without an account. Signing in requires an email for codes. We use follows and measurements to put relevant opinions first.</p>
    <p>We process reports, messages and technical data such as IP addresses for our legitimate interests in running Glidr, providing support and preventing abuse. We also process data where required by law.</p>
    <p><strong>Right to object:</strong> you can object to uses based on legitimate interests at any time by emailing us.</p>
    <h2>Where it goes</h2>
    <p>Supabase hosts Glidr data in Ireland. GitHub Pages serves the website. Email providers deliver messages. Cloudflare routes support mail and may sort subject lines with AI. For overseas transfers we rely on UK adequacy regulations or approved contractual safeguards where required. Contact us for a copy.</p>
    <p>We use device storage for sign-in and caching. Playing a video connects you to <a href="https://policies.google.com/privacy">YouTube</a>.</p>
    <h2>Retention and your rights</h2>
    <p>We keep account data until you delete it, reports until resolved and correspondence as needed for support or legal claims. Logs and backups expire on provider schedules. Approved catalogue facts stay without attribution.</p>
    <p>Use Settings to edit, download or delete your account data. You can delete opinions individually. Email us for access, correction, erasure, restriction, portability or complaints. You can also <a href="https://ico.org.uk/make-a-complaint/">complain to the ICO</a>.</p>`],
  terms: ['Terms', `
    <p>Glidr is a free surfboard and fin catalogue run by Dominik Harz (UK). By signing in, you confirm you’re at least 13 and agree to these terms and our <a href="/community">community rules</a>.</p>
    <h2>Your opinions are yours</h2>
    <p>Only share content you have the right to post. You keep your rights and let us and our hosting providers store, adapt for display and publish it worldwide, free of charge, to run Glidr. Permission ends on deletion, except for temporary backups and copies required by law.</p>
    <p>Catalogue suggestions are private until approved. Approved facts stay if you leave. We release our rights in the <a href="/data">open dataset</a> under ${cc0}, not your writing or photos.</p>
    <h2>Using Glidr</h2>
    <p>Opinions aren’t safety advice. Check specifications with the maker. Don’t misuse the service or impersonate others. We may remove content or suspend accounts for breaches or legal reasons. Your statutory rights are unaffected.</p>
    <p><a href="/privacy">Privacy</a> · <a href="/community">Reports and appeals</a> · ${contact}</p>`],
  community: ['Community rules', `
    <h2>Review the gear, not the person</h2>
    <p>Only rate what you’ve ridden. No fake or misleading opinions, adverts or manipulated scores. Disclose freebies, payment, discounts, sponsorship and connections to the maker. Don’t accept rewards for a particular score.</p>
    <p>The same rules apply to positive and negative opinions. We average the ratings visible to you. We review reports and may remove content or suspend accounts.</p>
    <p>No harassment, threats, hate, exploitation, sexual or illegal content, encouragement of self-harm or sharing someone else’s private details.</p>
    <h2>Reports and appeals</h2>
    <p>Use Report on an opinion or profile. Block hides that surfer’s opinions while you’re signed in. To report a problem, request removal or appeal a decision without signing in, email ${contact} with the link and reason.</p>`],
  data: ['Open data', `
    <p>Take the catalogue with you. Build a different app, compare shapes or settle an argument about volume.</p>
    <p><a class="download" href="/catalogue.json" download>Download the catalogue · JSON</a></p>
    <h2>What’s inside</h2>
    <p>Published board and fin facts and sources, updated when the site ships. Stock sizes are length, width and thickness in inches, then volume in litres. Unknown values are left out or shown as null. Average scores out of five are included only after at least ten opinions, rounded to the nearest half star.</p>
    <p>We dedicate our rights in this download to the public under ${cc0}. No photos, written opinions, individual scores or personal profiles. Third-party rights, including trade marks, stay with their owners.</p>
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
