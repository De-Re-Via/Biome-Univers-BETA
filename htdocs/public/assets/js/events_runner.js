(function(){
  const API_BASE = '/public/api/events';
  let polling = null;

  async function getJSON(url, opts={}) {
    const r = await fetch(url, {credentials:'same-origin', ...opts});
    return r.json();
  }

  function showModal({title, message, deltas}, onApply){
    // mini modal sans dépendances (stylé via inline)
    const el = document.createElement('div');
    el.innerHTML = `
      <div style="position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:99999">
        <div style="width:min(520px,90vw);background:#0f1220;color:#fff;border-radius:16px;padding:20px;box-shadow:0 10px 30px rgba(0,0,0,.5)">
          <h3 style="margin:0 0 8px;font-size:20px">🌍 Événement mondial</h3>
          <h4 style="margin:0 0 12px;font-size:18px">${title}</h4>
          <p style="opacity:.9;margin:0 0 12px">${message}</p>
          <pre style="background:#0a0d18;border-radius:12px;padding:10px;overflow:auto">${deltas}</pre>
          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px">
            <button id="ev-cancel" style="background:#2d3448;color:#fff;border:0;border-radius:10px;padding:8px 14px;cursor:pointer">Plus tard</button>
            <button id="ev-apply"  style="background:#5b8cff;color:#081427;border:0;border-radius:10px;padding:8px 14px;cursor:pointer;font-weight:600">Appliquer</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(el);
    el.querySelector('#ev-cancel').onclick = ()=> { el.remove(); };
    el.querySelector('#ev-apply').onclick  = ()=> { onApply().finally(()=>el.remove()); };
  }

  async function pollOnce(){
    try{
      const res = await getJSON(`${API_BASE}/pending.php`);
      if(!res.ok){ /* session pas encore prête, on retentera */ return; }
      const list = res.events || [];
      if(!list.length) return;

      // on affiche le premier (puis les suivants repasseront par le poller)
      const ev = list[0];
      const deltas = `energy ${ev.energy_delta}, biodiv ${ev.biodiv_delta}, food ${ev.food_delta}, social ${ev.social_delta}, resilience ${ev.resilience_delta}, tech ${ev.tech_delta}`;

      showModal({
        title: ev.title || 'Événement',
        message: ev.message || '',
        deltas
      }, async ()=>{
        // applique côté serveur (source de vérité) puis rafraîchit
        const ap = await getJSON(`${API_BASE}/apply.php`, {
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body: JSON.stringify({ ids:[ev.event_id] })
        });
        if(ap.ok){
          // Option 1 : forcer un refresh léger pour que tout s’aligne
          location.reload();
        }else{
          alert('Erreur application événement: ' + (ap.error||'inconnue'));
        }
      });
    }catch(e){ /* silencieux */ }
  }

  function start(){
    if(polling) return;
    // premier passage rapide, puis toutes les 25s
    pollOnce();
    polling = setInterval(pollOnce, 25000);
  }

  // on laisse 1s au login iframe pour déposer le cookie, puis on démarre
  window.addEventListener('load', ()=> setTimeout(start, 1000));
})();

