// Studio sur téléphone : règles pures. Un changement fait sur le téléphone est gardé comme une
// « opération » (ajouter / modifier / retirer un rendez-vous ou une carte), puis rejoué sur la
// DERNIÈRE version en ligne au moment de l'envoi : un changement fait entre-temps sur le PC n'est
// donc jamais écrasé. Les règles des données sont celles du Studio (mêmes fichiers).
import { newCalendar, normalizeCalendar } from '../modules/calendrier/model.js';
import { defaultIdeas, normalizeIdeas, updateIdeas } from '../creator-ideas/model.js';

/** Un rendez-vous vérifié par les règles du Calendrier (erreur claire sinon). */
export function checkEvent(event) {
  return normalizeCalendar({ ...newCalendar(), events: [event] }).events[0];
}

/**
 * Rejoue les opérations sur le calendrier en ligne. Les rendez-vous non touchés sont gardés TELS
 * QUELS (même un rendez-vous que ces règles refuseraient). Rend aussi les rendez-vous retirés,
 * pour la corbeille du Calendrier.
 */
export function applyCalendar(file, ops, now = new Date()) {
  const start = file && Array.isArray(file.events) ? file : newCalendar();
  let events = [...start.events];
  const trashed = [];
  for (const op of ops) {
    if (op.kind === 'event-put') {
      const event = checkEvent(op.event);
      const at = events.findIndex((item) => item.id === event.id);
      if (at >= 0) events[at] = event; else events.push(event);
    } else if (op.kind === 'event-remove') {
      const gone = events.find((item) => item.id === op.id);
      if (gone) trashed.push(gone);
      events = events.filter((item) => item.id !== op.id);
    }
  }
  return { value: { ...start, updatedAt: now.toISOString(), events }, trashed };
}

/** La fiche de corbeille du Calendrier (même forme que sur le PC). */
export function trashRecord(event, batchId, now = new Date()) {
  return { schema: 'wsl-calendar-trash-1', id: event.id, event, batchId,
    trashedAt: now.toISOString() };
}

function placeOf(board, id) {
  for (const column of board.columns) {
    const index = column.cards.findIndex((card) => card.id === id);
    if (index >= 0) return { columnId: column.id, index };
  }
  return null;
}

function ideaAction(board, op) {
  if (op.kind === 'card-save') {
    const place = placeOf(board, op.card.id);
    const position = place && place.columnId === op.columnId ? place.index : 0;
    return { type: 'saveCard', columnId: op.columnId, card: op.card, position };
  }
  if (op.kind === 'card-remove') return { type: 'removeCard', id: op.id };
  if (op.kind === 'card-move') {
    return { type: 'moveCard', id: op.id, columnId: op.columnId, beforeId: op.beforeId || '' };
  }
  return null;
}

/**
 * Rejoue les opérations sur la Boîte à idées en ligne. Une opération devenue impossible (carte
 * ou cadre supprimés sur le PC entre-temps) est sautée et comptée dans `skipped`.
 */
export function applyIdeas(file, ops, now = new Date()) {
  let board = file ? normalizeIdeas(file) : defaultIdeas();
  const revision = board.revision;
  let skipped = 0;
  for (const op of ops) {
    const action = ideaAction(board, op);
    if (!action) continue;
    try { board = updateIdeas(board, action); } catch { skipped += 1; }
  }
  const value = normalizeIdeas({ ...board, revision: revision + 1, updatedAt: now.toISOString() });
  return { value, skipped };
}

/** Les cadres où une carte peut aller, dans l'ordre du tableau. */
export const ideaColumns = (board) => board.columns.map(({ id, title, archived }) =>
  ({ id, title, archived: archived === true || /^archives?$/i.test(title.trim()) }));
