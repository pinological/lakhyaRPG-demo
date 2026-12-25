// The glow round fire and lamps for the light build. three's own bloom draws twelve pictures one after another for it, and a phone pays for every
// change of picture. This one draws five small ones: the bright spots at an eighth of the size, twice shrunk by four, then spread back up.
import { HalfFloatType, NodeMaterial, NodeUpdateType, QuadMesh, RenderTarget, RendererUtils, TempNode, Vector2 } from 'three/webgpu';
import { float, luminance, nodeObject, passTexture, safeHalfFloat, smoothstep, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
const quad = new QuadMesh(), size = new Vector2(); let state;
const target = (name) => { const t = new RenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType }); t.texture.name = `Glow ${name}`; t.texture.generateMipmaps = false; return t; };
// how much the near, the middle and the wide spread give: the same shares as the bloom it stands in for
const NEAR = .52, MIDDLE = 1.16, WIDE = 1.32;
class GlowNode extends TempNode {
  static get type() { return 'GlowNode'; }
  constructor(input, strength, threshold) {
    super('vec4'); this.source = input; this.strength = strength; this.threshold = threshold; this.updateBeforeType = NodeUpdateType.FRAME;
    this.pics = { bright: target('bright'), small: target('small'), tiny: target('tiny'), mid: target('middle'), out: target('out') }; this.steps = { full: uniform(new Vector2()), bright: uniform(new Vector2()), small: uniform(new Vector2()), tiny: uniform(new Vector2()) };
    this.result = passTexture(this, this.pics.out.texture); this.jobs = null;
  }
  getTextureNode() { return this.result; }
  setSize(w, h) { let k = 8; const f = (t, p) => { const a = Math.max(1, Math.round(w / k)), b = Math.max(1, Math.round(h / k)); for (const q of t) this.pics[q].setSize(a, b); p.value.set(1 / a, 1 / b); k *= 4; }; this.steps.full.value.set(1 / w, 1 / h); f(['bright', 'out'], this.steps.bright); f(['small', 'mid'], this.steps.small); f(['tiny'], this.steps.tiny); }
  updateBefore({ renderer }) {
    if (!this.jobs) return; state = RendererUtils.resetRendererState(renderer, state); renderer.getDrawingBufferSize(size); this.setSize(size.width, size.height);
    for (const [to, m] of this.jobs) { renderer.setRenderTarget(this.pics[to]); quad.material = m; quad.name = m.name; quad.render(renderer); } RendererUtils.restoreRendererState(renderer, state);
  }
  setup() {
    if (this.jobs) return this.result; const { steps: px, pics: t } = this, u = uv();
    const soft = (tex, p, r) => { const s = (x, y) => texture(tex.texture, u.add(p.mul(vec2(x * r, y * r)))).rgb; return s(0, 0).mul(.25).add(s(1, 0).add(s(-1, 0)).add(s(0, 1)).add(s(0, -1)).mul(.125)).add(s(1, 1).add(s(-1, 1)).add(s(1, -1)).add(s(-1, -1)).mul(.0625)); };
    const pick = (x, y) => { const c = safeHalfFloat(this.source.sample(u.add(px.full.mul(vec2(x, y))))).rgb; return c.mul(smoothstep(this.threshold, this.threshold + .01, luminance(c))); };
    const job = (to, node) => { const m = new NodeMaterial(); m.name = `Glow ${to}`; m.fragmentNode = vec4(node, 1); return [to, m]; };
    this.jobs = [job('bright', pick(-2, -2).add(pick(2, -2)).add(pick(-2, 2)).add(pick(2, 2)).mul(.25)), job('small', soft(t.bright, px.bright, 2)), job('tiny', soft(t.small, px.small, 2)),
      job('mid', soft(t.small, px.small, 1).mul(MIDDLE).add(soft(t.tiny, px.tiny, 1).mul(WIDE))), job('out', soft(t.bright, px.bright, 1).mul(NEAR).add(soft(t.mid, px.small, 1)).mul(float(this.strength)))];
    return this.result;
  }
  dispose() { super.dispose(); for (const k in this.pics) this.pics[k].dispose(); this.jobs?.forEach(([, m]) => m.dispose()); this.jobs = null; }
}
export const softGlow = (input, strength, threshold) => new GlowNode(nodeObject(input), strength, threshold);
