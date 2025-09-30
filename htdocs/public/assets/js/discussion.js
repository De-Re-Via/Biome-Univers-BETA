// /public/assets/js/discussion.js
// Discussion (chat) : polling + modération + panneau latéral + bouton "rafraîchir droits"
(function () {
  const $  = (s, r = document) => r.querySelector(s);

  const panel = $('#chat-panel');
  const feed  = $('#chat-feed');
  const form  = $('#chat-form');
  const input = $('#chat-input');

  // --- état ---
  let me = window.__CURRENT_USER__ || null; // init immédiate
  let lastId = 0;
  let pollTimer = null;
  const rendered = new Set();

  // --- rôles ---
  function isModerator(role){
    if (!role) return false;
    const r = String(role).toLowerCase();
    return r.includes('admin') || r.includes('explorer_master');
  }

  // --- panneau ---
  function openPanel(){
    if (!panel) return;
    panel.classList.add('open');
    panel.removeAttribute('inert');
    startPolling();
  }
  function closePanel(){
    if (!panel) return;
    panel.classList.remove('open');
    panel.setAttribute('inert', '');
    stopPolling();
  }

  // --- polling ---
  function startPolling(){
    if (pollTimer) return;
    loadNew(); // premier fetch
    pollTimer = setInterval(loadNew, 2000);
  }
  function stopPolling(){
    if (!pollTimer) return;
    clearInterval(pollTimer);
    pollTimer = null;
  }

  // --- user ---
  async function meFetch(){
    try {
      // si on a déjà l'info, on essaie quand même de la rafraîchir (session)
      const r = await fetch('/public/api/auth/me.php', { credentials: 'include' });
      if (r.ok){
        const j = await r.json();
        me = j.user || window.__CURRENT_USER__ || null;
      } else {
        // fallback si endpoint absent
        me = window.__CURRENT_USER__ || me || null;
      }
    } catch(e){
      me = window.__CURRENT_USER__ || me || null;
    }
  }

  function forceReload(){
    feed.innerHTML = '';
    rendered.clear();
    lastId = 0;
    loadNew();
  }

  // rafraîchit régulier les droits (toutes les 30 s)
  setInterval(async () => {
    await meFetch();
    // on ne rerend pas systématiquement pour éviter un flash ; le bouton manuel sert à forcer
  }, 30000);

  // --- API ---
  async function loadNew(){
    try {
      const url = lastId ? `/public/api/chat/list.php?since_id=${lastId}` : `/public/api/chat/list.php`;
      const r = await fetch(url, { credentials: 'include' });
      if (!r.ok) return;
      const j = await r.json();
      if (!j.ok || !Array.isArray(j.messages)) return;
      renderMessages(j.messages);
    } catch (e) {}
  }

  async function postMessage(body){
    try {
      const r = await fetch('/public/api/chat/post.php', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        credentials: 'include',
        body: JSON.stringify({ body })
      });
      if (r.status === 401) { alert('Connecte-toi pour poster.'); return false; }
      const j = await r.json();
      return !!j.ok;
    } catch(e){ return false; }
  }

  async function deleteMessage(id){
    try {
      const r = await fetch('/public/api/chat/delete.php', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id })
      });
      if (r.status === 401) { alert('Connexion requise.'); return false; }
      if (r.status === 403) { alert('Accès refusé.'); return false; }
      const j = await r.json();
      return !!j.ok;
    } catch(e){ return false; }
  }

  // --- rendu ---
  function renderMessages(messages){
    for (const m of messages){
      if (!m || !m.id) continue;

      // mise à jour si déjà rendu (soft-delete)
      if (rendered.has(String(m.id))) {
        if (m.deleted_at){
          const bodyEl = feed.querySelector(`.chat-msg[data-id="${m.id}"] .chat-body`);
          if (bodyEl && !bodyEl.classList.contains('deleted')){
            bodyEl.textContent = '(message supprimé)';
            bodyEl.classList.add('deleted');
          }
        }
        lastId = Math.max(lastId, Number(m.id));
        continue;
      }

      rendered.add(String(m.id));
      lastId = Math.max(lastId, Number(m.id));

      const wrap = document.createElement('div');
      wrap.className = 'chat-msg';
      if (me && Number(m.user_id) === Number(me.id)) wrap.classList.add('me');
      wrap.dataset.id = m.id;

      const meta = document.createElement('div');
      meta.className = 'chat-meta';
      const t = new Date((m.created_at || '').replace(' ', 'T'));
      const tStr = isNaN(t.getTime()) ? '' : ` • ${t.toLocaleTimeString()}`;
      meta.textContent = `${m.author_name || 'Anonyme'}${tStr}`;

      // droits d'affichage du bouton
      const mod   = me && isModerator(me.role);
      const owner = me && Number(m.user_id) === Number(me.id);
      if (mod || owner){
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chat-actions';
        btn.textContent = 'Supprimer';
        btn.dataset.msgId = m.id;
        meta.appendChild(btn);
      }

      const body = document.createElement('div');
      body.className = 'chat-body' + (m.deleted_at ? ' deleted' : '');
      body.textContent = m.deleted_at ? '(message supprimé)' : (m.body || '');

      wrap.appendChild(meta);
      wrap.appendChild(body);
      feed.appendChild(wrap);
    }
    feed.scrollTop = feed.scrollHeight;
  }

  // --- events ---
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = input.value.trim();
    if (!body) return;
    input.value = '';
    if (await postMessage(body)) loadNew();
  });

  // Délégation : fonctionne même si DOM recréé (onglets)
  document.addEventListener('click', async (e) => {
    if (e.target.closest('#chat-toggle')) { openPanel(); return; }
    if (e.target.closest('#chat-close'))  { closePanel(); return; }

    // nouveau : bouton "rafraîchir droits"
    if (e.target.closest('#chat-refresh')) {
      await meFetch(); // re-lit l’utilisateur/son rôle
      forceReload();   // re-rend tous les messages avec les bons boutons
      return;
    }

    const del = e.target.closest('.chat-actions');
    if (del?.dataset?.msgId){
      if (!confirm('Supprimer ce message ?')) return;
      const id = del.dataset.msgId;
      if (await deleteMessage(id)) {
        const bodyEl = feed.querySelector(`.chat-msg[data-id="${id}"] .chat-body`);
        if (bodyEl) { bodyEl.textContent = '(message supprimé)'; bodyEl.classList.add('deleted'); }
      }
    }
  });

  // --- init ---
  (async function init(){
    // premier fetch user puis rendu
    await meFetch();
    forceReload();
    if (panel) panel.setAttribute('inert',''); // fermé par défaut
  })();
})();
