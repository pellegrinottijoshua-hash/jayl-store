// JAYL — motore della maglia 3D. Una sola forma (maglia.bin, cucita e simulata in Blender), tante maglie leggere.
// Il tessuto risponde dal vivo: 24 forme base mosse da un modello ricavato dalla simulazione (q' = A q + B dq + C u).
import * as THREE from './vendor/three.module.min.js';
export { THREE };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const FABRIC = {
  white:'#ECEDEE', natural:'#D9CFB8', sand:'#C2B08D', daisy:'#DDBF49', gold:'#C98F2E', azalea:'#D287B0', 'light-blue':'#97B4D1', 'carolina-blue':'#6A92C4',
  royal:'#2B4A92', 'heather-royal':'#4A5F9E', navy:'#22273A', 'heather-navy':'#3A3F52', black:'#29292B', purple:'#48346F', red:'#AC2329', 'cardinal-red':'#7F1F2A',
  maroon:'#55202A', 'heather-maroon':'#653843', 'heather-red':'#A9464C', 'military-green':'#4D5339', 'irish-green':'#2C7F49', 'rs-sport-grey':'#A3A39E', 'graphite-heather':'#58585C',
};
export const fabricFor = (id) => FABRIC[id] || '#8E8C88';
const HZ = 30, DT = 1 / HZ, TIPI = { int16:Int16Array, int8:Int8Array, uint8:Uint8Array, uint16:Uint16Array };

/* ── forma ── */
async function caricaForma(base) {
  const [info, buf] = await Promise.all([fetch(base + 'maglia.json').then((r) => r.json()), fetch(base + 'maglia.bin').then((r) => r.arrayBuffer())]);
  const leggi = (n) => { const s = info.schema[n]; return [new TIPI[s.t](buf, s.off, s.n), s]; };
  const f = (n, max) => { const [a, s] = leggi(n), o = new Float32Array(a.length), k = (s.s ?? 1) / max; for (let i = 0; i < o.length; i++) o[i] = a[i] * k; return o; };
  const K = info.K, g = new THREE.BufferGeometry(), A = (a, c) => new THREE.BufferAttribute(a, c);
  g.setAttribute('position', A(f('pos', 32767), 3)); g.setAttribute('normal', A(f('nor', 127), 3));
  g.setAttribute('cm', A(f('uv', 32767), 2)); g.setAttribute('bordo', A(f('bordo', 32767), 4)); g.setAttribute('ombra', A(f('ao', 255), 2));
  g.setAttribute('pezzo', A(Float32Array.from(leggi('pezzo')[0]), 1)); g.setIndex(A(leggi('idx')[0], 1));
  const dp = [], dn = [];
  for (let k = 0; k < K; k++) { dp.push(f('dp' + k, info.schema['dp' + k].t === 'int16' ? 32767 : 127)); dn.push(f('dn' + k, 127)); }
  g.morphAttributes.position = dp.map((a) => A(a, 3)); g.morphAttributes.normal = dn.map((a) => A(a, 3)); g.morphTargetsRelative = true;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -.35, 0), .75); g.boundingBox = new THREE.Box3(new THREE.Vector3(-.45, -.8, -.4), new THREE.Vector3(.45, .1, .4));
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', A(f('gpos', 32767), 3)); gg.setIndex(A(leggi('gidx')[0], 1)); gg.computeVertexNormals();
  return { info, K, geo:g, dp, gruccia:gg, M:Float32Array.from(info.din.flat()), NC:info.din[0].length, umax:info.umax, sigma2:info.sigma.map((s) => s * s) };
}

/* ── maglia di cotone vista da vicino: colonne di V (jersey). RG = pendenza, B = altezza ── */
function trama() {
  const n = 256, col = 8, rig = 10, H = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x / n * col) % 1, a = Math.abs(u - .5) * 2, v = ((y / n * rig) + a * .85) % 1;           // ogni punto e' una V
    H[y * n + x] = Math.pow(Math.sin(Math.PI * v), .7) * (1 - .75 * Math.pow(Math.abs(a - .5) * 2, 3)) * (.9 + .1 * Math.sin(x * 12.9898 + y * 78.233));
  }
  const c = document.createElement('canvas'); c.width = c.height = n; const cx = c.getContext('2d'), im = cx.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const h = (a, b) => H[((b + n) % n) * n + (a + n) % n], i = (y * n + x) * 4;
    im.data[i] = clamp(128 + (h(x - 1, y) - h(x + 1, y)) * 190, 0, 255); im.data[i + 1] = clamp(128 + (h(x, y - 1) - h(x, y + 1)) * 190, 0, 255); im.data[i + 2] = h(x, y) * 255; im.data[i + 3] = 255;
  }
  cx.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t;
}

const VERT = `attribute vec2 cm; attribute vec4 bordo; attribute vec2 ombra; attribute float pezzo; uniform float uAlza;
varying vec2 vCm; varying vec4 vBd; varying vec2 vOm; varying float vPz;\n`;
const FRAG = `varying vec2 vCm; varying vec4 vBd; varying vec2 vOm; varying float vPz;
uniform sampler2D uTrama, uDav, uDie, uEti; uniform vec2 uHa; uniform vec4 uArea; uniform vec3 uCol2, uEtiCol; uniform vec4 uEtiR; uniform float uTinta, uStampa, uHaEti;
float rumore(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(12.9,78.2)),dot(i+vec2(1,0),vec2(12.9,78.2)),dot(i+vec2(0,1),vec2(12.9,78.2)),dot(i+vec2(1,1),vec2(12.9,78.2))))*43758.5); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
float riga(float d, float c, float w){ float fw=max(fwidth(d),1e-4); return clamp((w-abs(d-c))/fw+.5,0.,1.)*min(1.,w*2./fw+.25); }
vec4 stampaA(vec2 vCm){
  float die = step(.5, vPz), corpo = step(vPz, 1.5);
  vec2 p = vec2(mix(vCm.x, -vCm.x, die)/uArea.x+.5, 1.-(vCm.y-mix(uArea.z,uArea.w,die))/uArea.y), q = clamp(p,0.,1.);
  vec4 a = texture2D(uDav,q), b = texture2D(uDie,q); vec4 c = mix(a,b,die); float in_ = step(0.,p.x)*step(p.x,1.)*step(0.,p.y)*step(p.y,1.);
  c.a *= in_*corpo*mix(uHa.x,uHa.y,die); return c; }\nvec4 stampa(){ return stampaA(vCm); }\n`;

export async function creaMotore(canvas, { base = '/tees/maglia/', etichetta = '/tees/neck-label.png' } = {}) {
  const F = await caricaForma(base), { K, NC } = F, tocco = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true, powerPreference:'high-performance' });
  renderer.setClearColor(0, 0); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const ANI = Math.min(8, renderer.capabilities.getMaxAnisotropy()), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, .05, 20);

  /* luci: chiaroscuro. Chiave alta a sinistra, poco riempimento, controluce del colore dell'aura */
  { const s = new THREE.Scene(), box = (x, y, z, w, h, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color:new THREE.Color(c).multiplyScalar(i), side:2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new THREE.Mesh(new THREE.SphereGeometry(9, 16, 12), new THREE.MeshBasicMaterial({ color:0x0c0b0a, side:1 })));
    box(-4, 4, 4, 4, 4, '#fff1dc', 9); box(5, 1, 1.5, 1.2, 6, '#fffaf2', 7); box(0, 6, -2, 6, 2, '#ffffff', 3); box(0, -5, 3, 6, 3, '#c4a35a', .8);
    const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, .03).texture; p.dispose(); }
  const chiave = new THREE.DirectionalLight(0xfffdf9, 2.35); chiave.position.set(-1.9, 1.3, 1.35); chiave.castShadow = true;
  chiave.shadow.mapSize.setScalar(tocco ? 1024 : 2048); chiave.shadow.bias = -.0004; chiave.shadow.normalBias = .006; chiave.shadow.radius = 4; chiave.target.position.set(0, -.35, 0);
  const luceOmbra = (w) => { const c = chiave.shadow.camera; if (c.right === w) return; c.left = -w; c.right = w; c.top = .75; c.bottom = -.75; c.near = .5; c.far = 5.5; c.updateProjectionMatrix(); }; luceOmbra(.62);
  const aura1 = new THREE.DirectionalLight(0xC4A35A, 5.5); aura1.position.set(1.6, .5, -1.5); const aura2 = new THREE.DirectionalLight(0xC4A35A, 4); aura2.position.set(-1.7, -.1, -1.3);
  const riemp = new THREE.DirectionalLight(0xF1F2F5, .32); riemp.position.set(.5, .1, 2.4); scene.add(chiave, chiave.target, aura1, aura2, riemp);
  const aura = new THREE.Color('#C4A35A'); const auraV = aura.clone();

  /* cose comuni a tutte le maglie */
  const TR = trama(); TR.anisotropy = ANI; const vuota = new THREE.DataTexture(new Uint8Array(4), 1, 1); vuota.needsUpdate = true;
  const st = F.info.stampa, comuni = { uTrama:{ value:TR }, uArea:{ value:new THREE.Vector4(st.w, st.h, st.front, st.back) }, uEti:{ value:vuota }, uHaEti:{ value:0 }, uEtiR:{ value:new THREE.Vector4(5, 1, 4.75, 0) } };
  new THREE.TextureLoader().load(etichetta, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANI; comuni.uEti.value = t; comuni.uHaEti.value = 1; comuni.uEtiR.value.y = 5 * t.image.height / t.image.width; });
  const cotone = (T, pellicola, dentro) => {
    const m = new THREE.MeshPhysicalMaterial(pellicola !== false ? { color:0xffffff, roughness:.6, clearcoat:.25, clearcoatRoughness:.4, transparent:true, depthWrite:false, side:THREE.FrontSide, envMapIntensity:.7 }
      : { color:0xffffff, roughness:.94, sheen:.6, sheenRoughness:.5, sheenColor:new THREE.Color(0x6b655c), side:dentro ? THREE.BackSide : THREE.FrontSide, envMapIntensity:.5 });
    m.customProgramCacheKey = () => pellicola !== false ? 'pellicola' : dentro ? 'dentro' : 'fuori'; m.shadowSide = THREE.DoubleSide;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, comuni, T.U);
      if (pellicola !== false) s.uniforms.uPiano = { value:pellicola };
      s.vertexShader = VERT + (pellicola !== false ? 'uniform float uPiano;\n' : '') + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvCm=cm; vBd=bordo*vec4(8.,128.,2.,8.); vOm=ombra; vPz=pezzo;`)
        .replace('#include <project_vertex>', pellicola !== false ? `transformed.z += (pezzo<.5?1.:-1.)*uAlza*(1.+uPiano); transformed += objectNormal*.0012;\n#include <project_vertex>` : dentro ? `#include <project_vertex>
{ vec4 z4 = projectionMatrix*(mvPosition-vec4(0.,0.,.06,0.)); gl_Position.z = z4.z/z4.w*gl_Position.w; }` : '#include <project_vertex>');   // l'interno sta sempre 6 cm più in là: nei movimenti forti un lato non buca l'altro
      let f = FRAG + (dentro ? '#define FUORI false\n' : '#define FUORI true\n') + (pellicola !== false ? 'uniform float uPiano;\n' : 'uniform float uAlza;\n') + s.fragmentShader;
      if (pellicola !== false) f = f.replace('#include <map_fragment>', `vec4 pc=stampa(); vec3 k=1.-pc.rgb; vec3 t=vec3(.95); float ink=1.;                       // quattro lastre: bianco, giallo, magenta, ciano
        if (uPiano>.5 && uPiano<1.5) { t=vec3(1.,.80,.02); ink=smoothstep(.08,.85,k.b); } else if (uPiano>1.5 && uPiano<2.5) { t=vec3(.93,.05,.42); ink=smoothstep(.08,.85,k.g); } else if (uPiano>2.5) { t=vec3(.02,.55,.86); ink=smoothstep(.08,.85,k.r); }
        if (pc.a*ink<.02) discard; diffuseColor=vec4(t, pc.a*ink*(uPiano<.5?.92:.86));`);
      else f = f.replace('#include <map_fragment>', `
        float fuori = FUORI?1.:0.; vec4 tr = texture2D(uTrama, vCm*1.45); float macro = 1.-smoothstep(.012,.06,fwidth(vCm.x)+fwidth(vCm.y));
        float onda = (rumore(vCm*.55+vPz*9.)-.5)*3.2+(rumore(vCm*2.1)-.5)*.9; vec3 stoffa = mix(diffuse, uCol2, smoothstep(uTinta+.9,uTinta-.9, (vPz>1.5?vCm.y*1.6+4.:vCm.y)+onda));
        stoffa *= mix(1., mix(.66,1.12,tr.b), .16+.84*macro) * (.985+.03*rumore(vCm*vec2(7.,3.)));
        float scura = macro*(1.-smoothstep(.02,.16,dot(stoffa,vec3(.3333)))); stoffa *= 1. + scura*mix(.9,4.4,smoothstep(.2,.85,tr.b));   /* da vicino i fili scuri prendono luce: sul nero la maglia si legge */
        // colletto a costine, doppie cuciture di orli e colletto, linea delle cuciture
        float col = smoothstep(1.4,1.6,vBd.z), orl = smoothstep(.6,.8,vBd.z)*(1.-col), d = vBd.x, arco = vBd.y;
        float inRib = col*(1.-smoothstep(1.98,2.04,d)), rib = .5+.5*sin(arco*6.2832/.26), fr = fwidth(arco)/.26; stoffa *= 1.-inRib*mix(.26*(1.-rib), .10, clamp(fr*2.,0.,1.));
        float punto = mix(.55, smoothstep(.18,.32,abs(fract(arco/.32)-.5)), clamp(1.-fwidth(arco)*4.,0.,1.));
        float filo = (riga(d,1.95,.035)+riga(d,2.35,.035))*orl + (riga(d,2.28,.035))*col; stoffa *= 1.-.34*riga(d,2.04,.05)*col - .30*(riga(d,2.15,.26))*orl*.35; stoffa = mix(stoffa, stoffa*1.32+.02, clamp(filo*punto,0.,1.)*.75);
        stoffa *= 1.-.42*riga(vBd.w,0.,.07);
        vec4 pc = stampa(); pc.a *= fuori*uStampa; float grana = mix(1., mix(.86,1.05,tr.b), .2+.8*macro); stoffa = mix(stoffa, pc.rgb*grana, pc.a);
        { vec2 v0=vCm; vec4 om_=stampaA(vCm+vec2(vPz<.5?-1.:1.,-.75)*uAlza*62.); stoffa *= 1.-.5*om_.a*fuori*(1.-uStampa); }   // ombra delle lastre sul cotone
        // logo JAYL stampato dentro il collo, dietro
        vec2 e = vec2(vCm.x/uEtiR.x+.5, 1.-(vCm.y-uEtiR.z)/uEtiR.y); vec4 lc = texture2D(uEti, clamp(e,0.,1.)); float ink = (1.-max(max(lc.r,lc.g),lc.b))*lc.a*step(0.,e.x)*step(e.x,1.)*step(0.,e.y)*step(e.y,1.)*(1.-fuori)*uHaEti*step(.5,vPz)*step(vPz,1.5);
        stoffa = mix(stoffa, uEtiCol, ink*.95); diffuseColor.rgb = stoffa;`)
        .replace('#include <normal_fragment_maps>', `
        { vec3 a1=dFdx(-vViewPosition), a2=dFdy(-vViewPosition); vec2 c1=dFdx(vCm), c2=dFdy(vCm); vec3 Tg=a1*c2.y-a2*c1.y, Bg=-a1*c2.x+a2*c1.x; float iv=inversesqrt(max(max(dot(Tg,Tg),dot(Bg,Bg)),1e-20));
          vec2 pn=(tr.rg-.5)*2.*mix(.16,1.5,macro)*(1.-.45*pc.a); pn.x += inRib*cos(arco*6.2832/.26)*.0; pn.y += -(1.-smoothstep(0.,.35,vBd.w))*.0; normal = normalize(normal + (Tg*iv*pn.x+Bg*iv*pn.y)*.55); }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .74, pc.a);`)
        .replace('#include <aomap_fragment>', `float om = FUORI ? vOm.x : vOm.y*.75; reflectedLight.indirectDiffuse *= om*om; reflectedLight.directDiffuse *= mix(1.,om,.55); reflectedLight.indirectSpecular *= om; reflectedLight.directSpecular *= om;`);
      s.fragmentShader = f;
    };
    return m;
  };
  const lacca = new THREE.MeshPhysicalMaterial({ color:0x0b0a09, roughness:.22, clearcoat:1, clearcoatRoughness:.12, envMapIntensity:1.2 }), oro = new THREE.MeshStandardMaterial({ color:0xC9A65C, metalness:1, roughness:.24, envMapIntensity:1.6 });
  const PY = F.info.perno[1];                                            // il gancio: perno del dondolio
  const gancio = (() => { const p = [[0, .026], [0, .055], [.004, .072], [.019, .084], [.026, .104], [.018, .125], [0, .133], [-.018, .127], [-.026, .112]].map(([x, y]) => new THREE.Vector3(x, y, 0)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 60, .0023, 10); })();

  /* ── una maglia ── */
  const maglie = [], v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), qz = new THREE.Quaternion(), qx = new THREE.Quaternion(), qy = new THREE.Quaternion(), qi = new THREE.Quaternion(), AX = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
  class Maglia {
    constructor() {
      this.U = { uDav:{ value:vuota }, uDie:{ value:vuota }, uHa:{ value:new THREE.Vector2() }, uCol2:{ value:new THREE.Color() }, uTinta:{ value:-20 }, uStampa:{ value:1 }, uAlza:{ value:0 }, uEtiCol:{ value:new THREE.Color(0x161616) } };
      this.g = new THREE.Group(); this.corpo = new THREE.Mesh(F.geo, this.mat = cotone(this, false)); this.int = new THREE.Mesh(F.geo, this.matI = cotone(this, false, true)); this.int.morphTargetInfluences = this.corpo.morphTargetInfluences; this.int.receiveShadow = true; this.matI.color = this.mat.color; this.film = [];
      this.gr = new THREE.Mesh(F.gruccia, lacca); this.ga = new THREE.Mesh(gancio, oro);
      for (const m of [this.corpo, this.gr]) { m.castShadow = m.receiveShadow = true; } for (const m of [this.corpo, this.int, this.gr, this.ga]) { m.position.y = -PY; m.frustumCulled = false; this.g.add(m); }
      this.pos = new THREE.Vector3(); this.yaw = 0; this.vento = 1; this.fase = Math.random() * 50; this.azzera(); scene.add(this.g); maglie.push(this);
    }
    azzera() { this.q = new Float32Array(K); this.q0 = new Float32Array(K); this.d = new Float32Array(K); this.nd = new Float32Array(K); this.st = null; this.rol = this.vr = this.pit = this.vp = this.rol0 = this.pit0 = 0; }
    colore(hex, scalda) {                                               // scalda: secondi della "tintura" che scende
      const c = new THREE.Color(hex), l = .2126 * c.r + .7152 * c.g + .0722 * c.b; this.U.uEtiCol.value.set(l < .16 ? 0xE6DFD2 : 0x161616);
      if (!scalda) { this.mat.color.copy(c); this.U.uTinta.value = -20; this.tin = null; return; }
      if (this.tin) this.mat.color.copy(this.U.uCol2.value); this.U.uCol2.value.copy(c); this.U.uTinta.value = -6; this.tin = { t:0, dur:scalda };
    }
    stampe(dav, die) { this.U.uDav.value = dav || vuota; this.U.uDie.value = die || vuota; this.lato(this._l || 'back'); }
    /** una maglia ha una stampa sola: davanti o dietro. L'altro lato è liscio */
    stampa(l, tex) { this._l = l; this.stampe(l === 'front' ? tex : null, l === 'back' ? tex : null); }
    lato(l) { this._l = l; this.U.uHa.value.set(l === 'front' && this.U.uDav.value !== vuota ? 1 : 0, l === 'back' && this.U.uDie.value !== vuota ? 1 : 0); }   // o davanti o dietro, mai tutti e due
    alza(m) { this.U.uAlza.value = m; if (m > .0004 && !this.film.length) for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(F.geo, cotone(this, i)); f.morphTargetInfluences = this.corpo.morphTargetInfluences; f.position.y = -PY; f.frustumCulled = false; f.renderOrder = i + 1; this.g.add(f); this.film.push(f); } for (const f of this.film) f.visible = m > .0004; this.U.uStampa.value = 1 - smooth(.0004, .012, m); }
    passo(t) {                                                           // 1/30 s: pendolo della gruccia + tessuto
      const s = this.st || (this.st = { p:this.pos.clone(), v:new THREE.Vector3(), y:this.yaw, w:0, vr:0 }), lim = (x, m) => clamp(x, -m, m);
      v1.copy(this.pos).sub(s.p); if (v1.length() > .7) { s.p.copy(this.pos); s.v.set(0, 0, 0); v1.set(0, 0, 0); }
      const vx = lim(v1.x * HZ, 3), vy = lim(v1.y * HZ, 3), vz = lim(v1.z * HZ, 3), ax = lim((vx - s.v.x) * HZ, 11), ay = lim((vy - s.v.y) * HZ, 9), az = lim((vz - s.v.z) * HZ, 9);
      s.p.copy(this.pos); s.v.set(vx, vy, vz); let dy = this.yaw - s.y; if (Math.abs(dy) > 2.5) dy = 0; const w = lim(dy * HZ, 8), al = lim((w - s.w) * HZ, 18); s.y = this.yaw; s.w = w;
      this.rol0 = this.rol; this.pit0 = this.pit; const G = 9.81 / .42;
      for (let i = 0; i < 4; i++) { const h = DT / 4; this.vr += (-G * this.rol - 3.8 * this.vr - ax * .42 / .42) * h; this.rol = lim(this.rol + this.vr * h, .42); this.vp += (-G * this.pit - 4 * this.vp + az * .8) * h; this.pit = lim(this.pit + this.vp * h, .3); }
      const rl = (this.vr - s.vr) * HZ; s.vr = this.vr; this.orienta(1); qi.copy(this.g.quaternion).invert();
      v1.set(ax, ay + 9.81, az).applyQuaternion(qi); v2.set(vx, vy, vz).applyQuaternion(qi);
      const f = this.fase + t, b = this.vento, u = [v1.x + b * (.35 * Math.sin(f * 1.3) + .2 * Math.sin(f * 2.9 + 1)), -v1.z + b * (.5 * Math.sin(f * .9 + 2) + .3 * Math.sin(f * 2.3)), v1.y - 9.81, al / 20, w * w / 20, w * Math.abs(w) / 20, w / 5, v2.x, -v2.z, -v2.z * Math.abs(v2.z), -rl / 20];
      const M = F.M, q = this.q, d = this.d, nd = this.nd; this.q0.set(q);
      for (let j = 0; j < 11; j++) u[j] = lim(u[j], F.umax[j] * 1.15);
      for (let k = 0; k < K; k++) { const r = k * NC; let x = 0; for (let j = 0; j < K; j++) x += M[r + j] * q[j] + M[r + K + j] * d[j]; for (let j = 0; j < 11; j++) x += M[r + 2 * K + j] * u[j]; nd[k] = x; }
      for (let k = 0; k < K; k++) { d[k] = nd[k]; let x = q[k] + d[k]; const a = Math.abs(x); if (a > 2.2) x = Math.sign(x) * (2.2 + .7 * Math.tanh((a - 2.2) / .7)); q[k] = x; }
    }
    orienta(a) { qz.setFromAxisAngle(AX[2], lerp(this.rol0, this.rol, a)); qx.setFromAxisAngle(AX[0], lerp(this.pit0, this.pit, a)); qy.setFromAxisAngle(AX[1], this.yaw); this.g.quaternion.copy(qz).multiply(qx).multiply(qy); }
    mostra(a, dt) {
      this.g.position.copy(this.pos); this.orienta(a); const m = this.corpo.morphTargetInfluences; for (let k = 0; k < K; k++) m[k] = lerp(this.q0[k], this.q[k], a);
      if (this.tin) { this.tin.t += dt / this.tin.dur; this.U.uTinta.value = lerp(-6, 80, this.tin.t * this.tin.t * (3 - 2 * this.tin.t)); if (this.tin.t >= 1) { this.mat.color.copy(this.U.uCol2.value); this.U.uTinta.value = -20; this.tin = null; } }
    }
    /** spinge il tessuto nel punto (spazio della gruccia) di `amp` metri lungo dir */
    spingi(i, dir, amp) { let s = 0; const w = this.nd; for (let k = 0; k < K; k++) { const a = F.dp[k]; w[k] = a[i * 3] * dir.x + a[i * 3 + 1] * dir.y + a[i * 3 + 2] * dir.z; s += w[k] * w[k] / F.sigma2[k]; } if (s < 1e-9) return; const l = amp / s; for (let k = 0; k < K; k++) this.d[k] += clamp(l * w[k] / F.sigma2[k], -.35, .35); }
  }

  /* dove tocca il dito: raggio -> piano della maglia -> punto più vicino */
  const ray = new THREE.Raycaster(), P0 = F.geo.attributes.position.array, PZ = F.geo.attributes.pezzo.array, n2 = new THREE.Vector2(), inv = new THREE.Matrix4();
  function tocca(m, px, py) {
    n2.set(px / W * 2 - 1, 1 - py / H * 2); ray.setFromCamera(n2, camera); m.corpo.updateWorldMatrix(true, false); inv.copy(m.corpo.matrixWorld).invert(); const o = ray.ray.origin.clone().applyMatrix4(inv), d = ray.ray.direction.clone().transformDirection(inv);
    if (Math.abs(d.z) < .05) return null; const lato = o.z > 0 ? 1 : -1, t = (lato * .045 - o.z) / d.z, x = o.x + d.x * t, y = o.y + d.y * t; if (y > .03 || y < -.76 || Math.abs(x) > .36) return null;
    let b = -1, bd = .0036; for (let i = 0; i < PZ.length; i++) { if (P0[i * 3 + 2] * lato < 0) continue; const e = (P0[i * 3] - x) ** 2 + (P0[i * 3 + 1] - y) ** 2; if (e < bd) { bd = e; b = i; } }
    return b < 0 ? null : { i:b, dir:d, lato };
  }

  /** punto del cartamodello (cm; pezzo 0 davanti, 1 dietro, 2-3 maniche) -> posizione sulla maglia ferma, spazio della gruccia */
  const CM = F.geo.attributes.cm.array, punto = (x, y, pz) => { let b = 0, bd = 1e9; for (let i = 0; i < PZ.length; i++) { if (PZ[i] !== pz) continue; const e = (CM[i * 2] - x) ** 2 + (CM[i * 2 + 1] - y) ** 2; if (e < bd) { bd = e; b = i; } } return new THREE.Vector3(P0[b * 3], P0[b * 3 + 1] - PY, P0[b * 3 + 2]); };

  /* ── camera e ciclo ── */
  const cam = { x:0, y:-.42, z:0, dist:2.6, yaw:0, pit:0, ox:0, oy:0 }; let W = 1, H = 1, dpr = Math.min(devicePixelRatio || 1, 2), sporco = true;
  const ridimensiona = () => { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); camera.aspect = W / H; sporco = true; };
  new ResizeObserver(ridimensiona).observe(canvas); ridimensiona();
  const tan = Math.tan(camera.fov * Math.PI / 360);
  /** distanza perché `larg` metri occupino `fx` della larghezza e `alt` metri al massimo `fy` dell'altezza */
  const distanza = (larg, fx, alt, fy) => Math.max(larg / (2 * tan * (W / H) * fx), alt / (2 * tan * fy));
  const mPerPx = (dist) => 2 * tan * dist / H;
  let attivo = true, ult = 0, acc = 0, t = 0, media = 16, conta = 0; const ogni = [];
  function inquadra() {
    const cp = Math.cos(cam.pit); camera.position.set(cam.x + cam.dist * Math.sin(cam.yaw) * cp, cam.y + cam.dist * Math.sin(cam.pit), cam.z + cam.dist * Math.cos(cam.yaw) * cp); camera.lookAt(cam.x, cam.y, cam.z);
    camera.setViewOffset(W, H, -cam.ox * W, -cam.oy * H, W, H);
  }
  function giro(ms) {
    requestAnimationFrame(giro); const vero = ms - ult; ult = ms; if (!attivo || document.hidden || fermo) return; quadro(clamp(vero / 1000 || .016, .001, .05));
    if (vero < 90) media += (vero - media) * .05; if (++conta > 90 && media > 27 && dpr > 1.05) { dpr = Math.max(1, dpr * .8); conta = 0; ridimensiona(); }     // telefoni lenti: meno pixel, stesso movimento
  }
  let fermo = false, pari = false;
  function quadro(dt) {
    t += dt;
    for (const f of ogni) f(dt, t); acc += dt; let n = 0; while (acc >= DT && n++ < 3) { acc -= DT; for (const m of maglie) if (m.g.visible) m.passo(t); } if (n > 3) acc = 0;
    for (const m of maglie) if (m.g.visible) m.mostra(clamp(acc / DT), dt);
    auraV.lerp(aura, 1 - Math.exp(-dt * 5)); aura1.color.copy(auraV).lerp(BI, .25); aura2.color.copy(auraV); inquadra(); if (tocco) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = (pari = !pari) || chiave.shadow.camera.right < .7; } renderer.render(scene, camera);      // sul telefono, con la fila piena, le ombre si rifanno un fotogramma sì e uno no
  }
  const BI = new THREE.Color(0xfff3e0); requestAnimationFrame(giro);

  /* stampe: si caricano una volta sola */
  const cache = new Map(), carica = (url) => { if (!url) return Promise.resolve(null); if (!cache.has(url)) cache.set(url, new Promise((ok, ko) => { const i = new Image(); i.onload = async () => { try { await Promise.race([i.decode(), new Promise((r) => setTimeout(r, 500))]); } catch { /* ok */ } const x = new THREE.Texture(i); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = ANI; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.needsUpdate = true; renderer.initTexture(x); ok(x); }; i.onerror = ko; i.src = url; })); return cache.get(url); };
  const scarica = (url) => { const p = cache.get(url); if (!p) return; cache.delete(url); p.then((x) => x.dispose()).catch(() => {}); };
  const proietta = (x, y, z) => { v1.set(x, y, z).project(camera); return { x:(v1.x + 1) / 2 * W, y:(1 - v1.y) / 2 * H }; };
  return { THREE, scene, camera, renderer, cam, oro, Maglia:() => new Maglia(), maglie, carica, scarica, tocca, punto, distanza, mPerPx, proietta, luceOmbra, PY, area:st, forzaAura:(k) => { aura1.intensity = 5.5 * k; aura2.intensity = 4 * k; }, ogni:(f) => ogni.push(f), aura:(h, subito) => { aura.set(h); if (subito) auraV.set(h); }, attivo:(v) => { attivo = v; }, get W() { return W; }, get H() { return H; }, /** solo per le prove: avanza di `s` secondi a passo fisso, anche se la scheda è in secondo piano */ avanti:(s, dopo) => { fermo = true; for (let i = 0; i < s * 60; i++) { dopo?.(1 / 60); quadro(1 / 60); } }, libera:() => { fermo = false; }, stato:() => ({ ms:+media.toFixed(1), dpr:+dpr.toFixed(2) }) };
}
