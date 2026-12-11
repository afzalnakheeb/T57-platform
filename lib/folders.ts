import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

// Deck folders: a set of decks and films on /decks/<folder>, opened with the folder's own PIN instead of
// the general deck access code. A share link can carry the PIN (/decks/<folder>?pin=…), so the recipient
// opens the folder in one click; the PIN is then moved into a cookie and dropped from the address bar.
// The files sit encrypted in this public repository and are decrypted with the folder's key:
//   <pinEnv>  the folder PIN (changing it signs everyone out and changes the share link)
//   <keyEnv>  32 random bytes, base64: decrypts the folder's files and signs its cookie
// Decks are built with scripts/decks-build.mjs (DECK_KEY set to the folder key) into decks/<id>.enc.
// Films are encrypted as public/video/<folder>/<id>.enc (16-byte counter, then AES-256-CTR) and
// decrypted by the visitor's browser with the key, which the page hands only to a visitor with access.
export type FolderItem =
  | { kind: 'deck'; id: string; title: string; summary: string; meta: string }
  | { kind: 'film'; id: string; title: string; summary: string; meta: string; src: string };
// An unlisted folder has its own page and link only: it is left off /decks, and its pages do not link back there.
// A direct folder holds one deck and opens it straight after the PIN, with no folder page in between.
// og sets the link preview (WhatsApp, email, LinkedIn): an image in public/ and the line under the title.
export type Folder = {
  id: string; title: string; summary: string; eyebrow: string; pinEnv: string; keyEnv: string; items: FolderItem[];
  unlisted?: boolean; direct?: boolean; og?: { image: string; title: string; text: string };
};

export const FOLDERS: Folder[] = [
  {
    id: 'africa', eyebrow: 'Folder · Africa',
    title: 'The Africa Programme',
    summary: 'How T57 helps Africa feed itself and connect to the world: the programme deck and a short film.',
    pinEnv: 'DECK_AFRICA_PIN', keyEnv: 'DECK_AFRICA_KEY',
    items: [
      { kind: 'deck', id: 'africa-deck', title: 'Africa feeds Africa, then feeds the world',
        summary: 'The USD 150M Africa Programme: how it works, the pilot in three to five countries, scale to all 54, the link to the world, budgets, returns and governance.',
        meta: '27 slides plus appendix' },
      { kind: 'film', id: 'africa-film', title: 'Africa can feed itself', src: '/video/africa/africa-film.enc',
        summary: 'A 97-second film on how T57 can help Africa end hunger and build food security, from pilot to continent to the world.',
        meta: '1:37 · English' },
    ],
  },
  {
    id: 'brunei', eyebrow: 'Folder · Brunei Darussalam',
    title: 'Brunei Darussalam: small in size, central in food',
    summary: 'How Brunei can become the trusted hub of ASEAN food trade with T57: a five-minute national impact summary, the full narrated presentation and a short film.',
    pinEnv: 'DECK_BRUNEI_PIN', keyEnv: 'DECK_BRUNEI_KEY',
    og: { image: '/img/og-brunei.jpg', title: 'T57 · Brunei Darussalam · Presentations and film',
      text: 'Small in size, central in food. Private: open with the PIN from T57.' },
    items: [
      { kind: 'deck', id: 'brunei-impact', title: 'Brunei national impact: the summary',
        summary: 'The bird’s-eye view in about five minutes: what T57 is, and what it can mean for Brunei’s food security, jobs, small businesses and wider economy. Animated and narrated: press play and watch.',
        meta: '13 slides · narrated, about 5 minutes' },
      { kind: 'deck', id: 'brunei-deck', title: 'Brunei Darussalam: Asia’s food trade hub',
        summary: 'Bandar Seri Begawan as the trusted node of ASEAN food trade: the gap, the three rings of reach, local gains, the USD 150M programme and how Brunei joins. Animated and narrated: press “Play the presentation”.',
        meta: '24 slides plus appendix · narrated, about 8 minutes' },
      { kind: 'film', id: 'brunei-film', title: 'Small in size, central in food', src: '/video/brunei/brunei-film.enc',
        summary: 'A short narrated film on what T57 can mean for Brunei’s food security, jobs and place in Asian food trade.',
        meta: '2:36 · English' },
    ],
  },
  {
    id: 'invest', eyebrow: 'Folder · Investors',
    title: 'T57 USD 10M Round',
    summary: 'The investor presentation for T57’s USD 10M round: the problem, how T57 solves it, the food security goal, traction, financials, returns, the team and the ask.',
    pinEnv: 'DECK_INVEST_PIN', keyEnv: 'DECK_INVEST_KEY', unlisted: true, direct: true,
    og: { image: '/img/og-invest.jpg', title: 'T57 · Investor presentation · USD 10M round',
      text: 'Trade food with trust, from farm to buyer. Private: open with the PIN from T57.' },
    items: [
      { kind: 'deck', id: 'invest-10m', title: 'Trade food with trust, from farm to buyer',
        summary: 'USD 10M to open five markets together and take T57 to profit. Animated, with an optional voice narration: press “Play with narration”.',
        meta: '18 slides plus appendix · narrated' },
    ],
  },
];
export const folderById = (id: string) => FOLDERS.find((f) => f.id === id);
export const itemById = (id: string) => {
  for (const f of FOLDERS) for (const i of f.items) if (i.id === id) return { folder: f, item: i };
  return null;
};

const keyOf = (f: Folder) => {
  const k = Buffer.from(process.env[f.keyEnv] || '', 'base64');
  return k.length === 32 ? k : null;
};
const pinOf = (f: Folder) => (process.env[f.pinEnv] || '').trim();
export const folderReady = (f: Folder) => Boolean(keyOf(f) && pinOf(f));
export const folderKey = (f: Folder) => keyOf(f)!.toString('base64');
export const folderPin = (f: Folder) => pinOf(f);

export const folderCookie = (f: Folder) => `t57_folder_${f.id}`;
export const folderToken = (f: Folder) => crypto.createHmac('sha256', keyOf(f)!).update(`folder:${f.id}:${pinOf(f)}`).digest('base64url');

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
export const folderAccess = (f: Folder, cookie?: string) => folderReady(f) && !!cookie && same(cookie, folderToken(f));
export const pinMatches = (f: Folder, pin: string) => folderReady(f) && same(pin.trim(), pinOf(f));

// Same file layout as lib/decks.ts: 12-byte IV, 16-byte GCM tag, then the gzipped page, encrypted.
export function folderDeckHtml(f: Folder, id: string) {
  const buf = fs.readFileSync(path.join(process.cwd(), 'decks', `${id}.enc`));
  const decipher = crypto.createDecipheriv('aes-256-gcm', keyOf(f)!, buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return zlib.gunzipSync(Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()])).toString('utf8');
}
