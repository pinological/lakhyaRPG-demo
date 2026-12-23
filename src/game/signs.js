// Things that have to be found at a glance: health lying in the square, and the mark over a spirit that is pulling a house down.
import * as THREE from 'three/webgpu';
const draw = (paint) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); paint(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const disc = (x, fill, ring) => { x.beginPath(); x.arc(64, 64, 52, 0, 6.2832); x.fillStyle = fill; x.fill(); x.lineWidth = 9; x.strokeStyle = ring; x.stroke(); };
const ART = {
  health: (x) => { disc(x, '#0d3b1cee', '#8dffac'); x.fillStyle = '#eafff0'; x.fillRect(52, 30, 24, 68); x.fillRect(30, 52, 68, 24); },
  raid: (x) => { disc(x, '#7d0e06f2', '#ffd27a'); x.fillStyle = '#fff3dc'; x.beginPath(); x.moveTo(64, 28); x.lineTo(98, 58); x.lineTo(86, 58); x.lineTo(86, 90); x.lineTo(42, 90); x.lineTo(42, 58); x.lineTo(30, 58); x.closePath(); x.fill(); x.fillStyle = '#7d0e06'; x.fillRect(59, 52, 10, 20); x.fillRect(59, 77, 10, 9); },
};
export class Signs {
  constructor(scene) { this.pools = {}; for (const k in ART) { const m = new THREE.SpriteMaterial({ map: draw(ART[k]), depthTest: k !== 'raid', depthWrite: false, transparent: true, fog: false, toneMapped: false }); this.pools[k] = Array.from({ length: k === 'raid' ? 13 : 3 }, () => { const s = new THREE.Sprite(m); s.visible = false; s.renderOrder = 20; scene.add(s); return s; }); } }
  begin() { this.n = { health: 0, raid: 0 }; }
  put(k, x, y, z, size) { const s = this.pools[k][this.n[k]++]; if (!s) return; s.visible = true; s.position.set(x, y, z); s.scale.setScalar(size); }
  end() { for (const k in this.pools) for (let i = this.n[k]; i < this.pools[k].length; i++) this.pools[k][i].visible = false; }
  warm(on) { this.begin(); if (on) { this.put('health', 0, 1.5, 2, .5); this.put('raid', .5, 1.5, 2, .5); } this.end(); }
}
