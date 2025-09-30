// src/main.js

// ⛔️ Kill-switch (redite de sécurité) : aucune save locale ne sera lue/écrite
(() => {
  const KEY = 'biome-explorer-save-v1';
  try { localStorage.removeItem(KEY); } catch {}
  const _get = localStorage.getItem.bind(localStorage);
  const _set = localStorage.setItem.bind(localStorage);
  localStorage.getItem = (k) => (k === KEY ? null : _get(k));
  localStorage.setItem = (k, v) => { if (k !== KEY) _set(k, v); };
})();

// Cache-buster partagé par index.html
const TS = window.__BIOME_TS__ || Date.now().toString();

// Imports dynamiques (pour forcer le refresh de tous les modules)
const [{ default: BootScene }]  = await Promise.all([ import(`./scenes/BootScene.js?ts=${TS}`) ]);
const [{ default: GameScene }] = await Promise.all([ import(`./scenes/GameScene.js?ts=${TS}`) ]);
const [{ initHudDom, buildPaletteUI }] = await Promise.all([ import(`./ui/HudDom.js?ts=${TS}`) ]);
const [{ default: tiles }] = await Promise.all([ import(`./data/tiles.js?ts=${TS}`) ]);
// ⬇️ MODIF MINIMALE ICI: import SANS ?ts pour éviter une 2e instance du store
const [{ store }] = await Promise.all([ import('./state/store.js') ]);

// --- Phaser ---
const config = {
  type: Phaser.AUTO,
  parent: 'boardMount',
  width: 1280,
  height: 720,
  backgroundColor: '#0b0f14',
  scene: [BootScene, GameScene],
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
};
const game = new Phaser.Game(config);
window.BIOME_GAME = game;

// --- HUD HTML ---
initHudDom();
buildPaletteUI(tiles);

// --- Fiche tuile ---
store.on((snap) => {
  const t = tiles.find(x => x.id === snap.selectedTileId);
  const preview = document.getElementById('cardPreview');
  const name = document.getElementById('cardName');
  const axes = document.getElementById('cardAxes');
  const desc = document.getElementById('cardDesc');

  if (!t) {
    if (preview) preview.style.display = 'none';
    if (name) name.textContent = 'Sélectionne une tuile';
    if (axes) axes.innerHTML = '';
    if (desc) desc.textContent = '';
    return;
  }

  if (preview) {
    preview.src = `assets/tiles/${t.texture}.png`;
    preview.style.display = 'block';
  }
  if (name) name.textContent = t.label || t.id;
  if (axes) {
    axes.innerHTML = Object.entries(t.effects || {}).map(([k, v]) => `
      <div class="axis"><label>${k}</label>
        <div class="bar"><div class="fill" style="width:${Math.min(100, Math.max(0, (v + 5) * 10))}%"></div></div>
      </div>
    `).join('');
  }
  if (desc) desc.textContent = t.description || '';
});

/* =========================================================================
   ➜ Ajuste UNIQUEMENT la hauteur de #boardMount (fond noir).
   ========================================================================= */
let lastAppliedH = -1;
let rafId = null;

function fitBoardMount() {
  const mount = document.getElementById('boardMount');
  if (!mount) return;

  const col = mount.parentElement;
  if (col) {
    const cs = getComputedStyle(col);
    if (cs.display !== 'flex') {
      col.style.display = 'flex';
      col.style.flexDirection = 'column';
      col.style.minHeight = '0';
    }
  }

  const rect = mount.getBoundingClientRect();
  const marginBottom = 24;
  const availableH = Math.max(300, Math.floor(window.innerHeight - rect.top - marginBottom));

  if (availableH === lastAppliedH) return;
  lastAppliedH = availableH;

  mount.style.height = `${availableH}px`;
  mount.style.background = '#0b0f14';

  if (game?.scale?.refresh) {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => game.scale.refresh());
  }
}

// 1) au chargement
window.addEventListener('load', fitBoardMount);
if (document.fonts?.ready) document.fonts.ready.then(fitBoardMount);
setTimeout(fitBoardMount, 0);
setTimeout(fitBoardMount, 150);

// 2) resize fenêtre
window.addEventListener('resize', () => {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(fitBoardMount);
});

// 3) si la colonne centrale change de taille
const colEl = document.getElementById('boardMount')?.parentElement;
if (colEl && 'ResizeObserver' in window) {
  const ro = new ResizeObserver(() => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(fitBoardMount);
  });
  ro.observe(colEl);
}
