// src/api.js
// API côté jeu — charge et sauvegarde l'état via la session PHP du site.
// Hypothèse : le jeu est servi en /public/game/ (même origine que /public/biome.php).

const API_URL =
  new URLSearchParams(window.location.search).get('api') || '/public/biome.php';

/**
 * fetchJSON : petit helper pour les appels GET/POST JSON avec cookies + no-cache.
 * - Propage un message au parent si 401/403 (session expirée / non connecté).
 */
async function fetchJSON(url, options = {}) {
  const res = await fetch(url, {
    method: 'GET',
    credentials: 'include', // envoie le cookie de session dans l'iframe
    cache: 'no-store',      // évite tout cache navigateur
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.headers || {}),
    },
  });

  let json = null;
  try {
    json = await res.json();
  } catch (_) {
    // JSON invalide → on laissera l'erreur générique plus bas
  }

  if (!res.ok || !json || json.ok !== true) {
    const code = res.status;
    const msg = (json && json.error) ? json.error : `${code} ${res.statusText}`;

    // Si la session n'est pas reconnue, avertir le parent (site) pour relancer une connexion
    if (code === 401 || code === 403) {
      try {
        window.parent?.postMessage({ type: 'BIOME_IFRAME_NEEDS_LOGIN' }, '*');
      } catch {}
    }

    throw new Error(msg);
  }

  return json;
}

/**
 * Charge l'état courant du joueur.
 * Retourne un objet { cycle, energy, biodiv, food, social, resilience, tech, board, ... } ou null.
 */
export async function loadState() {
  const { state } = await fetchJSON(`${API_URL}?_=${Date.now()}`);
  return state || null;
}

/**
 * Sauvegarde l'état courant du joueur.
 * @param {object} state - même structure que retournée par loadState() (board peut être un objet)
 */
export async function saveState(state) {
  await fetchJSON(`${API_URL}?_=${Date.now()}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(state ?? {}),
  });
  return true;
}
