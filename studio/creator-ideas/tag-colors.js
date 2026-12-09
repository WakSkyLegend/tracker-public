// Couleurs des tags de la Boîte à idées. Les six noms d'origine (orange, violet, bleu, vert,
// rose, gris) restent valables ; une couleur choisie dans la palette s'écrit « #rrggbb ».
// Règles pures : aucun accès à la page.

export const isHexColor = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value);

/** « #F80 », « f80 », « FF8800 » → « #ff8800 » ; null quand ce n'est pas une couleur. */
export function normalizeHex(text) {
  const raw = String(text || '').trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(raw)) return `#${[...raw].map((char) => char + char).join('')}`;
  return /^[0-9a-f]{6}$/.test(raw) ? `#${raw}` : null;
}

/** Clair ou foncé : la couleur du texte qui reste lisible sur ce fond. */
export function tagTextColor(hex) {
  if (!isHexColor(hex)) return '#15161c';
  const channel = (at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const light = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return light > 0.32 ? '#15161c' : '#ffffff';
}

function hslToHex(hue, saturation, lightness) {
  const s = saturation / 100;
  const l = lightness / 100;
  const a = s * Math.min(l, 1 - l);
  const part = (n) => {
    const k = (n + hue / 30) % 12;
    const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, '0');
  };
  return `#${part(0)}${part(8)}${part(4)}`;
}

/** Les six couleurs d'origine, telles qu'elles s'affichent (fond, texte) dans la Boîte à idées. */
export const NAMED_LOOK = {
  orange: ['#573616', '#ffd096'], violet: ['#42315c', '#e4c9ff'], bleu: ['#203d57', '#b9ddff'],
  vert: ['#1d493e', '#b1e6cd'], rose: ['#532c48', '#ffc5e2'], gris: ['#39313f', '#dfd4e6'],
};

/** La palette : 12 teintes en 4 clartés, puis une rangée de gris. */
export const PALETTE = (() => {
  const colors = [];
  for (const light of [32, 46, 62, 78]) {
    for (let hue = 0; hue < 360; hue += 30) colors.push(hslToHex(hue, 72, light));
  }
  for (let step = 0; step < 12; step += 1) {
    const value = Math.round((step / 11) * 255).toString(16).padStart(2, '0');
    colors.push(`#${value}${value}${value}`);
  }
  return colors;
})();

/** Fond et texte d'une couleur de tag, nom d'origine ou « #rrggbb ». */
export function tagLook(color) {
  if (NAMED_LOOK[color]) return { background: NAMED_LOOK[color][0], color: NAMED_LOOK[color][1] };
  if (isHexColor(color)) return { background: color, color: tagTextColor(color) };
  return { background: NAMED_LOOK.gris[0], color: NAMED_LOOK.gris[1] };
}
