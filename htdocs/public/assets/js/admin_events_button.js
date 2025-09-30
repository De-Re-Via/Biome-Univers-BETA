// /assets/js/admin_events_button.js  v5
(() => {
  // Empêche toute double initialisation si le script est chargé 2x
  if (window.__WEP_EVENTS_PANEL_INIT__) return;
  window.__WEP_EVENTS_PANEL_INIT__ = true;

  const ENTRY_BTN_ID = 'wep-open-btn';
  const PANEL_ID = 'world-events-admin';
  const ME_URL = '/public/api/auth/me.php';
  const BOOT_URL = '/public/api/events/bootstrap.php';
  const CREATE_URL = '/public/api/events/events_create.php';
  const ACTIVATE_URL = '/public/api/events/activate_apply.php';
  const FINISH_URL  = '/public/api/events/finish.php'; // NEW

  const isAllowedRole = (r) => ['admin', 'explorer_master'].includes(String(r || ''));

  // ---------- tiny fetch helpers ----------
  async function fetchText(url, opts = {}) {
    const res = await fetch(url + (url.includes('?') ? '&' : '?') + '_=' + Date.now(), {
      credentials: 'same-origin',
      ...opts
    });
    const txt = await res.text();
    return { res, txt };
  }
  async function getRole() {
    try {
      const { txt } = await fetchText(ME_URL);
      let j = {};
      try { j = JSON.parse(txt); } catch {}
      return (j?.user?.role || j?.role || '');
    } catch { return ''; }
  }

  // ---------- UI helpers ----------
  function panelEl() { return document.getElementById(PANEL_ID); }

  function hidePanel() {
    const p = panelEl(); if (p) p.style.display = 'none';
    const sel = document.getElementById('wep-type'); if (sel) sel.innerHTML = '';
    const list = document.getElementById('wep-list'); if (list) list.innerHTML = '';
    const t = document.getElementById('wep-title'); if (t) t.value = '';
    stopWatchdog();
    // Nettoie tout overlay "forbidden" restant (au cas où)
    document.getElementById('wep-forbidden-modal')?.remove();
  }

  function showPanel() { const p = panelEl(); if (p) p.style.display = ''; }

  function showForbiddenPopup() {
    const id = 'wep-forbidden-modal';
    if (document.getElementById(id)) return;
    const overlay = document.createElement('div');
    overlay.id = id;
    Object.assign(overlay.style, {
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999
    });
    const box = document.createElement('div');
    Object.assign(box.style, {
      width: 'min(520px, 90%)', background: '#0f1220', color: '#fff',
      padding: '20px', borderRadius: '10px', boxShadow: '0 8px 32px rgba(0,0,0,.6)',
      fontFamily: 'Inter, system-ui, sans-serif', textAlign: 'center'
    });
    box.innerHTML = `
      <h3 style="margin:0 0 8px 0">🚫 Zone 51 — Accès interdit</h3>
      <p style="margin:0 0 10px 0;opacity:.9">Cette zone est réservée aux Game Masters.</p>
      <button id="wep-close-forbidden" class="btn">Fermer</button>
    `;
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.getElementById('wep-close-forbidden').addEventListener('click', () => overlay.remove());
  }

  function fillSelect(catalog = []) {
    const sel = document.getElementById('wep-type'); if (!sel) return;
    sel.innerHTML = '';
    if (!catalog.length) {
      const opt = document.createElement('option'); opt.value=''; opt.textContent='— aucun —'; sel.appendChild(opt); return;
    }
    for (const c of catalog) {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = (c.code ? (c.code + ' — ') : '') + (c.title || '[Untitled]');
      sel.appendChild(opt);
    }
  }

  function renderEventsList(events = []) {
    const container = document.getElementById('wep-list'); if (!container) return;
    container.innerHTML = '';
    if (!events.length) { container.textContent = 'Aucun événement planifié.'; return; }

    for (const ev of events) {
      const item = document.createElement('div');
      item.style.border = '1px solid rgba(255,255,255,.04)';
      item.style.padding = '10px';
      item.style.marginBottom = '8px';

      const typeLabel = ev.def_code || ev.catalog_id || '';
      const status = ev.status || '—';

      item.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;justify-content:space-between;">
          <div style="min-width:0">
            <strong style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
              ${ev.title || ev.title_override || ('Event #' + ev.id)}
            </strong>
            <small style="opacity:.8">
              status: <b>${status}</b> | type: ${typeLabel} | créé: ${ev.created_at || ''}
            </small>
          </div>
          <div style="flex:0 0 auto; display:flex; gap:6px">
            ${ status === 'planned' ? '<button class="btn tiny wep-activate">Activer</button>' : '' }
            ${ (status === 'planned' || status === 'active') ? '<button class="btn tiny ghost wep-finish">Terminer</button>' : '' }
          </div>
        </div>
      `;

      // Activer
      const activateBtn = item.querySelector('.wep-activate');
      if (activateBtn) {
        activateBtn.addEventListener('click', async () => {
          if (!confirm('Activer cet événement ?')) return;
          try {
            activateBtn.disabled = true; activateBtn.textContent = 'Activation…';
            const { txt } = await fetchText(ACTIVATE_URL, {
              method: 'POST',
              headers: { 'Content-Type':'application/json' },
              body: JSON.stringify({ event_id: ev.id })
            });
            const j = JSON.parse(txt);
            if (!j.ok) throw new Error(j.error || 'failed');
            await loadBootstrapAndRender();
          } catch (err) {
            alert('Erreur activation: ' + (err.message || err));
          } finally { activateBtn.disabled = false; activateBtn.textContent = 'Activer'; }
        });
      }

      // Terminer (= status finished)
      const finishBtn = item.querySelector('.wep-finish');
      if (finishBtn) {
        finishBtn.addEventListener('click', async () => {
          if (!confirm('Marquer terminé ? Il disparaîtra du panneau et ne sera plus actif.')) return;
          try {
            finishBtn.disabled = true; finishBtn.textContent = 'Termine…';
            const { txt } = await fetchText(FINISH_URL, {
              method: 'POST',
              headers: { 'Content-Type':'application/json' },
              body: JSON.stringify({ event_id: ev.id })
            });
            const j = JSON.parse(txt);
            if (!j.ok) throw new Error(j.error || 'failed');
            await loadBootstrapAndRender();
          } catch (err) {
            alert('Erreur terminer: ' + (err.message || err));
          } finally { finishBtn.disabled = false; finishBtn.textContent = 'Terminer'; }
        });
      }

      container.appendChild(item);
    }
  }

  // ---------- bootstrap + render with forbidden handling ----------
  async function loadBootstrapAndRender() {
    try {
      const { res, txt } = await fetchText(BOOT_URL);
      let boot = {};
      try { boot = JSON.parse(txt); } catch { throw new Error('Réponse non JSON: ' + txt.slice(0,200)); }
      if (res.status === 403 || boot.error === 'forbidden' || boot.ok === false) {
        hidePanel(); showForbiddenPopup(); return;
      }
      if (!boot.ok) throw new Error(boot.error || 'bootstrap failed');
      fillSelect(boot.catalog || []);
      renderEventsList(boot.events || []);
      showPanel();
      startWatchdog();
    } catch (err) {
      hidePanel();
      alert('Erreur bootstrap: ' + (err.message || err));
    }
  }

  // ---------- watchdog (surveille le rôle tant que le panneau est visible) ----------
  let dogTimer = null, dogTicks = 0;
  function startWatchdog() {
    stopWatchdog();
    dogTicks = 0;
    dogTimer = setInterval(async () => {
      dogTicks++;
      const p = panelEl();
      if (!p || p.style.display === 'none') { stopWatchdog(); return; }
      const role = await getRole();
      if (!isAllowedRole(role)) { hidePanel(); showForbiddenPopup(); return; }
      if (dogTicks >= 45) stopWatchdog(); // ~90s
    }, 2000);
  }
  function stopWatchdog() { if (dogTimer) { clearInterval(dogTimer); dogTimer = null; } }

  // ---------- Button click ----------
  async function onOpenClick(e) {
    e.preventDefault();
    const role = await getRole();
    if (!isAllowedRole(role)) { hidePanel(); showForbiddenPopup(); return; }
    await loadBootstrapAndRender();
  }

  // ---------- Bind ----------
  document.addEventListener('DOMContentLoaded', async () => {
    document.getElementById(ENTRY_BTN_ID)?.addEventListener('click', onOpenClick);

    // Création
    document.getElementById('wep-create-btn')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const sel = document.getElementById('wep-type'); const catalog_id = +sel.value;
      const title = (document.getElementById('wep-title').value || '').trim();
      if (!catalog_id || !title) { alert('Choisis un type et saisis un libellé.'); return; }
      try {
        btn.disabled = true; btn.textContent = 'Création…';
        const { txt } = await fetchText(CREATE_URL, {
          method: 'POST',
          headers: { 'Content-Type':'application/json' },
          body: JSON.stringify({ catalog_id, title })
        });
        const j = JSON.parse(txt);
        if (!j.ok) throw new Error(j.error || 'create failed');
        document.getElementById('wep-title').value = '';
        await loadBootstrapAndRender();
      } catch (err) {
        alert('Erreur création: ' + (err.message || err));
      } finally {
        btn.disabled = false; btn.textContent = 'Créer';
      }
    });

    // Refresh
    document.getElementById('wep-refresh-btn')?.addEventListener('click', loadBootstrapAndRender);

    // Sécurité : au chargement, si rôle non autorisé → on cache
    const role = await getRole();
    if (!isAllowedRole(role)) hidePanel();

    // Visibilité/focus
    window.addEventListener('focus', async () => {
      const p = panelEl();
      if (p && p.style.display !== 'none') {
        const r = await getRole(); if (!isAllowedRole(r)) hidePanel();
      }
    });
    document.addEventListener('visibilitychange', async () => {
      const p = panelEl();
      if (document.visibilityState === 'visible' && p && p.style.display !== 'none') {
        const r = await getRole(); if (!isAllowedRole(r)) hidePanel();
      }
    });

    // Logout → ferme le panneau
    document.addEventListener('click', (e) => {
      const out = e.target.closest('[data-logout], .logout-btn, a[href*="/public/api/auth/logout.php"]');
      if (out) hidePanel();
    });
    document.addEventListener('biome:logout', hidePanel);
  });
})();
