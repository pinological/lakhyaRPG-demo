// A quarter-second test of this device, run behind the opening film before anything of the game is loaded, so the town is built once, at the right level (src/game/env.js reads the result).
// cpu: ms of processor for a set amount of work and drawing orders. gpu: ms of graphics card for a million costly pixels. The best of several tries counts: a busy moment only ever makes a device look slower.
const VS = '#version 300 es\nuniform vec4 b;out vec2 u;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;u=p;gl_Position=vec4(p*b.z+b.xy,0,1);}';
const FS = '#version 300 es\nprecision highp float;in vec2 u;out vec4 o;uniform sampler2D t;uniform vec4 b;void main(){vec3 c=vec3(b.w);vec2 q=u;for(int i=0;i<12;i++){c+=texture(t,q).rgb;q=q*1.31+c.xy*.17;c=normalize(c+vec3(.1,.2,.3))*sqrt(c.x+1.);}o=vec4(c*.3,1);}';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export async function bench() {
  const KEY = 'lakhya.bench'; let was = null; try { was = JSON.parse(localStorage.getItem(KEY)); } catch {}
  try {
    const c = document.createElement('canvas'); c.width = c.height = 512; const gl = c.getContext('webgl2', { powerPreference: 'high-performance', antialias: false, depth: false }); if (!gl) return;
    const P = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(P, h); } gl.linkProgram(P); gl.useProgram(P); const at = gl.getUniformLocation(P, 'b'), px = new Uint8Array(4), done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t = new Uint8Array(256 * 256 * 4).map((_, i) => (Math.imul(i + 1, 2654435761) >>> 24)); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, t); gl.generateMipmap(gl.TEXTURE_2D);
    const buf = gl.createBuffer(), room = new Float32Array(16), M = Array.from({ length: 400 }, (_, i) => ({ m: Float32Array.from({ length: 16 }, (_, j) => Math.sin(i + j)), k: i })); gl.bindBuffer(gl.UNIFORM_BUFFER, buf); gl.bufferData(gl.UNIFORM_BUFFER, 64, gl.DYNAMIC_DRAW);
    const fill = (n) => { const a = performance.now(); for (let i = 0; i < n; i++) { gl.uniform4f(at, 0, 0, 1, i * .01); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } done(); return performance.now() - a; };
    // what one picture asks of the processor: a matrix for each of 400 things, a small upload and a drawing order
    const work = () => { const a = performance.now(); for (const q of M) { for (let r = 0; r < 6; r++) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += q.m[i * 4 + k] * M[(q.k + r) % 400].m[k * 4 + j]; room[i * 4 + j] = s; } gl.bufferSubData(gl.UNIFORM_BUFFER, 0, room); gl.uniform4f(at, 0, 0, .002, .1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } return performance.now() - a; }, works = () => { let s = 0; for (let i = 0; i < 4; i++) s += work(); return s / 4; }; /* four at a time: some browsers only count whole ms */
    fill(1); const t0 = performance.now(); let n = 2, g = fill(n); while (g < 12 && n < 512) { n *= 2; g = fill(n); } let gpu = g / n, cpu = 1e9;
    for (let i = 0; i < 12 && (i < 3 || performance.now() - t0 < 450); i++) { if (i % 4 === 3) gpu = Math.min(gpu, fill(n) / n); cpu = Math.min(cpu, works()); done(); await wait(8); }
    gpu *= 1e6 / 512 / 512; const e = gl.getExtension('WEBGL_debug_renderer_info'); /* drawing done by the processor */ const soft = /swiftshader|llvmpipe|software|basic render/i.test(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''); gl.getExtension('WEBGL_lose_context')?.loseContext();
    localStorage.setItem(KEY, JSON.stringify({ cpu: Math.min(cpu, was?.cpu || 1e9), gpu: Math.min(gpu, was?.gpu || 1e9), soft })); performance.mark('lakhey:bench');
  } catch (e) { console.warn('speed test skipped', e); }
}
