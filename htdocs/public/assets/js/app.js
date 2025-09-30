// ===== Helpers DOM =====
const $  = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));

// ===== Constantes =====
const BASE = "/public";
const API_URL = `${BASE}/biome.php`;

// ===== Références =====
const videoUnivers  = $('#vid-univers');
const videoExplorer = $('#vid-explorer');
const authModal     = $('#authModal');
const aboutModal    = $('#aboutModal');
const legalModal    = $('#legalModal');
const cancelBtn     = $('#auth-cancel-btn');
const actionsBar    = $('#explorer-actions');
const gameRoot      = $('#game-root');

window.__CURRENT_USER__ = window.__CURRENT_USER__ || null;

/* -------------------------------------------------------
   UI
------------------------------------------------------- */
function activateTab(name){
  const map  = { univers: $('#tab-univers'), explorer: $('#tab-explorer') };
  const btnU = $('#tab-univers-btn');
  const btnE = $('#tab-explorer-btn');

  Object.entries(map).forEach(([k, el]) => el?.classList.toggle('active', k === name));
  btnU?.classList.toggle('active', name === 'univers');
  btnE?.classList.toggle('active', name === 'explorer');

  try {
    (name==='univers'?videoUnivers:videoExplorer)?.play();
    (name==='univers'?videoExplorer:videoUnivers)?.pause();
  } catch {}
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function ensureBarsAndSlots(){
  ['univers','explorer'].forEach(name=>{
    const panel=document.getElementById(`tab-${name}`); if(!panel) return;
    const wrap=panel.querySelector('.tabs-wrap'); const nav=panel.querySelector('.tabs'); if(!wrap||!nav) return;
    let bar=wrap.querySelector('.tabs-bar');
    if(!bar){
      bar=document.createElement('div'); bar.className='tabs-bar';
      const u=wrap.querySelector('.tabs-underline'); wrap.insertBefore(bar,u||wrap.firstChild);
    }
    if(nav.parentElement!==bar) bar.appendChild(nav);
    if(!bar.querySelector('.user-slot')){
      const slot=document.createElement('div'); slot.className='user-slot'; slot.setAttribute('aria-live','polite');
      bar.insertBefore(slot,bar.firstChild);
    }
  });
}
function getUserSlots(){ return document.querySelectorAll('#tab-univers .user-slot, #tab-explorer .user-slot'); }

function ensureExplorerToolbar(){
  if(!actionsBar) return null;
  let toolbar = $('#explorer-toolbar', actionsBar);
  if (toolbar) return toolbar;
  toolbar = document.createElement('div');
  toolbar.id='explorer-toolbar';
  toolbar.style.cssText='width:100%;display:flex;gap:8px;align-items:center;justify-content:flex-start;margin:0 0 12px 0;';
  toolbar.innerHTML = `
    <button id="btn-save-online" class="btn">Sauvegarder en ligne</button>
    <button id="btn-load-online" class="btn secondary">Charger depuis la BDD</button>
    <span id="sync-msg" style="margin-left:8px;color:#6b7280"></span>
  `;
  actionsBar.appendChild(toolbar);
  return toolbar;
}
const showMsg=(m,ok=true)=>{
  const el=$('#sync-msg',actionsBar); if(!el) return;
  el.style.color=ok?'#16a34a':'#dc2626';
  el.textContent=m;
  setTimeout(()=>{el.textContent='';},4000);
};

/* -------------------------------------------------------
   Iframe jeu
------------------------------------------------------- */
function currentIframe(){ return $('#explorer-frame', gameRoot); }

// >>>> PATCH SÉCURITÉ postMessage (évite l'erreur "Cannot read properties of null")
function postToGame(msg){
  try {
    const ifr = currentIframe();
    const win = ifr?.contentWindow || (window.parent !== window ? window.parent : null);
    if (win && typeof win.postMessage === 'function') {
      win.postMessage(msg, '*');
      return true;
    }
  } catch(e){
    console.warn('postMessage skipped:', e);
  }
  return false;
}

function waitForGameReady(timeout = 4000){
  return new Promise(resolve=>{
    const iframe=currentIframe(); if(!iframe) return resolve(false);
    let done=false;
    const onMsg=(ev)=>{
      if(ev.data?.type==='GAME_READY'){
        done=true;
        window.removeEventListener('message',onMsg);
        resolve(true);
      }
    };
    window.addEventListener('message',onMsg);
    setTimeout(()=>{ if(!done){ window.removeEventListener('message',onMsg); resolve(false);} }, timeout);
  });
}

async function refreshGameIframe(force=false){
  if(!gameRoot) return;
  let iframe=currentIframe(); if(iframe && !force) return;

  ensureExplorerToolbar();
  gameRoot.innerHTML='';

  if(!window.__CURRENT_USER__){
    const ph=document.createElement('div');
    ph.innerHTML = `<div style="padding:24px;color:#fff;background:#0b0f14;border-radius:12px;min-height:120px;display:grid;place-items:center;">
      <div>Vous devez être connecté pour sauvegarder/charger en ligne.
      <br><br><button class="btn primary" id="open-auth-from-placeholder">Se connecter</button></div></div>`;
    gameRoot.appendChild(ph);
    ph.querySelector('#open-auth-from-placeholder')?.addEventListener('click',()=>authModal?.showModal());
    return;
  }

  iframe=document.createElement('iframe');
  iframe.id='explorer-frame';
  iframe.title='Biome Explorer';
  iframe.setAttribute('allow','fullscreen; gamepad; clipboard-read; clipboard-write; autoplay');
  iframe.style.cssText='border:0;width:100%;height:640px;display:block;border-radius:12px;background:#0b0f14;';
  gameRoot.appendChild(iframe);

  const uid = encodeURIComponent(String(window.__CURRENT_USER__?.id || 'guest'));
  iframe.src = `${BASE}/game/index.html?api=${encodeURIComponent(API_URL)}&uid=${uid}&ts=${Date.now()}`;

  // >>>> PATCH: envoie LOAD_FROM_SERVER de manière sûre
  // 1) si le jeu envoie GAME_READY => on poste proprement
  waitForGameReady(2000).then(()=>{
    postToGame({type:'LOAD_FROM_SERVER'});
  });
  // 2) fallback à l'événement load de l'iframe (au cas où)
  iframe.addEventListener('load', ()=>{
    postToGame({type:'LOAD_FROM_SERVER'});
  });
  // 3) ultime fallback timeout
  setTimeout(()=>postToGame({type:'LOAD_FROM_SERVER'}), 3000);
}

/* -------------------------------------------------------
   Boutons SAVE/LOAD -> messages simples à l’iframe
------------------------------------------------------- */
function wireToolbarActions(){
  if(!actionsBar) return; ensureExplorerToolbar();
  if(actionsBar.dataset.wired==='1') return; actionsBar.dataset.wired='1';

  $('#btn-save-online',actionsBar)?.addEventListener('click',()=>{
    if(!window.__CURRENT_USER__){ showMsg('Connectez-vous pour sauvegarder en ligne.',false); return; }
    let done=false;
    const on=(ev)=>{
      if(ev.data?.type==='SAVE_TO_SERVER_DONE'){
        done=true; window.removeEventListener('message',on);
        showMsg('Sauvegardé en ligne ✅');
      }
    };
    window.addEventListener('message',on);
    // >>>> PATCH: utilise la fonction sûre
    if(!postToGame({type:'SAVE_TO_SERVER'})){
      window.removeEventListener('message',on);
      showMsg('Jeu non prêt (réessayez)', false);
      return;
    }
    setTimeout(()=>{ if(!done){ window.removeEventListener('message',on); showMsg('Sauvegarde envoyée (vérifiez BDD)'); }}, 1500);
  });

  $('#btn-load-online',actionsBar)?.addEventListener('click',()=>{
    if(!window.__CURRENT_USER__){ showMsg('Connectez-vous pour charger depuis la BDD.',false); return; }
    let done=false;
    const on=(ev)=>{
      if(ev.data?.type==='IMPORT_STATE_DONE'){
        done=true; window.removeEventListener('message',on);
        showMsg('Sauvegarde chargée ✅');
      }
    };
    window.addEventListener('message',on);
    // >>>> PATCH: utilise la fonction sûre
    if(!postToGame({type:'LOAD_FROM_SERVER'})){
      window.removeEventListener('message',on);
      showMsg('Jeu non prêt (réessayez)', false);
      return;
    }
    setTimeout(()=>{ if(!done){ window.removeEventListener('message',on); showMsg('Chargement demandé (si vide, vérifier BDD).',false); }}, 1500);
  });
}

/* -------------------------------------------------------
   Tabs & sécurité
------------------------------------------------------- */
function setTab(name){
  if(name==='explorer' && !window.__CURRENT_USER__){ authModal?.showModal(); activateTab('univers'); return; }
  activateTab(name); ensureBarsAndSlots();
  if(name==='explorer' && window.__CURRENT_USER__){
    refreshGameIframe(true);
  }
}
document.addEventListener('click',(e)=>{
  const btn=e.target.closest('.tabs .tab'); if(!btn) return;
  e.preventDefault(); setTab(btn.dataset.tab);
});

/* -------------------------------------------------------
   Modaux & Auth (identiques à avant)
------------------------------------------------------- */
$$('[data-open="about"]').forEach(el=>el.addEventListener('click',()=>aboutModal.showModal()));
$$('[data-open="legal"]').forEach(el=>el.addEventListener('click',()=>legalModal.showModal()));
$$('[data-close="about"]').forEach(el=>el.addEventListener('click',()=>aboutModal.close()));
$$('[data-close="legal"]').forEach(el=>el.addEventListener('click',()=>legalModal.close()));

const authForm=authModal?.querySelector('form');
const loginBtn=authForm?.querySelector('button[value="login"]');
const registerBtn=authForm?.querySelector('button[value="register"]');

function fields(){ return {
  name:authForm?.querySelector('input[name="name"]')?.value.trim()||"",
  email:authForm?.querySelector('input[name="email"]')?.value.trim()||"",
  password:authForm?.querySelector('input[name="password"]')?.value||""
};}
async function callAuth(endpoint, body){
  const res=await fetch(`${BASE}/api/auth/${endpoint}`,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    credentials:'same-origin',
    body:JSON.stringify(body)
  });
  const txt=await res.text(); let json; try{ json=JSON.parse(txt);}catch{ json={ok:false,error:txt||'Réponse invalide'};}
  if(!res.ok) throw new Error(json.error||'Erreur réseau'); return json;
}
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function roleLabel(role){ return role==='explorer_master'?'ExplorerMaster': role==='admin'?'Admin':'Explorer'; }
function renderUserSlot(user){
  window.__CURRENT_USER__ = user || null; ensureBarsAndSlots();
  const slots=getUserSlots();
  slots.forEach(slot=>{
    if(!user){ slot.innerHTML=''; return; }
    slot.innerHTML=`<span class="id"><span class="hello neon">Welcome,</span><span class="role neon">${roleLabel(user.role)}</span><span class="name neon">${escapeHtml(user.name)}</span></span><button class="tab logout-btn">Déconnexion</button>`;
  });
  $$('#tab-univers .logout-btn, #tab-explorer .logout-btn').forEach(btn=>{
    btn.onclick=async()=>{
      try{
        await fetch(`${BASE}/api/auth/logout.php`,{method:'POST',credentials:'same-origin'});
        renderUserSlot(null); authModal?.close(); activateTab('univers');
        if(gameRoot) gameRoot.innerHTML='';
      }catch{ alert('Déconnexion impossible'); }
    };
  });
}

loginBtn?.addEventListener('click',async(e)=>{
  e.preventDefault();
  const {email,password}=fields();
  try{
    const r=await callAuth('login.php',{email,password});
    if(r.ok){ renderUserSlot(r.user); authModal.close(); activateTab('explorer'); await refreshGameIframe(true); }
    else alert(r.error||'Connexion impossible');
  } catch(err){ alert(err.message||'Connexion impossible'); }
});
registerBtn?.addEventListener('click',async(e)=>{
  e.preventDefault();
  const {name,email,password}=fields();
  try{
    const r=await callAuth('register.php',{name,email,password});
    if(r.ok){ renderUserSlot(r.user); authModal.close(); activateTab('explorer'); await refreshGameIframe(true); }
    else alert(r.error||'Inscription impossible');
  } catch(err){ alert(err.message||'Inscription impossible'); }
});
if(cancelBtn){
  cancelBtn.type='button';
  cancelBtn.addEventListener('click',()=>{ authModal?.close(); activateTab('univers'); });
}
authModal?.addEventListener('cancel',(e)=>{
  if(!window.__CURRENT_USER__){
    e.preventDefault(); authModal.close(); activateTab('univers');
  }
});
authModal?.addEventListener('close',()=>{
  const explorerActif=$('#tab-explorer')?.classList.contains('active');
  if(!window.__CURRENT_USER__ && explorerActif) activateTab('univers');
});

/* -------------------------------------------------------
   Init
------------------------------------------------------- */
ensureBarsAndSlots();
wireToolbarActions();
(async function initUser(){
  try{
    const r=await fetch(`${BASE}/api/auth/me.php?_=${Date.now()}`,{method:'GET',credentials:'same-origin'});
    const j=await r.json(); renderUserSlot(j.user||null);
    if(j.user){ await refreshGameIframe(true); }
  }catch{
    renderUserSlot(null);
  }
})();
