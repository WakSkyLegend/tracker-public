// Studio sur téléphone : petits outils d'affichage (jamais de HTML construit à partir d'un texte).
export function el(tag, text = '', className = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function button(text, onClick, className = '') {
  const node = el('button', text, className);
  node.type = 'button';
  if (onClick) node.addEventListener('click', onClick);
  return node;
}

/** Un champ avec son libellé. `input` est l'élément de saisie déjà créé. */
export function field(label, input, hint = '') {
  const box = el('label', '', 'tel-field');
  box.append(el('span', label, 'tel-field-label'), input);
  if (hint) box.append(el('small', hint, 'tel-field-hint'));
  return box;
}

export function input(value = '', attrs = {}) {
  const node = el(attrs.tag || 'input');
  for (const [key, val] of Object.entries(attrs)) if (key !== 'tag') node.setAttribute(key, val);
  node.value = value;
  return node;
}

export function select(options, value) {
  const node = el('select');
  for (const [key, label] of options) {
    const option = el('option', label);
    option.value = key;
    node.append(option);
  }
  node.value = value;
  return node;
}

export function toggle(label, checked) {
  const box = el('label', '', 'tel-toggle');
  const box2 = el('input');
  box2.type = 'checkbox';
  box2.checked = Boolean(checked);
  box.append(box2, el('span', label));
  return { box, input: box2 };
}

/** Feuille qui monte du bas de l'écran. Rend { body, close }. */
export function openSheet(title, { onClose } = {}) {
  document.querySelector('.tel-toast')?.remove();
  const shade = el('div', '', 'tel-shade');
  const sheet = el('section', '', 'tel-sheet');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', title);
  const head = el('header', '', 'tel-sheet-head');
  const close = () => {
    shade.remove();
    document.removeEventListener('keydown', escape);
    onClose?.();
  };
  const escape = (event) => { if (event.key === 'Escape') close(); };
  head.append(el('h2', title), button('Fermer', close, 'tel-link'));
  const body = el('div', '', 'tel-sheet-body');
  sheet.append(head, body);
  shade.append(sheet);
  shade.addEventListener('click', (event) => { if (event.target === shade) close(); });
  document.addEventListener('keydown', escape);
  document.body.append(shade);
  return { body, close, sheet };
}

let toastTimer = null;
/** Message en bas de l'écran, avec un bouton facultatif (« Annuler »). */
export function toast(text, action = null) {
  document.querySelector('.tel-toast')?.remove();
  clearTimeout(toastTimer);
  const box = el('div', '', 'tel-toast');
  box.setAttribute('role', 'status');
  box.append(el('span', text));
  if (action) {
    box.append(button(action.label, () => { box.remove(); action.run(); }, 'tel-link'));
  }
  document.body.append(box);
  toastTimer = setTimeout(() => box.remove(), action ? 7000 : 3500);
}

/** Demande de confirmation dans la page (jamais une boîte du navigateur). */
export function confirmIn(container, text, yes, onYes) {
  container.querySelector('.tel-confirm')?.remove();
  const box = el('div', '', 'tel-confirm');
  box.append(el('p', text), button(yes, () => { box.remove(); onYes(); }, 'tel-danger'),
    button('Garder', () => box.remove(), 'tel-ghost'));
  container.append(box);
  box.scrollIntoView({ block: 'nearest' });
}

export const errorText = (error, fallback) => (error instanceof Error && error.message)
  || fallback;
