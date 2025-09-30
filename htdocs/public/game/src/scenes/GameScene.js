// --- game/src/scenes/GameScene.js ---
import Board from '../core/Board.js';
import tiles from '../data/tiles.js';
import QuestManager from '../quests/QuestManager.js';
import Tutorial from '../ui/Tutorial.js';
import CycleFX from '../ui/CycleFX.js';
import { store } from '../state/store.js';

const qp = (k)=>{ try{ return new URLSearchParams(location.search).get(k);}catch{ return null;} };
const API_URL = qp('api') || '/public/biome.php';
const UID_OVERRIDE = qp('i');

const clamp = v => Math.max(0, Math.min(100, Math.round(+v || 0)));
const normAxes = a => ({
  energy: clamp(a?.energy), biodiv: clamp(a?.biodiv), food: clamp(a?.food),
  social: clamp(a?.social), resilience: clamp(a?.resilience), tech: clamp(a?.tech)
});
const sameAxes = (a,b)=> a&&b && a.energy===b.energy && a.biodiv===b.biodiv && a.food===b.food &&
                              a.social===b.social && a.resilience===b.resilience && a.tech===b.tech;

async function fetchJson(url, opts={}, tries=2){
  let last;
  for(let i=0;i<tries;i++){
    try{
      const r = await fetch(url, { credentials:'include', cache:'no-store', ...opts });
      const t = await r.text();
      let j; try{ j = JSON.parse(t); }catch{ j = { ok:false, error:t }; }
      if(!r.ok) throw new Error(j.error || `HTTP_${r.status}`);
      return j;
    }catch(e){ last = e; await new Promise(res => setTimeout(res, 180*(i+1))); }
  }
  throw last;
}

export default class GameScene extends Phaser.Scene {
  constructor(){
    super('GameScene');
    this._axesWanted = null;
    this._import = null;
    this._onParentMessageBound = null;
  }

  beginImport(){ if(this._import) return;
    const backup = { setAxes:store.setAxes?.bind(store), applyTileEffects:store.applyTileEffects?.bind(store), emit:store.emit?.bind(store) };
    store.setAxes=()=>{}; store.applyTileEffects=()=>{};
    this._import = { backup };
  }
  endImport(){ const b=this._import?.backup; if(!b) return;
    if(b.setAxes) store.setAxes=b.setAxes; else delete store.setAxes;
    if(b.applyTileEffects) store.applyTileEffects=b.applyTileEffects; else delete store.applyTileEffects;
    if(b.emit) store.emit=b.emit; this._import=null;
  }

  _ensureTilePanel(){
    let host = document.querySelector('#tile-info, [data-tile-panel], .tile-inspector, .hud-right .content');
    if (!host){
      host = document.createElement('div');
      host.id = 'tile-info';
      Object.assign(host.style,{
        position:'absolute', right:'24px', top:'120px', width:'340px',
        background:'rgba(10,16,32,.75)', color:'#fff', padding:'16px',
        borderRadius:'12px', backdropFilter:'blur(3px)', zIndex: 10, pointerEvents:'auto'
      });
      document.body.appendChild(host);
    }
    this._tilePanel = host;
    if (!host.dataset.ready){
      host.innerHTML = '<h3 style="margin:0 0 8px">Sélectionne une tuile</h3><div class="tile-body" style="font-size:14px;opacity:.9"></div>';
      host.dataset.ready = '1';
    }
  }
  _renderTileDetails(tile){
    if (!tile) return;
    this._ensureTilePanel();
    const body = this._tilePanel.querySelector('.tile-body');
    const def = tiles.find(t => t.id === tile.type) || {};
    const num = (n)=>Math.round((+n||0)*100)/100;
    body.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:6px">
        <div style="width:56px;height:56px;border-radius:12px;background:#0f1a2b;display:flex;align-items:center;justify-content:center;">
          <span style="font-weight:700">${(def?.icon || '⎔')}</span>
        </div>
        <div>
          <div style="font-weight:700;font-size:16px">${def?.name || tile.name || 'Tuile'}</div>
          <div style="opacity:.7;font-size:12px">${def?.category || ''}</div>
        </div>
      </div>
      <ul style="list-style:none;padding:0;margin:8px 0 0;line-height:1.6">
        <li>energy: ${num(tile.stats?.energy ?? tile.energy)}</li>
        <li>biodiv: ${num(tile.stats?.biodiv ?? tile.biodiv)}</li>
        <li>food: ${num(tile.stats?.food ?? tile.food)}</li>
        <li>social: ${num(tile.stats?.social ?? tile.social)}</li>
        <li>resilience: ${num(tile.stats?.resilience ?? tile.resilience)}</li>
        <li>tech: ${num(tile.stats?.tech ?? tile.tech)}</li>
      </ul>
    `;
    const titleEl = this._tilePanel.querySelector('h3');
    if (titleEl) titleEl.textContent = def?.name || tile.name || 'Tuile';
  }
  _wireTileSelection(){
    if (this.board?.events?.on) {
      this.board.events.on('tile:selected', (tile)=> this._renderTileDetails(tile));
    }
    if (this.input?.on) {
      this.input.on('gameobjectdown', (_p,obj)=>{
        const tile = obj?.tile || (obj?.data?.get ? obj.data.get('tile') : null);
        if (tile) this._renderTileDetails(tile);
      });
      this.input.on('pointerdown', (p)=>{
        try{
          const t = this.board?.pickAt?.(p.worldX ?? p.x, p.worldY ?? p.y)
                || this.board?.getTileAtWorld?.(p.worldX ?? p.x, p.worldY ?? p.y);
          if (t) this._renderTileDetails(t);
        }catch{}
      });
    }
  }

  async _showNotifications(list){
    if (!Array.isArray(list) || !list.length) return;
    for (const n of list) {
      const d = n.deltas || {};
      const lines = [
        n.title || 'Événement',
        n.message || '',
        '',
        'Impacts :',
        `• Énergie ${d.energy>=0?'+':''}${d.energy||0}`,
        `• Biodiversité ${d.biodiv>=0?'+':''}${d.biodiv||0}`,
        `• Production ${d.food>=0?'+':''}${d.food||0}`,
        `• Cohésion ${d.social>=0?'+':''}${d.social||0}`,
        `• Résilience ${d.resilience>=0?'+':''}${d.resilience||0}`,
        `• Technologie ${d.tech>=0?'+':''}${d.tech||0}`
      ];
      alert(lines.join('\n'));
    }
  }

  async create(){
    this.board = new Board(this,{
      shape:'hex', radius:5, size:44, showGrid:true,
      gridStroke:0x3a455f, gridFill:0x0f1626, gridFillAlt:0x101a2b,
      gridAlpha:0.9, fillAlpha:0.35
    });

    this._ensureTilePanel();
    this._wireTileSelection();

    this.qm = new QuestManager(this);
    this.fx = new CycleFX(this);
    new Tutorial().startIfNeeded();

    document.addEventListener('request-end-cycle', async ()=>{
      await this.fx.showIntercycleInfo();
      this.fx.resetCycleDelta(); this.fx.attachDeltaListener();
      await this.qm.runCycle();  this.fx.detachDeltaListener();
      await this.fx.showSummary(this.fx.getCycleDelta());
      store?.nextCycle?.();
    });

    // Pont parent <-> jeu
    this._onParentMessageBound = async (ev) => {
      const data = ev?.data || {};
      if (!data.type) return;
      try {
        if (data.type === 'LOAD_FROM_SERVER') {
          await this.loadFromServer().catch(()=>{});
          try { window.parent?.postMessage({ type:'IMPORT_STATE_DONE' }, '*'); } catch {}
        } else if (data.type === 'SAVE_TO_SERVER') {
          await this.saveToServer().catch(()=>{});
          try { window.parent?.postMessage({ type:'SAVE_TO_SERVER_DONE' }, '*'); } catch {}
        }
      } catch {}
    };
    window.addEventListener('message', this._onParentMessageBound);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('message', this._onParentMessageBound);
    });
    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      window.removeEventListener('message', this._onParentMessageBound);
    });

    await this.loadFromServer().catch(()=>{});

    this.scale.on('resize', ()=>this.board.resize?.());
    setTimeout(()=>{ try{ window.parent?.postMessage({type:'GAME_READY'},'*'); }catch{} },0);
  }

  async loadFromServer(){
    this.beginImport();
    try{
      const url = `${API_URL}?_=${Date.now()}${UID_OVERRIDE?`&i=${encodeURIComponent(UID_OVERRIDE)}`:''}`;
      const j = await fetchJson(url, { method:'GET' }, 2);

      if (Array.isArray(j?.notifications) && j.notifications.length) {
        await this._showNotifications(j.notifications);
      }

      if(j?.ok && j.state){ this.applyStateToGame(j.state); return true; }
      return false;
    } finally { this.time.delayedCall(200, ()=>this.endImport(), [], this); }
  }

  async saveToServer(){
    const payload = this.getCurrentState();
    // >>> AJOUT CRITIQUE : on passe aussi ?i= sur le POST pour que le serveur sache quel user (si session absente)
    const postUrl = `${API_URL}${UID_OVERRIDE?`${API_URL.includes('?')?'&':'?'}i=${encodeURIComponent(UID_OVERRIDE)}`:''}`;
    const j = await fetchJson(postUrl, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify(payload||{})
    }, 2);
    return !!j?.ok;
  }

  getCurrentState(){
    const a = store?.axes || {};
    const boardJson = (this.board && typeof this.board.toJSON==='function') ? this.board.toJSON() : null;
    const cycle = (typeof store?.getCycle==='function') ? store.getCycle() : (store?.cycle ?? 1);
    return { axes:{
      energy: clamp(a.energy ?? 50), biodiv: clamp(a.biodiv ?? 50), food: clamp(a.food ?? 50),
      social: clamp(a.social ?? 50), resilience: clamp(a.resilience ?? 50), tech: clamp(a.tech ?? 50),
    }, board: boardJson, cycle, version:1 };
  }

  _applyAxesExactly(a){
    if(!a) return;
    this._axesWanted = { ...a };
    if (typeof store?.setAxes === 'function') store.setAxes(this._axesWanted);
    else store.axes = { ...this._axesWanted };
    Object.assign(store, this._axesWanted);
    store.emit?.();

    const enforce = ()=>{
      const cur = store?.axes || {};
      if (!sameAxes(cur, this._axesWanted)) {
        if (typeof store?.setAxes === 'function') store.setAxes(this._axesWanted);
        else store.axes = { ...this._axesWanted };
        Object.assign(store, this._axesWanted);
        store.emit?.();
      }
    };
    this.time.delayedCall(80,enforce,[],this);
    this.time.delayedCall(300,enforce,[],this);
    this.time.delayedCall(900,enforce,[],this);
  }

  applyStateToGame(state){
    if(!state) return;
    if (state.board && typeof this.board?.fromJSON==='function') {
      let payload = state.board;
      if (typeof payload === 'string') { try { payload = JSON.parse(payload); } catch {} }
      const atlas = Object.fromEntries(tiles.map(t => [t.id, {...t, textureKey:(t.textureKey||t.texture)}]));
      this.board.fromJSON(payload, atlas);
    }
    this._applyAxesExactly( normAxes(state.axes || state) );
    const c = Number.isFinite(+state.cycle) ? +state.cycle : 1;
    if (typeof store?.setCycle === 'function') store.setCycle(c); else store.cycle = c;
    store.emit?.();
  }
}
