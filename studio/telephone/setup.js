// Studio sur téléphone : relier le téléphone aux données (une clé GitHub limitée au dépôt privé
// des données). La clé est créée sur le téléphone lui-même, dans le navigateur : rien à recopier
// depuis le PC.
import { createGithub, KEY_FORM, REPO } from './github.js';
import { button, el, errorText, field, input } from './ui.js';

const NEW_KEY = 'https://github.com/settings/personal-access-tokens/new';

export const SETUP_STEPS = [
  'Touche « Créer la clé sur GitHub » (connecte-toi si GitHub le demande).',
  'Token name : « Téléphone Studio ». Expiration : la plus longue proposée.',
  `Repository access : « Only select repositories », puis choisis ${REPO}.`,
  'Permissions : ajoute « Contents » et règle-le sur « Read and write ».',
  'En bas : « Generate token », puis copie la clé (elle commence par github_pat_).',
  'Reviens ici, colle-la et touche « Relier mon téléphone ».',
];

export function mountSetup(host, { vault, onReady }) {
  const root = el('div', '', 'tel-setup');
  const logo = el('img', '', 'tel-setup-logo');
  logo.src = '../mobile/icons/icon192.png';
  logo.alt = '';
  root.append(logo, el('h1', 'Relie ton téléphone au Studio'),
    el('p', 'Ton planning et ta Boîte à idées sont dans tes données synchronisées. Ce téléphone '
      + 'a besoin d’une clé GitHub qui ne peut ouvrir QUE ce dépôt privé.', 'tel-lead'));
  const steps = el('ol', '', 'tel-steps');
  for (const step of SETUP_STEPS) steps.append(el('li', step));
  const link = el('a', 'Créer la clé sur GitHub', 'tel-primary tel-block');
  link.href = NEW_KEY;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const key = input('', { type: 'password', autocomplete: 'off', autocapitalize: 'off',
    spellcheck: 'false', placeholder: 'github_pat_…' });
  const problem = el('p', '', 'tel-error');
  problem.setAttribute('role', 'alert');
  const go = button('Relier mon téléphone', null, 'tel-primary tel-block');
  go.type = 'submit';
  const form = el('form', '', 'tel-form');
  form.append(field('Clé GitHub', key, 'Elle reste sur ce téléphone. Tu peux la supprimer '
    + 'à tout moment sur GitHub.'), problem, go);
  form.addEventListener('submit', async (submit) => {
    submit.preventDefault();
    const value = key.value.trim();
    problem.textContent = '';
    if (!KEY_FORM.test(value)) {
      problem.textContent = 'Cette clé n’a pas la bonne forme : copie-la en entier, elle '
        + 'commence par « github_pat_ ».';
      return;
    }
    go.disabled = true;
    go.textContent = 'Vérification…';
    try {
      await createGithub({ token: () => value }).test();
      vault.setToken(value);
      onReady();
    } catch (error) {
      problem.textContent = errorText(error, 'La clé n’a pas pu être vérifiée.');
      go.disabled = false;
      go.textContent = 'Relier mon téléphone';
    }
  });
  root.append(steps, link, form);
  host.replaceChildren(root);
}
