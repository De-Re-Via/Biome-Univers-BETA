// src/core/Board.js
// Grille hex pointy-top + sérialisation "items" {q,r,tileId}.
// Les placements restaurés sont "silencieux" (n'altèrent pas les stats).

import { store } from '../state/store.js';

const SQRT3 = Math.sqrt(3);

export default class Board {
  constructor(
    scene,
    {
      shape = 'hex',
      radius = 5,
      cols = 10,
      rows = 10,
      size = 44,
      showGrid = true,
      gridStroke = 0x3a455f,
      gridFill = 0x0f1626,
      gridFillAlt = 0x101a2b,
      gridAlpha = 0.9,
      fillAlpha = 0.35,
    } = {}
  ) {
    this.scene = scene;

    this.shape = shape;
    this.radius = radius;
    this.cols = cols;
    this.rows = rows;
    this.size = size;

    this.showGrid = showGrid;
    this.gridStroke = gridStroke;
    this.gridFill = gridFill;
    this.gridFillAlt = gridFillAlt;
    this.gridAlpha = gridAlpha;
    this.fillAlpha = fillAlpha;

    // "q,r" -> { q, r, sprite, tileId, gfx }
    this.cells = new Map();

    // calques
    this.container = scene.add.container(scene.scale.width / 2, scene.scale.height / 2);
    this.gridLayer = scene.add.container(0, 0);
    this.tileLayer = scene.add.container(0, 0);
    this.container.add([this.gridLayer, this.tileLayer]);
    this.container.setDepth(1);

    // bounding box non scalée (mise à jour au build)
    this._bounds = { minX: +Infinity, maxX: -Infinity, minY: +Infinity, maxY: -Infinity };

    this.#build();
    this.resize();
  }

  /* ===== Axial <-> Pixel (pointy-top) ===== */
  axialToPixel(q, r) {
    const x = this.size * (SQRT3 * q + (SQRT3 / 2) * r);
    const y = this.size * (3 / 2) * r;
    return { x, y };
  }
  key(q, r) { return `${q},${r}`; }

  /* ===== Build grid ===== */
  #build() {
    (this.shape === 'hex') ? this.#buildHexDisc() : this.#buildRect();
  }

  #buildHexDisc() {
    const R = this.radius;
    for (let r = -R; r <= R; r++) {
      const qMin = Math.max(-R, -r - R);
      const qMax = Math.min(R,  -r + R);
      for (let q = qMin; q <= qMax; q++) this.#addCell(q, r);
    }
  }

  #buildRect() {
    const q0 = -Math.floor((this.cols - 1) / 2);
    const r0 = -Math.floor((this.rows - 1) / 2);
    for (let r = 0; r < this.rows; r++) {
      for (let q = 0; q < this.cols; q++) this.#addCell(q0 + q, r0 + r);
    }
  }

  #addCell(q, r) {
    const { x, y } = this.axialToPixel(q, r);

    const gfx = this.showGrid ? this.#drawHexAt(x, y, q, r) : null;
    if (gfx) this.gridLayer.add(gfx);

    const hit = this.scene.add.circle(x, y, this.size * 0.95, 0x00ff00, 0);
    hit.setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.handlePlace(q, r));
    this.tileLayer.add(hit);

    this.cells.set(this.key(q, r), { q, r, sprite: null, tileId: null, gfx });

    // bounding box non scalée (point le plus extrême du hex)
    const halfW = (SQRT3 / 2) * this.size;
    const left   = x - halfW;
    const right  = x + halfW;
    const top    = y - this.size;
    const bottom = y + this.size;

    if (left   < this._bounds.minX) this._bounds.minX = left;
    if (right  > this._bounds.maxX) this._bounds.maxX = right;
    if (top    < this._bounds.minY) this._bounds.minY = top;
    if (bottom > this._bounds.maxY) this._bounds.maxY = bottom;
  }

  #drawHexAt(x, y, q, r) {
    const g = this.scene.add.graphics();
    g.setPosition(x, y);

    const fill = ((q + r) & 1) === 0 ? this.gridFill : this.gridFillAlt;
    g.lineStyle(1.5, this.gridStroke, this.gridAlpha);
    g.fillStyle(fill, this.fillAlpha);

    const pts = this.#hexPoints(this.size);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 6; i++) g.lineTo(pts[i].x, pts[i].y);
    g.closePath();
    g.fillPath();
    g.strokePath();

    return g;
  }

  #hexPoints(size) {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 180) * (60 * i - 30); // -30° => pointy-top
      pts.push({ x: size * Math.cos(angle), y: size * Math.sin(angle) });
    }
    return pts;
  }

  /* ===== Layout & fit ===== */
  resize() {
    this.container.setPosition(this.scene.scale.width / 2, this.scene.scale.height / 2);
    this.#fitToScene();
  }
  #fitToScene() {
    const b = this._bounds; if (!isFinite(b.minX)) return;
    const boardW = b.maxX - b.minX;
    const boardH = b.maxY - b.minY;
    const availW = this.scene.scale.width;
    const availH = this.scene.scale.height;
    const margin = 16;

    const s = Math.min((availW - margin * 2) / boardW, (availH - margin * 2) / boardH);
    const scale = Math.max(0.1, Math.min(1.5, s));
    this.container.setScale(scale);
  }

  /* ===== Interaction ===== */
  handlePlace(q, r) {
    const t = store.getSelectedTile?.();
    if (!t) return;
    const tex = t.textureKey || t.texture;
    this.place(q, r, t.id, tex);
  }

  // Placement "joueur" (avec effets)
  place(q, r, tileId, textureKey) {
    this.#placeInternal(q, r, tileId, textureKey, { silent: false });
  }
  // Placement "silencieux" (pour restauration)
  placeSilent(q, r, tileId, textureKey) {
    this.#placeInternal(q, r, tileId, textureKey, { silent: true });
  }

  #placeInternal(q, r, tileId, textureKey, { silent }) {
    const k = this.key(q, r);
    const cell = this.cells.get(k);
    if (!cell) return;

    if (cell.sprite) { cell.sprite.destroy(); cell.sprite = null; }

    const { x, y } = this.axialToPixel(q, r);
    const s = this.scene.add.image(x, y, textureKey).setOrigin(0.5);
    s.setScale((this.size * 1.75) / Math.max(s.width, s.height));
    this.tileLayer.add(s);

    if (!silent) {
      this.scene.tweens.add({ targets: s, scale: s.scale * 1.06, duration: 90, yoyo: true });
    }

    cell.sprite = s;
    cell.tileId = tileId;

    if (!silent) {
      store.applyTileEffects?.(tileId);
      store.requestAutosave?.();
      document.dispatchEvent(new Event('tile-placed'));
    }
  }

  clearAll() {
    for (const c of this.cells.values()) {
      if (c.sprite) { c.sprite.destroy(); c.sprite = null; }
      c.tileId = null;
    }
  }

  /* ===== Sérialisation ===== */
  toJSON() {
    const items = [];
    for (const c of this.cells.values()) {
      if (c.tileId) items.push({ q: c.q, r: c.r, tileId: c.tileId });
    }
    return {
      shape: this.shape, radius: this.radius, cols: this.cols, rows: this.rows, size: this.size,
      items
    };
  }

  fromJSON(data, atlas) {
    this.clearAll();
    const items = Array.isArray(data?.items) ? data.items : [];
    for (const it of items) {
      const def = atlas?.[it.tileId];
      const tex = def?.textureKey || def?.texture || it.textureKey || it.texture;
      if (!tex) continue;
      this.placeSilent(it.q, it.r, it.tileId, tex);
    }
    if (typeof this.render === 'function') this.render();
  }
}
