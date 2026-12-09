// Studio sur téléphone (3.97.0) : Planning, Boîte à idées et Réglages, avec les données du Studio
// (dépôt privé GitHub, synchronisé avec les PC). Page servie par GitHub Pages ; aucune donnée
// n'y est déposée, seulement ce code.
import { createGithub } from './github.js';
import { createVault } from './vault.js';
import { createSync } from './sync.js';
import { mountSetup } from './setup.js';
import { mountPlanning } from './planning.js';
import { mountIdeas } from './ideas.js';
import { mountSettings, syncText } from './settings.js';
import { button, el } from './ui.js';

const TABS = [['planning', 'Planning'], ['idees', 'Idées'], ['reglages', 'Réglages']];
const app = document.getElementById('app');
const vault = createVault();
let version = '';

async function readVersion() {
  try {
    const answer = await fetch('../version.json', { cache: 'no-store' });
    version = (await answer.json()).version || '';
  } catch { version = ''; }
}

function start() {
  if (!vault.token()) {
    mountSetup(app, { vault, onReady: start });
    return;
  }
  let screen = null;
  let current = 'planning';
  try { current = sessionStorage.getItem('wsl:tel:onglet') || 'planning'; } catch { /* rien */ }
  const header = el('header', '', 'tel-top');
  const title = el('h1', 'WakSkyLegend Studio');
  const pill = button('', () => go('reglages'), 'tel-pill');
  header.append(title, pill);
  const main = el('main', '', 'tel-main');
  const nav = el('nav', '', 'tel-nav');
  nav.setAttribute('aria-label', 'Espaces');
  const sync = createSync({ github: createGithub({ token: vault.token }), vault,
    onChange: () => { drawPill(); screen?.draw(); } });

  function drawPill() {
    const state = sync.state();
    pill.textContent = syncText(state, sync.waiting()).split(' · ')[0];
    pill.dataset.state = state.status;
    if (state.keyProblem) go('reglages');
  }

  function go(name) {
    if (current === name && screen) return;
    current = name;
    try { sessionStorage.setItem('wsl:tel:onglet', name); } catch { /* rien */ }
    for (const tab of nav.children) tab.classList.toggle('is-on', tab.dataset.tab === name);
    main.scrollTop = 0;
    if (name === 'idees') screen = mountIdeas(main, { sync });
    else if (name === 'reglages') {
      screen = mountSettings(main, { sync, vault, version, onForget: () => {
        stop(); app.replaceChildren(); start();
      } });
    } else screen = mountPlanning(main, { sync });
  }

  for (const [name, label] of TABS) {
    const tab = button(label, () => go(name), 'tel-nav-tab');
    tab.dataset.tab = name;
    nav.append(tab);
  }
  app.replaceChildren(header, main, nav);
  const wanted = current;
  current = '';
  go(TABS.some(([name]) => name === wanted) ? wanted : 'planning');
  const stop = sync.start();
  drawPill();
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('../telephone-sw.js', { scope: '../' }).catch(() => {});
}
void readVersion().finally(start);
