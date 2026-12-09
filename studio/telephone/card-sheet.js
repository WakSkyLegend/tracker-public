// Studio sur téléphone : ajouter, modifier, déplacer ou supprimer une carte de la Boîte à idées.
import { newIdeaId, normalizeIdeas } from '../creator-ideas/model.js';
import { button, confirmIn, el, errorText, field, input, openSheet, select, toast } from './ui.js';

const fold = (text) => String(text).trim().toLocaleLowerCase('fr');

/** Les tags tapés « a, b » ; un tag déjà connu garde son écriture et sa couleur. */
export function tagsFrom(text, board) {
  const known = new Map(board.columns.flatMap((column) => column.cards)
    .flatMap((card) => card.tags).map((tag) => [fold(tag.name), tag]));
  const names = new Map();
  for (const raw of String(text).split(',')) {
    const name = raw.trim().slice(0, 32);
    if (name && !names.has(fold(name))) names.set(fold(name), name);
  }
  return [...names].slice(0, 10).map(([key, name]) => (known.has(key)
    ? { name: known.get(key).name, color: known.get(key).color } : { name, color: 'orange' }));
}

export function openCardSheet({ sync, board, columnId, card = null }) {
  const sheet = openSheet(card ? 'Modifier l’idée' : 'Nouvelle idée');
  const form = el('form', '', 'tel-form');
  const title = input(card?.title || '', { maxlength: '160', autocomplete: 'off',
    placeholder: 'Ton idée en une phrase' });
  const text = input(card?.description || '', { tag: 'textarea', rows: '5', maxlength: '8000',
    placeholder: 'Détails, liens, plan…' });
  const tags = input((card?.tags || []).map((tag) => tag.name).join(', '),
    { autocomplete: 'off', placeholder: 'Ex. Fortnite, short' });
  const where = select(board.columns.map((column) => [column.id, column.title]), columnId);
  const problem = el('p', '', 'tel-error');
  problem.setAttribute('role', 'alert');
  const save = button(card ? 'Enregistrer' : 'Ajouter', null, 'tel-primary');
  save.type = 'submit';
  const actions = el('div', '', 'tel-actions');
  actions.append(save);
  if (card) {
    actions.append(button('Supprimer', () => confirmIn(form, 'Supprimer cette idée ?',
      'Supprimer', () => {
        sync.queue('ideas', { kind: 'card-remove', id: card.id });
        sheet.close();
        toast('Idée supprimée', { label: 'Annuler',
          run: () => sync.queue('ideas', { kind: 'card-save', card, columnId }) });
      }), 'tel-ghost tel-danger-text'));
  }
  form.append(field('Titre', title), field('Description', text),
    field('Tags', tags, 'Sépare-les par des virgules (10 au plus).'), field('Cadre', where),
    problem, actions);
  form.addEventListener('submit', (submit) => {
    submit.preventDefault();
    problem.textContent = '';
    try {
      const next = { ...(card || {}), id: card?.id || newIdeaId(), title: title.value.trim(),
        description: text.value.trim(), tags: tagsFrom(tags.value, board) };
      if (!next.title) throw new Error('Donne un titre à cette idée.');
      // Même vérification que la Boîte à idées du PC, sur une copie du tableau.
      const test = structuredClone(board);
      test.columns[0].cards = [next];
      for (const column of test.columns.slice(1)) column.cards = [];
      normalizeIdeas(test);
      sync.queue('ideas', { kind: 'card-save', card: next, columnId: where.value });
      sheet.close();
      toast(card ? 'Idée modifiée' : 'Idée ajoutée');
    } catch (error) {
      problem.textContent = errorText(error, 'Cette idée ne peut pas être enregistrée.');
    }
  });
  sheet.body.append(form);
  if (!card) title.focus();
}
