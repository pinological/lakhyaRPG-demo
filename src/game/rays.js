// Rays of light round the sun and the moon. The bright sky beside them is copied into a picture an eighth of the size and smeared away from them
// twice, eight samples each time: the second step just reaches across what the first has already blurred, so sixty-four show and no bands. Roofs and trees leave dark gaps, and those gaps are the rays. Nothing is drawn while
// the sun is behind the camera or the weather is bad.
import { HalfFloatType, NodeMaterial, NodeUpdateType, QuadMesh, RenderTarget, RendererUtils, TempNode, Vector2, Vector3 } from 'three/webgpu';
import { float, luminance, nodeObject, passTexture, safeHalfFloat, smoothstep, uniform, uv, vec2, vec3, vec4, texture } from 'three/tsl';
import { env } from './env.js';
export const warming = { on: false }; // on the loading screen they are drawn once wherever the sun is, so their shaders are ready
const quad = new QuadMesh(), size = new Vector2(), at = new Vector3(), look = new Vector3(); let state;
const target = (name) => { const t = new RenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType }); t.texture.name = `Rays ${name}`; t.texture.generateMipmaps = false; return t; };
class RayNode extends TempNode {
  static get type() { return 'RayNode'; }
  constructor(input, camera) { super('vec4'); this.source = input; this.camera = camera; this.updateBeforeType = NodeUpdateType.FRAME; this.pics = { sky: target('sky'), a: target('near'), out: target('far') }; this.sun = uniform(new Vector2(.5, .5)); this.wide = uniform(1); this.k = uniform(0); this.result = passTexture(this, this.pics.out.texture); this.jobs = null; }
  getTextureNode() { return this.result; }
  updateBefore({ renderer }) {
    if (!this.jobs) return; const c = this.camera, d = c.getWorldDirection(look).dot(env.key.value); at.copy(env.key.value).multiplyScalar(100).add(c.position).project(c); const out = Math.max(Math.abs(at.x), Math.abs(at.y));
    const day = env.day.value, k = warming.on ? 1 : d < .05 ? 0 : Math.max(0, Math.min(1, (2.1 - out) / 1.1)) * (1 - env.storm.value) * (day > .5 ? .55 + env.dusk.value * .75 : .5); if (!k && !this.k.value) return; // once more after the last one, to wipe it clean
    this.k.value = k; this.sun.value.set(at.x * .5 + .5, .5 - at.y * .5); this.wide.value = c.aspect; state = RendererUtils.resetRendererState(renderer, state); renderer.getDrawingBufferSize(size); const w = Math.max(1, Math.round(size.width / 8)), h = Math.max(1, Math.round(size.height / 8));
    for (const [to, m] of this.jobs) { this.pics[to].setSize(w, h); renderer.setRenderTarget(this.pics[to]); quad.material = m; quad.name = m.name; quad.render(renderer); } RendererUtils.restoreRendererState(renderer, state);
  }
  setup() {
    if (this.jobs) return this.result; const u = uv(), to = this.sun.sub(u), near = to.mul(vec2(this.wide, 1)).length();
    const c = safeHalfFloat(this.source.sample(u)).rgb, l = luminance(c), sky = c.div(l.max(.001)).mul(smoothstep(.22, .9, l).mul(l.min(2.2))).mul(smoothstep(.75, .05, near));
    const smear = (t, step) => { let s = vec3(0); for (let i = 0; i < 8; i++) s = s.add(texture(t.texture, u.add(to.mul(float((i + .5) * step)))).rgb.mul(1 - i * .055)); return s.div(8); };
    const job = (n, node) => { const m = new NodeMaterial(); m.name = `Rays ${n}`; m.fragmentNode = vec4(node, 1); return [n, m]; };
    this.jobs = [job('sky', sky), job('a', smear(this.pics.sky, .014)), job('out', smear(this.pics.a, .1).mul(this.k).mul(.44).mul(smoothstep(1.35, .1, near)))]; return this.result;
  }
  dispose() { super.dispose(); for (const k in this.pics) this.pics[k].dispose(); this.jobs?.forEach(([, m]) => m.dispose()); this.jobs = null; }
}
export const rays = (input, camera) => new RayNode(nodeObject(input), camera);
