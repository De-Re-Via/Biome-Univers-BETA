// /assets/js/admin_events.js  v11 (server-gated)
(() => {
  const root = document.getElementById('world-events-admin');
  if (!root) return; // panneau non rendu côté PHP => on sort

  // Helpers fetch JSON
  async function getJSON(url, opts = {}) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Accept': 'application/json' },
      ...opts
    });
    const txt = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}: ${txt.slice(0,200)}`);
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) throw new Error(`Bad content-type: ${ct}. Body: ${txt.slice(0,200)}`);
    return JSON.parse(txt);
  }
  async function postJSON(url, body) {
    return getJSON(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    });
  }

  // UI utils
  function showMsg(text, color = '#f88') {
    removeMsg();
    const d = document.createElement('div');
    d.id = 'wep-msg';
    d.style.margin = '8px 0';
    d.style.color = color;
    d.textContent = text;
    root.insertBefore(d, root.firstChild);
  }
  function removeMsg() {
    const ex = document.getElementById('wep-msg');
    if (ex) ex.remove();
  }

  function fillSelect(catalog) {
    const sel = root.querySelector('#wep-type');
    sel.innerHTML = '';
    if (!catalog || !catalog.length) {
      const o = document.createElement('option');
      o.value = '';
      o.textContent = '— Aucune entrée catalogue —';
      sel.appendChild(o);
      return;
    }
    for (const c of catalog) {
      const o = document.createElement('option');
      o.value = c.id;
      o.textContent = `${c.code || c.title} — ${c.title || ''}`;
      sel.appendChild(o);
    }
  }

  function renderEvents(events) {
    const box = root.querySelector('#wep-list');
    box.innerHTML = '';
    if (!events || !events.length) {
      box.textContent = 'Aucun événement planifié.';
      return;
    }
    for (const ev of events) {
      const row = document.createElement('div');
      row.style.border = '1px solid rgba(255,255,255,0.06)';
      row.style.padding = '10px';
      row.style.marginBottom = '8px';

      const title = document.createElement('div');
      title.style.fontWeight = '600';
      title.textContent = ev.title_override || ev.def_title || ev.title || ('#' + ev.id);
      row.appendChild(title);

      const meta = document.createElement('div');
      meta.style.fontSize = '12px';
      meta.style.opacity = '0.8';
      meta.textContent = `status: ${ev.status} | type: ${ev.def_code || ev.catalog_id} | créé: ${ev.created_at || ''}`;
      row.appendChild(meta);

      if (ev.status === 'planned') {
        const btn = document.createElement('button');
        btn.className = 'btn tiny';
        btn.style.marginTop = '6px';
        btn.textContent = 'Activer';
        btn.addEventListener('click', async () => {
          if (!confirm('Activer cet événement et appliquer ses effets ?')) return;
          try {
            btn.disabled = true;
            btn.textContent = 'Activation…';
            const res = await postJSON('/public/api/events/activate_apply.php', { event_id: ev.id });
            if (!res.ok) throw new Error(res.error || 'activate failed');
            await refresh();
          } catch (e) {
            showMsg('Erreur activation: ' + e.message);
          } finally {
            btn.disabled = false;
            btn.textContent = 'Activer';
          }
        });
        row.appendChild(btn);
      }

      box.appendChild(row);
    }
  }

  async function refresh() {
    try {
      removeMsg();
      const boot = await getJSON('/public/api/events/bootstrap.php?_=' + Date.now());
      if (!boot.ok) throw new Error(boot.error || 'bootstrap failed');
      fillSelect(boot.catalog || []);
      renderEvents(boot.events || []);
    } catch (e) {
      showMsg('Erreur bootstrap: ' + e.message);
    }
  }

  // Bind create/refresh
  root.querySelector('#wep-create-btn')?.addEventListener('click', async () => {
    const catalog_id = +root.querySelector('#wep-type').value;
    const title = (root.querySelector('#wep-title').value || '').trim();
    if (!catalog_id || !title) {
      showMsg('Choisis un type et saisis un libellé.');
      return;
    }
    try {
      const res = await postJSON('/public/api/events/events_create.php', { catalog_id, title });
      if (!res.ok) throw new Error(res.error || 'create failed');
      root.querySelector('#wep-title').value = '';
      await refresh();
      showMsg('Événement créé.', '#8f8');
    } catch (e) {
      showMsg('Erreur création: ' + e.message);
    }
  });

  root.querySelector('#wep-refresh-btn')?.addEventListener('click', refresh);

  // Premier chargement
  refresh();
})();
