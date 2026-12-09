// Identifiants courts et sûrs, compatibles avec l'ancien format de sauvegarde.

export function studioId() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
