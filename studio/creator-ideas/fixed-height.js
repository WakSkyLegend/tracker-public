// Cadres à taille fixe (3.28.1). Un cadre dont la hauteur est « 0 » (jamais redimensionné)
// grandit avec ses cartes : en déposer une dedans l'agrandissait et pouvait couvrir ses voisins.
// Maintenant la hauteur qu'on voit est fixée une fois pour toutes (le cadre défile s'il y a plus
// de cartes) ; elle se change avec la poignée ◢ du cadre ou la fenêtre « Disposition du cadre ».
export const MIN_HEIGHT = 220;
export const MAX_HEIGHT = 1800;
export const NEW_HEIGHT = 420; // hauteur proposée à un nouveau cadre

const clamp = (value) => Math.round(Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, value)));

// Règle du modèle : fixe la hauteur des cadres qui n'en ont pas, jamais celle des autres.
export function freezeHeights(board, heights = {}) {
  for (const column of board.columns) {
    const px = heights?.[column.id];
    if (!column.height && Number.isFinite(px) && px > 0) column.height = clamp(px);
  }
}

// Côté page : après chaque affichage, mesure les cadres « automatiques » et demande à les fixer.
// `idle()` dit si c'est le bon moment (vue des cadres, pas de glisser ni de déplacement en cours).
export function createFrameKeeper({ doc, host, controller, getBoard, idle }) {
  const tried = new Set();
  let waiting = false;
  const frame = (id) => host.querySelector(`.ideas-column[data-column-id="${CSS.escape(id)}"]`);
  const ready = () => {
    const state = controller.getState();
    return state.ready && !state.conflict && idle();
  };
  const freeze = (heights) => {
    try { controller.change({ type: 'freezeHeights', heights }); } catch { /* on réessaiera */ }
  };
  function measure() {
    waiting = false;
    if (!ready()) return;
    const heights = {};
    for (const column of getBoard().columns) {
      if (column.height) { tried.delete(column.id); continue; }
      const node = tried.has(column.id) ? null : frame(column.id);
      const px = node ? node.getBoundingClientRect().height : 0;
      if (px > 0) heights[column.id] = px;
    }
    const ids = Object.keys(heights);
    for (const id of ids) tried.add(id);
    if (ids.length) freeze(heights);
  }
  return {
    // Une page cachée n'affiche rien : l'image suivante n'arrive qu'à son retour, puis on mesure.
    settle() {
      if (waiting) return;
      waiting = true;
      doc.defaultView.requestAnimationFrame(measure);
    },
    // Dans un cadre à taille fixe, une carte déposée peut tomber sous la partie visible.
    reveal(cardId) {
      const card = host.querySelector(`.ideas-card[data-card-id="${CSS.escape(cardId)}"]`);
      card?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },
  };
}
