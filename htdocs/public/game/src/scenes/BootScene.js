// src/scenes/BootScene.js
// Boot minimal : pas de reprise locale, on lance directement GameScene.

import tiles from '../data/tiles.js';

export default class BootScene extends Phaser.Scene {
  constructor() { super('BootScene'); }

  preload() {
    // charge les textures nécessaires au premier rendu
    tiles.forEach(t => this.load.image(t.texture, `assets/tiles/${t.texture}.png`));
  }

  create() {
    this.scene.start('GameScene');
  }
}
