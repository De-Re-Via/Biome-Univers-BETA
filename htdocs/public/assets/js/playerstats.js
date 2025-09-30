// assets/js/playerstats.js
(function () {
  const clamp = n => Math.max(0, Math.min(100, parseInt(n,10) || 0));

  // Empêche une double init si le script est ajouté deux fois
  if (window.__playerStatsInit) return;
  window.__playerStatsInit = true;

  // Choisit le bon endpoint selon le chemin courant
  const ENDPOINTS = location.pathname.startsWith('/public/')
    ? ['/public/PlayerStats.php', 'PlayerStats.php']   // page servie depuis /public/
    : ['/public/PlayerStats.php', '/PlayerStats.php']; // page servie depuis la racine

  let pollTimer = null;
  let lastSignature = ''; // pour ne rerendre que si ça change

  async function fetchPlayer() {
    for (const url of ENDPOINTS) {
      try {
        const res = await fetch(url, { credentials: 'include', cache: 'no-store' });
        if (res.ok) return res.json();
      } catch (_) {}
    }
    return null;
  }

  function apply(values, updatedAt) {
    const ul  = document.getElementById('gauges-player');
    const tag = document.getElementById('player-stats-updated');
    if (!ul) return;

    const arr = [
      clamp(values[0] ?? 0), // Energie
      clamp(values[1] ?? 0), // Biodiv
      clamp(values[2] ?? 0), // Food / Production
      clamp(values[3] ?? 0), // Social / Cohésion
      clamp(values[4] ?? 0), // Résilience
      clamp(values[5] ?? 0), // Tech
    ];

    ul.querySelectorAll('li.gauge').forEach((li, i) => {
      const v = arr[i] ?? 0;
      const bar = li.querySelector('.bar i');
      const em  = li.querySelector('em');
      if (bar) bar.style.width = v + '%';
      if (em)  em.textContent = String(v);
    });

    if (tag) tag.textContent = updatedAt ? ('Dernière mise à jour : ' + updatedAt) : '';
  }

  function signatureOf(state) {
    if (!state) return '';
    const s = state;
    return JSON.stringify([s.updated_at, s.energy, s.biodiv, s.food, s.social, s.resilience, s.tech]);
  }

  async function load(force=false) {
    const json = await fetchPlayer();
    if (!json || !json.ok || !json.state) {
      apply([0,0,0,0,0,0], '');
      return;
    }
    const sig = signatureOf(json.state);
    if (force || sig !== lastSignature) {
      lastSignature = sig;
      const s = json.state;
      apply([s.energy, s.biodiv, s.food, s.social, s.resilience, s.tech], s.updated_at || '');
    }
  }

  function setupRefreshButton() {
    const btn = document.querySelector('.player-stats-refresh');
    if (btn && !btn.__psBound) {
      btn.__psBound = true;
      btn.addEventListener('click', () => load(true));
    }
  }

  function startPolling() {
    if (pollTimer) clearInterval(pollTimer);
    // Rafraîchit toutes les 15s, seulement quand l'onglet est visible
    const tick = () => { if (document.visibilityState === 'visible') load(false); };
    pollTimer = setInterval(tick, 15000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') load(false);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    setupRefreshButton();
    load(true);      // premier rendu
    startPolling();  // auto-refresh léger
    // Expose une API si tu veux trigger depuis ailleurs
    window.PlayerStats = { reload: () => load(true) };
  });
})();
