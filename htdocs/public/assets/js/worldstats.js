// assets/js/worldstats.js
(function(){
  const clamp = n => Math.max(0, Math.min(100, parseInt(n,10) || 0));
  const $all = (sel, root=document) => Array.from(root.querySelectorAll(sel));

  // Évite plusieurs intervals si le script est injecté 2x par erreur
  if (window.__worldStatsInit) return;
  window.__worldStatsInit = true;

  const ENDPOINTS = location.pathname.startsWith('/public/')
    ? ['/public/WorldStats.php', 'WorldStats.php']
    : ['/public/WorldStats.php', '/WorldStats.php'];

  let lastSignature = '';   // pour détecter un changement de données
  let pollTimer = null;

  async function fetchWorld() {
    for (const url of ENDPOINTS) {
      try {
        const res = await fetch(url, { credentials: 'include', cache: 'no-store' });
        if (res.ok) return res.json();
      } catch (_) {}
    }
    return null;
  }

  function applyTo(container, data) {
    const vals = data?.final
      ? [data.final.energy, data.final.biodiv, data.final.food, data.final.social, data.final.resilience, data.final.tech]
      : [0,0,0,0,0,0];

    // MàJ des jauges
    const items = $all('.gauges-world li.gauge', container);
    items.forEach((li, i) => {
      const v = clamp(vals[i]);
      const bar = li.querySelector('.bar i');
      const em  = li.querySelector('em');
      if (bar) bar.style.width = v + '%';
      if (em)  em.textContent = String(v);
    });

    // MàJ du timestamp
    const p = container.querySelector('.world-stats-updated');
    if (p) p.textContent = data?.updated_at ? ('Dernière mise à jour : ' + data.updated_at) : '';
  }

  function renderAll(data) {
    $all('[data-world-stats]').forEach(c => applyTo(c, data));
  }

  function signatureOf(data) {
    if (!data || !data.final) return '';
    const f = data.final;
    return JSON.stringify([data.updated_at, f.energy, f.biodiv, f.food, f.social, f.resilience, f.tech]);
  }

  async function load(force=false) {
    const data = await fetchWorld();
    if (!data || !data.final) {
      // fallback visuel à zéro
      renderAll(null);
      return;
    }
    const sig = signatureOf(data);
    if (force || sig !== lastSignature) {
      lastSignature = sig;
      renderAll(data);
    }
  }

  function setupRefreshButtons() {
    $all('[data-world-stats] .world-stats-refresh').forEach(btn => {
      // évite les doublons si DOM rechargé
      if (btn.__wsBound) return;
      btn.__wsBound = true;
      btn.addEventListener('click', () => load(true));
    });
  }

  function startPolling() {
    if (pollTimer) clearInterval(pollTimer);
    // Poll léger : toutes les 20s ; pause quand l’onglet n’est pas visible
    const tick = () => { if (document.visibilityState === 'visible') load(false); };
    pollTimer = setInterval(tick, 20000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') load(false);
    });
  }

  // init
  document.addEventListener('DOMContentLoaded', () => {
    setupRefreshButtons();
    load(true);       // 1er rendu
    startPolling();   // auto-refresh si données changent
    // expose une API si besoin ailleurs
    window.WorldStats = { reload: () => load(true) };
  });
})();
