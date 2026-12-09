// Studio sur téléphone : la Boîte à idées, un cadre à la fois (onglets en haut, cartes dessous).
import { normalizeIdeas } from '../creator-ideas/model.js';
import { ideaColumns } from './ops.js';
import { button, el } from './ui.js';
import { openCardSheet } from './card-sheet.js';

const KEY = 'wsl:tel:cadre';

function readBoard(sync) {
  const file = sync.view('ideas');
  try { return file ? normalizeIdeas(file) : null; } catch { return null; }
}

function cardRow(card, open) {
  const row = button('', () => open(card), 'tel-card');
  row.append(el('strong', card.title, 'tel-card-title'));
  if (card.description) {
    const text = card.description.length > 140
      ? `${card.description.slice(0, 140).trim()}…` : card.description;
    row.append(el('p', text, 'tel-card-text'));
  }
  if (card.tags.length) {
    const tags = el('div', '', 'tel-tags');
    for (const tag of card.tags) tags.append(el('span', `# ${tag.name}`, 'tel-tag'));
    row.append(tags);
  }
  return row;
}

export function mountIdeas(host, { sync }) {
  let current = '';
  try { current = localStorage.getItem(KEY) || ''; } catch { current = ''; }
  const root = el('div', '', 'tel-ideas');
  const tabs = el('div', '', 'tel-tabs');
  tabs.setAttribute('role', 'tablist');
  const list = el('div', '', 'tel-cards');
  const add = button('+', () => {
    const board = readBoard(sync);
    if (board) openCardSheet({ sync, board, columnId: current });
  }, 'tel-fab');
  add.setAttribute('aria-label', 'Ajouter une idée');
  root.append(tabs, list, add);
  host.replaceChildren(root);

  function choose(id) {
    current = id;
    try { localStorage.setItem(KEY, id); } catch { /* sans effet */ }
    draw();
  }

  function draw() {
    const board = readBoard(sync);
    if (!board) {
      tabs.replaceChildren();
      add.hidden = true;
      const state = sync.state();
      list.replaceChildren(el('p', state.missing?.ideas
        ? 'La Boîte à idées n’est pas encore en ligne. Ouvre-la une fois sur le PC (Studio 3.97 '
          + 'ou plus récent) : elle sera envoyée ici à la synchronisation suivante.'
        : 'La Boîte à idées arrive… vérifie la connexion si rien ne s’affiche.', 'tel-note'));
      return;
    }
    add.hidden = false;
    const columns = ideaColumns(board);
    if (!columns.some((column) => column.id === current)) {
      current = (columns.find((column) => !column.archived) || columns[0])?.id || '';
    }
    tabs.replaceChildren(...board.columns.map((column) => {
      const tab = button(`${column.title} · ${column.cards.length}`, () => choose(column.id),
        `tel-tab${column.id === current ? ' is-on' : ''}`);
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(column.id === current));
      return tab;
    }));
    const column = board.columns.find((item) => item.id === current);
    const open = (card) => openCardSheet({ sync, board, columnId: current, card });
    list.replaceChildren(...(column?.cards.length ? column.cards.map((card) => cardRow(card, open))
      : [el('p', 'Aucune idée dans ce cadre. Touche + pour en ajouter une.', 'tel-empty')]));
    tabs.querySelector('.is-on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  draw();
  return { draw };
}
