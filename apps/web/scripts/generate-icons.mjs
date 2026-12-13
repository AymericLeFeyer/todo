import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Génère les icônes de la PWA à partir du pictogramme de `public/logo.svg`
 * (style Vibe Design : fond nuit, case cochée cyan, lignes de liste claires),
 * sans dépendance externe : une icône est indispensable pour l'ajout à l'écran
 * d'accueil iOS, et elle doit rester stable dans le dépôt plutôt que d'être
 * produite au build.
 *
 * Le dessin est décrit dans le repère 64 × 64 du SVG, puis rastérisé par
 * champs de distance (bords lissés, sans bibliothèque).
 *
 * Usage : node scripts/generate-icons.mjs
 */

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');

const BACKGROUND = [0x05, 0x08, 0x0d]; // #05080d, fond de Vibe Design
const BOX_FILL = [0x0b, 0x1e, 0x2b]; // #0b1e2b, intérieur de la case cochée
const HUD = [0x5f, 0xd4, 0xff]; // #5fd4ff, élément principal
const LIGHT = [0xe8, 0xf6, 0xff]; // #e8f6ff, élément secondaire
const STROKE = 3;

/** Distance signée à un rectangle arrondi (négative à l'intérieur). */
function roundRect(px, py, { x, y, w, h, r }) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const qx = Math.abs(px - cx) - (w / 2 - r);
  const qy = Math.abs(py - cy) - (h / 2 - r);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  return outside + Math.min(Math.max(qx, qy), 0) - r;
}

/** Distance à un segment (extrémités arrondies une fois le trait épaissi). */
function segment(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

const polyline = (px, py, points) =>
  Math.min(...points.slice(1).map((point, i) => segment(px, py, points[i], point)));

/**
 * Le pictogramme, couche par couche (de bas en haut) : chaque couche donne une
 * distance (en unités du SVG) et une couleur ; le pixel est couvert là où la
 * distance est négative.
 */
const doneBox = { x: 11, y: 13, w: 17, h: 17, r: 4 };
const openBox = { x: 11, y: 36, w: 17, h: 17, r: 4 };
const LAYERS = [
  { color: BOX_FILL, alpha: 1, distance: (x, y) => roundRect(x, y, doneBox) },
  {
    color: HUD,
    alpha: 1,
    distance: (x, y) => Math.abs(roundRect(x, y, doneBox)) - STROKE / 2,
  },
  {
    color: HUD,
    alpha: 0.55,
    distance: (x, y) => Math.abs(roundRect(x, y, openBox)) - STROKE / 2,
  },
  {
    color: HUD,
    alpha: 1,
    distance: (x, y) =>
      polyline(x, y, [
        [15, 21.5],
        [19.5, 26],
        [31, 12],
      ]) -
      STROKE / 2,
  },
  {
    color: LIGHT,
    alpha: 1,
    distance: (x, y) =>
      Math.min(segment(x, y, [36, 21.5], [53, 21.5]), segment(x, y, [36, 44.5], [48, 44.5])) -
      STROKE / 2,
  },
];

/**
 * Fond plein, sans coin transparent : une icône à coins arrondis laisse des
 * angles vides que chaque plateforme rend différemment (halo blanc dans un
 * onglet, carré gris sur Android). iOS et Android appliquent de toute façon
 * leur propre masque, donc autant leur donner un carré plein.
 *
 * `scale` réduit le pictogramme autour du centre (zone de sécurité des
 * icônes « maskable »).
 */
function render(size, scale) {
  const pixels = new Uint8Array(size * size * 4);
  const unit = size / 64; // pixels par unité du SVG

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      // Centre du pixel, ramené dans le repère du SVG.
      const x = 32 + ((px + 0.5) / unit - 32) / scale;
      const y = 32 + ((py + 0.5) / unit - 32) / scale;
      let [r, g, b] = BACKGROUND;

      for (const layer of LAYERS) {
        // Couverture lissée sur un pixel de large.
        const distancePx = layer.distance(x, y) * unit * scale;
        const coverage = Math.max(0, Math.min(1, 0.5 - distancePx)) * layer.alpha;
        if (coverage === 0) continue;
        r += (layer.color[0] - r) * coverage;
        g += (layer.color[1] - g) * coverage;
        b += (layer.color[2] - b) * coverage;
      }

      const offset = (py * size + px) * 4;
      pixels[offset] = Math.round(r);
      pixels[offset + 1] = Math.round(g);
      pixels[offset + 2] = Math.round(b);
      pixels[offset + 3] = 255;
    }
  }
  return pixels;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function encodePng(size, pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // profondeur
  header[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));

  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0; // filtre « none »
    Buffer.from(pixels.buffer, y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function generate(name, size, scale) {
  writeFileSync(join(OUT_DIR, name), encodePng(size, render(size, scale)));
  console.log(`${name} (${size}x${size})`);
}

mkdirSync(OUT_DIR, { recursive: true });
generate('icon-192.png', 192, 0.9);
generate('icon-512.png', 512, 0.9);
// Maskable : le pictogramme doit tenir dans le cercle de sécurité (80 %).
generate('icon-maskable-512.png', 512, 0.72);
// iOS applique lui-même le masque arrondi et n'accepte pas la transparence.
generate('apple-touch-icon.png', 180, 0.9);
// Onglet du navigateur : le pictogramme occupe presque tout le carré.
generate('favicon-32.png', 32, 1);
generate('favicon-192.png', 192, 1);
