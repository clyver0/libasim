/**
 * Base pública de assets respeitando o `BASE_URL` configurado pelo Vite.
 * Centraliza a normalização de barra final para evitar repetição em cenas, dados e UI.
 */
export const ASSET_BASE = (import.meta.env?.BASE_URL ?? './').replace(/\/?$/, '/');

export function resolveAssetUrl(relativePath = '') {
  const clean = String(relativePath).replace(/^\/+/, '');
  return `${ASSET_BASE}${clean}`;
}
