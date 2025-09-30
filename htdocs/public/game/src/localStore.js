// src/localStore.js
const PREFIX = 'biome:state:';

export function loadLocalState(userId) {
  try {
    const raw = localStorage.getItem(`${PREFIX}${userId}`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveLocalState(userId, state) {
  try {
    localStorage.setItem(`${PREFIX}${userId}`, JSON.stringify(state));
  } catch {
    // quota ou navigation privée : on ignore
  }
}

export function clearLocalState(userId) {
  try { localStorage.removeItem(`${PREFIX}${userId}`); } catch {}
}
