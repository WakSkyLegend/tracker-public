// Les tags vus d'ensemble : combien de cartes en portent, les retirer partout, les remettre.
// Règles pures sur le tableau (les fonctions qui modifient travaillent sur la copie du réducteur).

const lower = (value) => String(value).toLocaleLowerCase('fr');
export const sameTag = (a, b) => lower(a) === lower(b);

/** Les tags employés : { name, color, count }, les plus utilisés d'abord. */
export function tagUsage(board) {
  const found = new Map();
  for (const column of board?.columns || []) {
    for (const card of column.cards) {
      for (const tag of card.tags) {
        const key = lower(tag.name);
        const known = found.get(key);
        if (known) known.count += 1;
        else found.set(key, { name: tag.name, color: tag.color, count: 1 });
      }
    }
  }
  return [...found.values()].sort((a, b) => b.count - a.count
    || a.name.localeCompare(b.name, 'fr'));
}

/** Les cartes qui portent ce tag : { id, color, index }. Ne modifie rien. */
export function tagEntries(board, name) {
  const found = [];
  for (const column of board?.columns || []) {
    for (const card of column.cards) {
      const index = card.tags.findIndex((item) => sameTag(item.name, name));
      if (index >= 0) {
        found.push({ id: card.id, color: card.tags[index].color, index });
      }
    }
  }
  return found;
}

/** Retire le tag de toutes les cartes (le tableau donné est modifié) ; rend tagEntries. */
export function dropTag(board, name) {
  const touched = tagEntries(board, name);
  for (const column of board.columns) {
    for (const card of column.cards) {
      card.tags = card.tags.filter((tag) => !sameTag(tag.name, name));
    }
  }
  return touched;
}

/** Remet le tag sur les cartes d'où `dropTag` l'avait retiré (si elles existent encore). */
export function putTag(board, name, entries) {
  for (const column of board.columns) {
    for (const card of column.cards) {
      const entry = (entries || []).find((item) => item.id === card.id);
      const has = card.tags.some((tag) => sameTag(tag.name, name));
      if (!entry || card.tags.length >= 10 || has) continue;
      card.tags.splice(Math.min(entry.index ?? card.tags.length, card.tags.length), 0,
        { name, color: entry.color });
    }
  }
}
