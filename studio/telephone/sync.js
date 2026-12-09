// Studio sur téléphone : relit les fichiers en ligne et envoie les changements du téléphone.
// Chaque envoi part de la DERNIÈRE version en ligne (ops.js) et n'écrit que si elle n'a pas bougé
// pendant ce temps (sinon : relire et recommencer, 4 essais). Sans réseau, les changements
// attendent sur le téléphone et l'écran montre la copie + ces changements.
import { FILES } from './github.js';
import { applyCalendar, applyIdeas, trashRecord } from './ops.js';

const APPLY = { calendar: applyCalendar, ideas: applyIdeas };
const MESSAGE = { calendar: 'Téléphone : planning', ideas: 'Téléphone : Boîte à idées' };
const NAMES = Object.keys(FILES);
const RELOAD_MS = 60 * 1000;

export function createSync({ github, vault, onChange = () => {}, now = () => new Date() }) {
  const state = { status: 'idle', message: '', lastAt: 0, missing: {} };
  let running = null;
  let again = false;
  let timer = null;
  const set = (patch) => { Object.assign(state, patch); onChange({ ...state }); };

  /** Ce que l'écran montre : la copie gardée + les changements pas encore partis. */
  function view(name) {
    const cached = vault.cached(name);
    const ops = vault.pending(name);
    if (!ops.length) return cached?.value ?? null;
    try { return APPLY[name](cached?.value ?? null, ops, now()).value; } catch {
      return cached?.value ?? null;
    }
  }

  async function writeTrash(events) {
    const batch = `cb_tel_${Date.now().toString(36)}`;
    for (const event of events) {
      const path = `Data/calendar-trash/${event.id}.json`;
      const known = await github.read(path).catch(() => null);
      await github.write(path, trashRecord(event, batch, now()), known?.sha,
        'Téléphone : corbeille du planning');
    }
  }

  async function sendOrRead(name) {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const online = await github.read(FILES[name]);
      const ops = vault.pending(name);
      if (!ops.length) {
        vault.setCached(name, { sha: online?.sha || null, value: online?.value ?? null,
          at: Date.now() });
        state.missing[name] = !online;
        return;
      }
      const done = APPLY[name](online?.value ?? null, ops, now());
      try {
        const written = await github.write(FILES[name], done.value, online?.sha, MESSAGE[name]);
        vault.dropPending(name, ops.length);
        vault.setCached(name, { sha: written.sha, value: done.value, at: Date.now() });
        state.missing[name] = false;
        if (done.trashed?.length) await writeTrash(done.trashed).catch(() => {});
        if (done.skipped) {
          set({ message: `${done.skipped} changement(s) n’ont pas pu s’appliquer : la carte `
            + 'ou le cadre a été supprimé sur le PC.' });
        }
        return;
      } catch (error) {
        if (!error.stale) throw error;
      }
    }
    throw new Error('Le fichier change sans arrêt en ligne. Réessaie dans un instant.');
  }

  /** Un tour complet : chaque fichier est relu, ou envoyé s'il a des changements. */
  function refresh() {
    if (running) { again = true; return running; }
    running = (async () => {
      set({ status: 'busy' });
      try {
        for (const name of NAMES) await sendOrRead(name);
        set({ status: 'idle', message: '', lastAt: Date.now() });
      } catch (error) {
        set({ status: error.offline ? 'offline' : 'error', message: error.message,
          keyProblem: Boolean(error.key) });
      } finally {
        running = null;
        if (again) { again = false; void refresh(); }
      }
    })();
    return running;
  }

  /** Un changement fait sur le téléphone : gardé tout de suite, envoyé dans la seconde. */
  function queue(name, op) {
    vault.addPending(name, op);
    onChange({ ...state });
    clearTimeout(timer);
    timer = setTimeout(() => { void refresh(); }, 700);
  }

  function start(target = window) {
    void refresh();
    const tick = () => { if (!document.hidden) void refresh(); };
    const every = setInterval(tick, RELOAD_MS);
    target.addEventListener('online', tick);
    document.addEventListener('visibilitychange', tick);
    return () => clearInterval(every);
  }

  const waiting = () => NAMES.reduce((sum, name) => sum + vault.pending(name).length, 0);

  return { view, queue, refresh, start, waiting, state: () => ({ ...state }) };
}
