// Studio sur téléphone (3.97.0) : lecture et écriture des données dans le dépôt GitHub PRIVÉ
// WakSkyLegend/studio-donnees, le même que la synchronisation entre PC. La clé (limitée à ce dépôt)
// est donnée par la page ; les adresses sont construites ici. Un fichier n'est écrit que s'il n'a
// pas changé depuis sa lecture (empreinte `sha`) : sinon `stale` et l'appelant relit.
export const REPO = 'WakSkyLegend/studio-donnees';
export const FILES = Object.freeze({ calendar: 'Data/calendar.json',
  ideas: 'Data/ideas/board.json' });
export const KEY_FORM = /^(github_pat_[A-Za-z0-9_]{20,250}|gh[pousr]_[A-Za-z0-9]{20,250})$/;
const API = `https://api.github.com/repos/${REPO}`;

export function decodeBase64(text) {
  const bytes = Uint8Array.from(atob(String(text).replace(/\s/g, '')), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let at = 0; at < bytes.length; at += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  }
  return btoa(binary);
}

const problem = (message, extra = {}) => Object.assign(new Error(message), extra);

function explain(status, limited) {
  if (status === 401) {
    return problem('GitHub refuse la clé du téléphone (expirée ou supprimée). Crée-en une '
      + 'nouvelle et colle-la dans Réglages.', { status, key: true });
  }
  if (status === 429 || (status === 403 && limited)) {
    return problem('GitHub limite les demandes pour un moment. Réessaie dans quelques minutes.',
      { status });
  }
  if (status === 403 || status === 404) {
    return problem(`Cette clé ne peut pas lire ou écrire dans ${REPO}. Vérifie qu’elle est `
      + 'limitée à ce dépôt avec « Contents » sur « Read and write ».', { status, key: true });
  }
  return problem(`GitHub a répondu une erreur (${status}). Réessaie plus tard.`, { status });
}

export function createGithub({ token, fetchImpl = (...a) => fetch(...a) }) {
  async function call(method, route, body, tolerate = []) {
    const key = token();
    if (!key) throw problem('Aucune clé enregistrée sur ce téléphone.', { key: true });
    let response;
    try {
      response = await fetchImpl(API + route, { method, cache: 'no-store',
        headers: { Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json',
          ...(body ? { 'Content-Type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}) });
    } catch {
      throw problem('Pas de connexion internet. Tes changements restent sur le téléphone et '
        + 'partiront au retour du réseau.', { offline: true });
    }
    if (!response.ok && !tolerate.includes(response.status)) {
      throw explain(response.status, response.headers.get('x-ratelimit-remaining') === '0');
    }
    return response;
  }

  const route = (path) => `/contents/${path.split('/').map(encodeURIComponent).join('/')}`;

  /** Le fichier en ligne : { sha, value } (JSON lu), ou null s'il n'existe pas encore. */
  async function read(path) {
    const response = await call('GET', `${route(path)}?ref=main&t=${Date.now()}`, null, [404]);
    if (response.status === 404) return null;
    const body = await response.json();
    let text = body.content ? decodeBase64(body.content) : '';
    if (!text && body.sha) {
      // Un fichier de plus de 1 Mo n'est pas joint : on le demande à part.
      const blob = await (await call('GET', `/git/blobs/${body.sha}`)).json();
      text = decodeBase64(blob.content);
    }
    try { return { sha: body.sha, value: JSON.parse(text) }; } catch {
      throw problem('Le fichier en ligne est illisible. Ouvre le Studio sur le PC pour le '
        + 'réparer.');
    }
  }

  /** Écrit le fichier s'il est toujours dans l'état lu (`sha`) ; sinon erreur `stale`. */
  async function write(path, value, sha, message) {
    const response = await call('PUT', route(path), { message, branch: 'main',
      content: encodeBase64(`${JSON.stringify(value, null, 2)}\n`), ...(sha ? { sha } : {}) },
    [409, 422]);
    if (!response.ok) throw problem('Le fichier a changé entre-temps.', { stale: true });
    return { sha: (await response.json()).content?.sha || null };
  }

  /** La clé lit et écrit bien un dépôt PRIVÉ. */
  async function test() {
    const body = await (await call('GET', '')).json();
    if (body.private !== true) {
      throw problem(`Le dépôt ${REPO} doit être privé : ce sont tes données.`);
    }
    if (body.permissions?.push !== true) throw explain(403, false);
    return true;
  }

  return { read, write, test };
}
