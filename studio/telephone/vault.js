// Studio sur téléphone : ce qui est gardé SUR LE TÉLÉPHONE (mémoire du navigateur) — la clé
// GitHub, la dernière copie lue de chaque fichier (pour l'ouvrir sans réseau) et les changements
// pas encore envoyés. Une valeur abîmée est ignorée.
const KEYS = { token: 'wsl:tel:cle', cache: 'wsl:tel:copie:', pending: 'wsl:tel:attente:' };

export function createVault(storage = localStorage) {
  const readJson = (key, fallback) => {
    try { return JSON.parse(storage.getItem(key) || 'null') ?? fallback; } catch {
      return fallback;
    }
  };
  const writeJson = (key, value) => storage.setItem(key, JSON.stringify(value));
  return {
    token: () => storage.getItem(KEYS.token) || '',
    setToken: (value) => storage.setItem(KEYS.token, value),
    forgetToken: () => storage.removeItem(KEYS.token),
    /** { sha, value, at } ou null */
    cached: (name) => readJson(KEYS.cache + name, null),
    setCached: (name, record) => writeJson(KEYS.cache + name, record),
    pending: (name) => {
      const list = readJson(KEYS.pending + name, []);
      return Array.isArray(list) ? list : [];
    },
    addPending: (name, op) => {
      const list = readJson(KEYS.pending + name, []);
      writeJson(KEYS.pending + name, [...(Array.isArray(list) ? list : []), op]);
    },
    /** Retire les `count` premières opérations (celles qui viennent de partir). */
    dropPending: (name, count) => {
      const list = readJson(KEYS.pending + name, []);
      writeJson(KEYS.pending + name, Array.isArray(list) ? list.slice(count) : []);
    },
  };
}
