// src/bridge.js
import { loadLocalState, saveLocalState } from './localStore.js';
import { getCurrentState, applyStateToGame, getUserId } from './gameStateBridge.js';
// ^ on crée ces 3 fonctions “pont” côté GameScene (voir 2.3)

const USER_ID = getUserId() || 'guest';

window.addEventListener('message', async (ev) => {
  const data = ev?.data || {};
  if (!data || !data.type) return;

  switch (data.type) {
    case 'EXPORT_STATE_REQUEST': {
      const state = getCurrentState();
      // assure la persistance locale (au cas où)
      saveLocalState(USER_ID, state);
      ev.source?.postMessage({ type: 'EXPORT_STATE_RESPONSE', payload: state }, '*');
      break;
    }
    case 'IMPORT_STATE': {
      const state = data.payload;
      if (state && typeof state === 'object') {
        applyStateToGame(state);
        saveLocalState(USER_ID, state);
        ev.source?.postMessage({ type: 'IMPORT_STATE_DONE' }, '*');
      }
      break;
    }
  }
});
