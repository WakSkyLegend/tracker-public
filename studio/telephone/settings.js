// Studio sur téléphone : état de la synchronisation, ajout à l'écran d'accueil, clé.
import { REPO } from './github.js';
import { button, confirmIn, el } from './ui.js';

const AGO = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });

export function syncText(state, waiting, now = Date.now()) {
  if (state.status === 'busy') return 'Synchronisation…';
  const wait = waiting ? ` · ${waiting} changement${waiting > 1 ? 's' : ''} en attente` : '';
  if (state.status === 'offline') return `Hors ligne${wait}`;
  if (state.status === 'error') return `Problème : ${state.message}${wait}`;
  if (!state.lastAt) return `Pas encore synchronisé${wait}`;
  const minutes = Math.round((now - state.lastAt) / 60000);
  return `À jour · ${minutes < 1 ? 'à l’instant' : AGO.format(-minutes, 'minute')}${wait}`;
}

export function mountSettings(host, { sync, vault, onForget, version }) {
  const root = el('div', '', 'tel-settings');
  const status = el('p', '', 'tel-status-line');
  const again = button('Synchroniser maintenant', () => { void sync.refresh(); },
    'tel-primary tel-block');
  const install = el('section', '', 'tel-panel');
  install.append(el('h3', 'Sur l’écran d’accueil'),
    el('p', 'Dans Chrome : menu ⋮ en haut à droite, puis « Ajouter à l’écran d’accueil » (ou '
      + '« Installer l’application »). Le Studio s’ouvre alors en plein écran, comme une appli.'));
  const how = el('section', '', 'tel-panel');
  how.append(el('h3', 'Comment ça marche'),
    el('p', `Le téléphone lit et écrit tes données dans le dépôt privé ${REPO}, comme tes PC. `
      + 'Un changement fait ici part dans la seconde (ou dès le retour du réseau) ; le Studio '
      + 'ouvert sur le PC le récupère en moins d’une minute. Si le PC et le téléphone changent '
      + 'le même rendez-vous en même temps, la dernière version envoyée est gardée et l’autre '
      + 'est rangée dans Sauvegardes\\sync-direct sur le PC.'));
  const key = el('section', '', 'tel-panel');
  const forget = button('Oublier la clé de ce téléphone', () => confirmIn(key, 'Le téléphone ne '
    + 'pourra plus lire tes données tant que tu n’auras pas recollé une clé. Les changements pas '
    + 'encore envoyés sont gardés.', 'Oublier la clé', () => { vault.forgetToken(); onForget(); }),
  'tel-ghost tel-danger-text');
  key.append(el('h3', 'Clé GitHub'), el('p', 'Pour la retirer complètement, supprime-la aussi sur '
    + 'GitHub (Settings > Developer settings > Fine-grained tokens).'), forget);
  root.append(status, again, install, how, key, el('p', version ? `Version ${version}` : '',
    'tel-version'));
  host.replaceChildren(root);
  const draw = () => { status.textContent = syncText(sync.state(), sync.waiting()); };
  draw();
  return { draw };
}
