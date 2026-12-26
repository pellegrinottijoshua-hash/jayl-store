// corpo.js — il corpo di tutti gli altri personaggi: carica corpi/X.bin (esportato da blender-regia/personaggi/web.py). L'aspetto viene dal modello, qui non si ridisegna niente.
// Assi del modello come in Blender: x = la SUA sinistra, -y = davanti, z = alto, metri. Le ossa a riposo non hanno rotazione: si girano attorno agli assi del modello.
import * as THREE from 'three';
const TIPI = { float32: Float32Array, int8: Int8Array, uint8: Uint8Array, uint16: Uint16Array, int16: Int16Array }, GR = Math.PI / 180;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const luci = { uChiave: { value: V() }, uControD: { value: V() }, uControS: { value: V() } };
export function luceCorpi(cam, ch, cd, cs) { const m = cam.matrixWorldInverse; for (const [k, v] of [['uChiave', ch], ['uControD', cd], ['uControS', cs]]) luci[k].value.copy(v).transformDirection(m); }

// la pelle vera: quattro viste (fronte, 45°, fianco, dietro) ridipinte sul modello guardando lo sheet, proiettate a riposo; ali e braccia hanno una riga loro (fronte, dentro, dietro, fuori). Il colore a schermo è quello del foglio; la luce aggiunge solo la differenza quando si gira o si piega
const PELLE_V = `
  attribute vec3 posa; varying vec3 vPr, vNr;`, PELLE_F = `
  varying vec3 vPr, vNr; uniform sampler2D uPelle; uniform vec4 uQuadro, uRiga, uArto; uniform float uLuce, uPiatta; uniform vec3 uChiaro;
  vec3 zInv(vec3 c) { float p = max(c.r, max(c.g, c.b)), s = .76, d = .24; if (p > s) { float q = min(p, .985), n = d * d / (1. - q) - d + s, g = 1. - 1. / (.15 * (n - q) + 1.); c = max(vec3(0.), (c * (q / p) - q * g) / (1. - g)) * (n / q); } float m = min(c.r, min(c.g, c.b)); return c + (m >= .04 ? .04 : sqrt(max(m, 0.) / 6.25) - m); }
  vec3 zVista(float w, float x, float prof, float col, float cx) { if (w < .02) return vec3(0.); vec2 p = vec2(x, vPr.z - uQuadro.z) / (1. - prof / (uQuadro.y * 11.45)), u = uArto.w > 0. ? vec2(p.x - cx, p.y + uQuadro.z - uArto.z) / uArto.w + .5 : p / uQuadro.xy + .5; u = clamp(u, vec2(.004), vec2(.996)); return textureLod(uPelle, vec2((col + u.x) / 4., 1. - (uRiga.x + 1. - u.y) / uRiga.y), 0.).rgb; }
  vec3 zPelle(vec3 K, vec3 N, float bianco) { vec3 n = normalize(vNr), p = vPr, c; vec4 w, d; float r = .70711;
    if (uArto.w > 0.) { float s = p.x < 0. ? -1. : 1.; p.x *= s; n.x *= s; w = vec4(-n.y, -n.x, n.y, n.x); }
    else { float s = clamp(p.x / (uQuadro.y * .012), -1., 1.); p.x = abs(p.x); n.x *= s; w = vec4(-n.y, (n.x - n.y) * r, n.x, n.y); d.x = s; }
    w = pow(max(w, 0.) + .02, vec4(uRiga.w)); w = max(w / dot(w, vec4(1.)) - .02, 0.); w /= dot(w, vec4(1.)); w *= step(.02, w); w /= dot(w, vec4(1.));
    if (uArto.w > 0.) { c = zVista(w.x, p.x, -p.y, 0., uArto.x) * w.x + zVista(w.y, -p.y, -p.x, 1., -uArto.y) * w.y + zVista(w.z, -p.x, p.y, 2., -uArto.x) * w.z + zVista(w.w, p.y, p.x, 3., uArto.y) * w.w; d = vec4(dot(K, vec3(n.x, n.z, -n.y)), dot(K, vec3(-n.y, n.z, -n.x)), dot(K, vec3(-n.x, n.z, n.y)), dot(K, vec3(n.y, n.z, n.x))); }
    else { c = zVista(w.x, vPr.x, -p.y, 0., 0.) * w.x + zVista(w.y, (-p.x - p.y) * r + uQuadro.w * r, (p.x - p.y) * r, 1., 0.) * w.y + zVista(w.z, -p.y + uQuadro.w, p.x, 2., 0.) * w.z + zVista(w.w, -vPr.x, p.y, 3., 0.) * w.w; float x = normalize(vNr).x; d = vec4(dot(K, vec3(x, n.z, -n.y)), dot(K, vec3((-n.x - n.y) * r, n.z, (n.x - n.y) * r)), dot(K, vec3(-n.y, n.z, n.x)), dot(K, vec3(-x, n.z, n.y))); }
    c = mix(c, uChiaro * (.62 + .45 * smoothstep(-.8, .8, dot(K, N))), bianco); c *= clamp(1. + uLuce * (dot(K, N) - mix(dot(d, w), .72, uPiatta)), .45, 1.3);
    return c * mix(vec3(1.), mix(vec3(.80, .69, .58), vec3(1.), smoothstep(-1.05, .15, N.y)), uPiatta); }`;

// pelo e piume a strati, tinti dalla pelle sotto. lucido = quanto riflette in controluce (nero: molto, panna: poco)
function pelo(o) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, luci, { uCella: { value: o.cella }, uLungo: { value: o.lungo }, uRadice: { value: o.radice }, uLucido: { value: o.lucido }, uFolto: { value: o.folto }, uCaldo: o.caldo, uTinta: o.tinta, uForma: o.forma }); if (o.pelle) Object.assign(sh.uniforms, o.pelle); sh.uniforms.uOrlo = { value: V(...(o.orlo || [1, 1, 1])) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float guscio, ombra, caldo; attribute vec4 verso; attribute vec2 peloA; uniform float uLungo; varying vec3 vP, vTan; varying float vH, vL, vT, vO, vC;${o.pelle ? PELLE_V : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${o.pelle ? 'vPr = posa; vNr = normal;' : ''} vH = guscio; vL = peloA.x; vT = peloA.y; vP = position; vO = ombra; vC = caldo; float zc = min(.97, length(verso.xyz)), zn = sqrt(1. - zc * zc), zl = vL * uLungo;
      transformed += normal * zl * guscio * zn + verso.xyz * zl * pow(guscio, 1.3); vec3 zt = verso.xyz * (.4 + guscio) + normal * zn * .8;
      #ifdef USE_SKINNING
        zt = (skinMatrix * vec4(zt, 0.)).xyz;
      #endif
      vTan = normalMatrix * zt;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uChiave, uControD, uControS; uniform vec3 uTinta, uOrlo; uniform vec4 uForma; uniform float uCella, uRadice, uLucido, uFolto, uCaldo; varying vec3 vP, vTan; varying float vH, vL, vT, vO, vC; float zCiocca;${o.pelle ? PELLE_F : ''}
      float zh(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float filo(vec3 T, vec3 L, vec3 V, float e) { float d = dot(T, normalize(L + V)); return pow(max(0., 1. - d * d), e); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6) * (vP / uCella), c = floor(q); zCiocca = zh(c); vec3 f = fract(q) - .5 - (vec3(zh(c + 7.1), zh(c + 3.7), zh(c + 11.3)) - .5) * .5; float lu = .42 + .58 * zCiocca;
      if (vH > 0. && (vL < .02 || lu < vH || length(f) * 2. > mix(1.5, uFolto, vH / lu))) discard;
      diffuseColor.rgb *= mix(uRadice, 1.10, sqrt(vH)) * mix(1., .93 + .10 * zCiocca + .10 * vT, abs(uForma.w));`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 T = normalize(vTan), W = normalize(vViewPosition), N = normalize(vNormal); float p = uLucido * mix(.4, 1.1, vH) * (.55 + .9 * zCiocca), orlo = pow(1. - max(0., dot(N, W)), 3.2);
        reflectedLight.directSpecular += p * vO * (vec3(.054, .053, .057) * filo(T, uChiave, W, 7.) * smoothstep(-.35, .95, dot(N, uChiave)) + mix(vec3(.52, .27, .145), vec3(.20, .17, .15), uForma.z) * filo(T, uControD, W, 5.) * smoothstep(-.30, .75, dot(N, uControD)) * orlo + mix(vec3(.36, .195, .11), vec3(.15, .13, .115), uForma.z) * filo(T, uControS, W, 5.) * smoothstep(-.30, .75, dot(N, uControS)) * orlo); }
      reflectedLight.directDiffuse *= mix(1., vO, .75); reflectedLight.indirectDiffuse *= vO; float zf = max(0., 1. - abs(dot(normalize(vNormal), normalize(vViewPosition)))), zb = smoothstep(.25, -1., normalize(vNormal).y); vec3 zS = mix(vec3(1.), uTinta, uForma.w < 0. ? 1. - smoothstep(.05, .28, dot(diffuseColor.rgb, vec3(.333))) : 1.) * (1. - uForma.x * pow(zf, 1.6)) * (1. - uForma.y * zb);
      reflectedLight.directDiffuse *= zS; reflectedLight.indirectDiffuse *= zS; reflectedLight.directSpecular *= mix(vec3(1.), uTinta, .5); totalEmissiveRadiance += vec3(1., .50, .07) * uCaldo * vC * mix(.35, .95, vH);`);
    if (o.pelle) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 zn = normalize(vNormal); if (!gl_FrontFacing) zn = -zn; float zr = pow(1. - max(0., dot(zn, normalize(vViewPosition))), 3.); float zb0 = uChiaro.r > 0. ? smoothstep(.10, .30, dot(vColor.rgb, vec3(.333))) : 0.; outgoingLight = zInv(zPelle(normalize(vec3(-.38, .52, .76)), zn, zb0) * mix(.93, 1.03, sqrt(vH)) * (1. + (zCiocca - .5) * uForma.w * .16) * mix(vec3(1.), uOrlo, zr)) + (uForma.w < 0. ? reflectedLight.directSpecular * .45 * smoothstep(.0, .6, vH) : vec3(0.)) + totalEmissiveRadiance; }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'corpo-pelo' + (o.pelle ? 1 : 0); return m;
}
function strati(geo, n) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.morphAttributes = geo.morphAttributes; g.morphTargetsRelative = true; g.instanceCount = n + 1;
  g.setAttribute('guscio', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n + 1 }, (_, i) => i / n), 1)); return g;
}
const conOmbra = (m, o) => { m.onBeforeCompile = (sh) => { sh.uniforms.uTinta = o.tintaL; sh.uniforms.uForma = o.forma; if (o.pelle) Object.assign(sh.uniforms, o.pelle);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ombra; varying float vO;' + (o.pelle ? PELLE_V : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = ombra;' + (o.pelle ? ' vPr = posa; vNr = normal;' : ''));
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vO; uniform vec3 uTinta; uniform vec4 uForma;' + (o.pelle ? PELLE_F : '')).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vO; reflectedLight.indirectSpecular *= vO; reflectedLight.directDiffuse *= mix(vO, 1., .45); vec3 zt = mix(vec3(1.), uTinta, 1. - smoothstep(.05, .28, dot(diffuseColor.rgb, vec3(.333)))); reflectedLight.directDiffuse *= zt; reflectedLight.indirectDiffuse *= zt;'); if (o.pelle) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 zn = normalize(vNormal); outgoingLight = zInv(zPelle(normalize(vec3(-.38, .52, .76)), zn, 0.) * ${(o.scuro || 1).toFixed(3)}); }\n#include <opaque_fragment>`);
}; m.customProgramCacheKey = () => 'corpo-liscio' + (o.pelle ? o.scuro || 1 : 0); return m; };
// occhio: la pupilla è disegnata nel materiale e segue uDir; tipo 0 = pupilla piena, 1 = iride bruna della tartaruga, 2 = tutto nero
function matOcchio(o) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: o.tipo === 2 ? .16 : .24, clearcoat: 1, clearcoatRoughness: .08, envMap: o.env, envMapIntensity: .55 }); m.color.setRGB(...o.colore);
  m.onBeforeCompile = (sh) => { sh.uniforms.uDir = o.dir; sh.uniforms.uPup = o.pup; sh.uniforms.uCentro = { value: V(...o.centro) }; sh.uniforms.uTipo = { value: o.tipo };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uCentro; varying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position - uCentro;');
    sh.fragmentShader = 'uniform vec3 uDir; uniform float uPup; uniform int uTipo;\n' + sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <color_fragment>', `
      vec3 zn = normalize(vQ); float g = degrees(acos(clamp(dot(zn, uDir), -1., 1.))), w = max(.5, fwidth(g));
      if (uTipo == 0) diffuseColor.rgb = mix(vec3(.004, .003, .0027), diffuseColor.rgb, smoothstep(uPup - w, uPup + w + 1., g));
      if (uTipo == 1) { vec3 iris = mix(vec3(.0018, .0014, .0012), vec3(.033, .013, .006), smoothstep(10., 11.8, g)); iris = mix(iris, vec3(.198, .072, .018), smoothstep(12., 17., g)); iris = mix(iris, vec3(.02, .008, .004), smoothstep(18.5, 20.8, g)); diffuseColor.rgb = mix(iris, diffuseColor.rgb, smoothstep(21. - w, 21. + w, g)); }`)
      .replace('#include <opaque_fragment>', `{ vec3 l = normalize(vQ); vec3 a = normalize(cross(vec3(0., 0., 1.), uDir)), b = cross(uDir, a); vec2 k = degrees(asin(clamp(vec2(dot(l, a), dot(l, b)), -1., 1.))) - (uTipo == 2 ? vec2(9., 16.) : uPup > 40. ? vec2(-15., 3.) : vec2(4., 6.)); float lg = uTipo == 0 && uPup > 40. ? 2. : 1.; outgoingLight += vec3(1., .97, .93) * .8 * smoothstep(uTipo == 2 ? 9. : 5. * lg, uTipo == 2 ? 4. : 1.4 * lg * lg, length(k)) * step(0., dot(l, uDir)); }\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'corpo-occhio'; return m;
}
let _env, _di; export function ambiente(R) {          // un piccolo studio panna, per i riflessi di occhi, lenti e metallo
  if (_env && _di === R) return _env; _di = R; const s = new THREE.Scene(), b = (c, i, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(0xe8d3b8).multiplyScalar(.42); b(0xfff6ea, 9, -4, 5, 4, 4, 3); b(0xffc08a, 4, 5, 2, -4, 2, 5); b(0xfff0dc, 2.4, 5, 3, 4, 2, 4); b(0x3a2a1c, 1, 0, -5, 0, 14, 14); const p = new THREE.PMREMGenerator(R); _env = p.fromScene(s, .03).texture; p.dispose(); return _env;
}
// come rendere ogni personaggio: strati di pelo, grana, radice scura, riflesso; tinta e tintaL = correzione di colore di pelo e parti lisce, forma = [ombra ai bordi, ombra sotto, controluce neutro, macchiolina del pelo]: tarati sui colori misurati negli sheet
const RESA = { tartaruga: {}, piccione: { n: 9, cella: .0034, radice: .93, lucido: .10, folto: .55, tinta: [.99, 1.05, 1.17], tintaL: [.85, 1.0, 1.5], forma: [.32, -.45, 1, .4] }, gabbiano: { n: 11, cella: .0056, radice: .88, lucido: .08, folto: .50, tinta: [.93, .97, 1.08], tintaL: [.6, .78, 1.1], forma: [.62, .50, 1, .5] }, gatto: { n: 13, corto: .45, cella: .0030, radice: .80, lucido: .35, folto: .45, tinta: [1.32, 1.46, 1.50], tintaL: [1, 1, 1], forma: [.34, .40, .8, -.7] }, formica: {}, falena: { n: 18, cella: .0013, radice: .70, lucido: .16, folto: .40 } };
// quali pezzi prendono la pelle dal foglio e da quale riga; largo = quanto è largo il riquadro, sposta = dove sta il fianco, fianco = peso della vista di lato
// piatta = la pelle non ha luce sua dipinta sopra: il chiaroscuro lo fa tutto la luce
const PELLI = {
  piccione: { luce: .30, piatta: 1, righe: [/^(Corpo|Palp|Bordo|Cera|Coda)/, /^Ala/], arto: [.27347, .12805, .39166, .65247] }, gabbiano: { righe: [/^(Corpo|Palp|Bordo|Coda)/, /^Ala/], arto: [.51951, .27696, .99102, .80675] }, gatto: { righe: [/^(Corpo|Testa|Palp)/], largo: 2, sposta: .55, chiaro: [.75, .59, .42], luce: .9, piatta: .5 },
  tartaruga: { luce: .34, piatta: 1, netto: 12, righe: [/^(Testa|Tronco|Palp|Gamba)/, /^Guscio/, /^Braccio/], arto: [.21723, -.07048, .99356, .87051] },
};
export class Corpo {
  constructor(H, arr, env, qualita, foglio) {
    const PE = foglio && PELLI[H.chi], pelleDi = (n) => { const i = PE ? PE.righe.findIndex((r) => r.test(n)) : -1; return i < 0 ? null : { uPelle: { value: foglio }, uQuadro: { value: new THREE.Vector4(H.alto * 1.12 * (PE.largo || 1), H.alto * 1.12, H.alto * .5, PE.sposta || 0) }, uRiga: { value: new THREE.Vector4(i, PE.righe.length, 0, PE.netto ?? 6) }, uArto: { value: new THREE.Vector4(...(PE.arto && i === PE.righe.length - 1 ? PE.arto : [0, 0, 0, 0])) }, uLuce: { value: /^(Palp|Cera)/.test(n) ? .5 : PE.luce ?? .05 }, uPiatta: { value: PE.piatta || 0 }, uChiaro: { value: V(...(PE.chiaro || [0, 0, 0])) } }; };
    this.H = H; this.chi = H.chi; this.alto = H.alto; this.G = new THREE.Group(); const g = this.g = new THREE.Group(); g.rotation.x = -Math.PI / 2; this.G.add(g); this.ossa = {}; this.info = {}; this.pezzi = {}; this.caldo = { value: 0 }; const lista = [], res = RESA[H.chi]; this.look = { tinta: { value: V(...(res.tinta || [1, 1, 1])) }, tintaL: { value: V(...(res.tintaL || [1, 1, 1])) }, forma: { value: new THREE.Vector4(...(res.forma || [0, 0, 0, 1])) } };
    for (const o of H.ossa) { this.info[o.nome] = { padre: o.padre, t: V(...o.testa), c: V(...o.coda) }; const b = new THREE.Bone(); b.name = o.nome; b.userData.riposo = V(...o.testa).sub(o.padre ? this.info[o.padre].t : V()); b.position.copy(b.userData.riposo); this.ossa[o.nome] = b; lista.push(b); (o.padre ? this.ossa[o.padre] : g).add(b); }
    // il gomito della tartaruga: un osso a metà strada tra braccio e avambraccio, che si allarga quando si piega. Senza, la pelle si strizza
    const meta = {}; if (H.chi === 'tartaruga') for (const n of ['L', 'R']) { const k = 'gomito.' + n, su = 'braccio.' + n, t = this.info['avambraccio.' + n].t; this.info[k] = { padre: su, t: t.clone(), c: this.info['avambraccio.' + n].c.clone() }; const b = new THREE.Bone(); b.name = k; b.userData.riposo = t.clone().sub(this.info[su].t); b.position.copy(b.userData.riposo); this.ossa[k] = b; this.ossa[su].add(b); const i = (q) => H.ossa.findIndex((o) => o.nome === q); meta['Braccio' + n] = [i(su), i('avambraccio.' + n), lista.length]; lista.push(b); }
    g.updateMatrixWorld(true); const sk = new THREE.Skeleton(lista); this.occhi = { L: { dir: { value: V(0, -1, 0) }, pup: { value: 15 } }, R: { dir: { value: V(0, -1, 0) }, pup: { value: 15 } } };
    for (const n in H.pezzi) {
      const p = H.pezzi[n], ge = new THREE.BufferGeometry(), c = arr(p.col), m = p.punti, col = new Float32Array(m * 3), om = new Float32Array(m), nn = arr(p.nor), nf = new Float32Array(m * 3); for (let i = 0; i < m; i++) { for (let k = 0; k < 3; k++) { col[i * 3 + k] = (c[i * 4 + k] / 255) ** 2; nf[i * 3 + k] = nn[i * 4 + k] / 127; } om[i] = n === 'Piuma' || n.startsWith('Lente') ? 1 : c[i * 4 + 3] / 255; }
      const at = (k, a, d, nz) => ge.setAttribute(k, new THREE.BufferAttribute(a, d, nz)); at('position', arr(p.pos), 3); at('normal', nf, 3); if (PE) at('posa', arr(p.pel || p.pos), 3); at('color', col, 3); at('ombra', om, 1); let os = arr(p.osso), pe = arr(p.peso); if (meta[n]) { [os, pe] = [os.slice(), pe.slice()]; const [a, b, c] = meta[n]; for (let i = 0; i < m; i++) { let ia = -1, ib = -1, iv = -1; for (let j = i * 4; j < i * 4 + 4; j++) { if (!pe[j]) iv = j; else if (os[j] === a) ia = j; else if (os[j] === b) ib = j; } if (ia < 0 || ib < 0 || iv < 0) continue; const h = Math.min(pe[ia], pe[ib]); pe[ia] -= h; pe[ib] -= h; os[iv] = c; pe[iv] = 2 * h; } } at('skinIndex', os, 4); at('skinWeight', pe, 4, true); ge.setIndex(new THREE.BufferAttribute(arr(p.tri), 1));
      if (p.forme && Object.keys(p.forme).length) { ge.morphTargetsRelative = true; ge.morphAttributes.position = Object.entries(p.forme).map(([k, [r, sc]]) => { const a = new THREE.BufferAttribute(Float32Array.from(arr(r), (x) => x / 32767 * sc), 3); a.name = k; return a; }); }
      let mat, geo = ge; const q = p.mat, lato = n.slice(-1);
      if (n.startsWith('Occhio') && H.chi !== 'formica') { const nero = H.chi === 'gabbiano' || H.chi === 'falena'; mat = matOcchio({ tipo: nero ? 2 : H.chi === 'tartaruga' ? 1 : 0, colore: nero ? [.0022, .0016, .0015] : q.c, centro: H.occhi[n].centro, env, ...this.occhi[lato] }); }
      else if (p.verso) { at('verso', arr(p.verso), 4, true); at('peloA', arr(p.pelo), 2, true); at('caldo', p.caldo ? Float32Array.from(arr(p.caldo), (x) => x / 255) : new Float32Array(m), 1); mat = pelo({ ...res, ...this.look, lungo: p.lungo * (PE ? res.corto ?? 1 : 1), caldo: this.caldo, pelle: pelleDi(n) }); if (n.startsWith('Ala')) mat.side = THREE.DoubleSide; geo = strati(ge, Math.max(4, Math.round((n.startsWith('Palp') ? 4 : res.n) * (qualita < 1 ? .6 : 1)))); }
      else { const lente = n.startsWith('Lente'), lucido = lente || n.startsWith('Montatura') || n === 'Collare' || n.startsWith('Occhio'); mat = conOmbra(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: q.r, metalness: n === 'Collare' ? 0 : q.m, clearcoat: q.coat, clearcoatRoughness: .1, envMap: env, envMapIntensity: lucido ? 1 : .35, side: n.startsWith('Antenna') || n.startsWith('Ala') || n === 'Piuma' ? THREE.DoubleSide : THREE.FrontSide }), { ...this.look, pelle: pelleDi(n), scuro: n.startsWith('Palp') ? .93 : 1 }); if (H.chi === 'piccione' && n.startsWith('Becco')) { mat.roughness = .8; mat.envMapIntensity = .1; } if (n === 'Collare') { mat.color.setRGB(2.5, 2.75, 3.6); mat.roughness = .55; mat.envMapIntensity = .5; } if (n === 'Montatura neri') mat.color.setRGB(.55, .7, .95); if (lente) { mat.transparent = true; mat.opacity = n.includes('neri') ? .97 : q.alfa; if (n.includes('neri')) { mat.color.setRGB(.12, .15, .2); mat.envMapIntensity = .38; mat.emissive.setRGB(.0085, .0085, .0095); } mat.side = THREE.DoubleSide; mat.depthWrite = false; } }
      const me = new THREE.SkinnedMesh(geo, mat); if (ge.morphAttributes.position) { me.forme = {}; Object.keys(p.forme).forEach((k, i) => { me.forme[k] = i; }); me.updateMorphTargets(); me.morphTargetInfluences = Object.keys(p.forme).map(() => 0); }
      g.add(me); me.updateMatrixWorld(true); me.bind(sk, me.matrixWorld); me.frustumCulled = false; this.pezzi[n] = me;
    }
  }
  // ---- comandi: gradi; x = china avanti, f = piega di lato (su un braccio sinistro: lo alza in fuori), z = gira
  riposo() { for (const n in this.ossa) { const b = this.ossa[n]; b.position.copy(b.userData.riposo); b.quaternion.identity(); b.scale.set(1, 1, 1); } for (const n in this.pezzi) { const m = this.pezzi[n].morphTargetInfluences; if (m) m.fill(0); } }
  r(n, x = 0, f = 0, z = 0) { this.ossa[n].quaternion.premultiply(_q.setFromEuler(_e.set(x * GR, -f * GR, z * GR, 'ZXY'))); return this; }
  due(n, x = 0, f = 0, z = 0) { this.r(n + '.L', x, f, z); this.r(n + '.R', x, -f, -z); return this; }          // specchiato sui due lati
  p(n, x = 0, avanti = 0, alto = 0) { this.ossa[n].position.add(_v.set(x, -avanti, alto)); return this; }
  s(n, x, y = x, z = x) { this.ossa[n].scale.set(x, y, z); return this; }
  blocca(n, P) { const pa = _rot(this.mat(this.info[n].padre)).invert(); this.ossa[n].position.add(P.clone().sub(this.dove(n)).applyQuaternion(pa)); return this; }          // l'osso resta inchiodato nel punto P, qualunque cosa faccia il corpo
  schiaccia(n, s) { return this.s(n, 1 / Math.sqrt(1 - s), 1 / Math.sqrt(1 - s), 1 - s); }
  // quanto si sposta la pelle vicino a un osso quando una forma è tutta accesa (le cose piantate nel corpo la seguono)
  spinta(n, k) { const o = this.info[n].t || this.info[n].c, P = V(o.x, o.y, o.z); let r = V(), m = 1e9; const v = V(); for (const q in this.pezzi) { const me = this.pezzi[q]; if (!me.forme || !(k in me.forme)) continue; const p = me.geometry.attributes.position, d = me.geometry.morphAttributes.position[me.forme[k]]; for (let i = 0; i < p.count; i++) { const l = v.fromBufferAttribute(p, i).distanceToSquared(P); if (l < m) { m = l; r = V().fromBufferAttribute(d, i); } } } return r; }
  forma(k, v) { for (const n in this.pezzi) { const m = this.pezzi[n]; if (m.forme && k in m.forme) m.morphTargetInfluences[m.forme[k]] = v; } return this; }
  mat(n) { const b = this.ossa[n]; b.updateMatrix(); const pa = this.info[n].padre; return pa ? this.mat(pa).multiply(b.matrix) : b.matrix.clone(); }
  dove(n, coda = false) { const M = this.mat(n), i = this.info[n]; return coda ? i.c.clone().sub(i.t).applyMatrix4(M) : V().setFromMatrixPosition(M); }          // nel modello
  mondo(n, coda = false) { this.G.updateMatrixWorld(true); return this.dove(n, coda).applyMatrix4(this.g.matrixWorld); }
  punta(n, P, k = 1) {          // l'osso guarda il punto P (modello); k = quanto
    if (k < .002) return this; const qz = this.ossa[n].quaternion.clone(), pq = _rot(this.mat(this.info[n].padre)), A = this.dove(n), i = this.info[n], d = i.c.clone().sub(i.t).normalize().applyQuaternion(pq.clone().multiply(this.ossa[n].quaternion)); const w = new THREE.Quaternion().setFromUnitVectors(d, P.clone().sub(A).normalize()).multiply(pq.clone().multiply(this.ossa[n].quaternion)); this.ossa[n].quaternion.copy(pq.invert().multiply(w)); if (k < 1) this.ossa[n].quaternion.copy(qz.slerp(this.ossa[n].quaternion, k)); return this;
  }
  piatto(n, x = 0, z = 0) { this.ossa[n].quaternion.copy(_rot(this.mat(this.info[n].padre)).invert().multiply(_q.setFromEuler(_e.set(x * GR, 0, z * GR, 'ZXY')))); return this; }          // il piede resta parallelo a terra
  arto(su, giu, P, polo, k = 1) {          // la fine di 'giu' arriva in P (modello); polo = dove sporge il gomito; k = quanto (0 = lascia com'è)
    if (k < .002) return this; const q0 = this.ossa[su].quaternion.clone(), q1 = this.ossa[giu].quaternion.clone(), A = this.dove(su), a = this.info[giu].t.distanceTo(this.info[su].t), b = this.info[giu].c.distanceTo(this.info[giu].t), d = P.clone().sub(A), L = Math.min(Math.max(d.length(), Math.abs(a - b) + 1e-4), a + b - 1e-4); d.normalize();
    const h = (a * a - b * b + L * L) / (2 * L), p = polo.clone(); p.addScaledVector(d, -p.dot(d)).normalize(); const E = A.clone().addScaledVector(d, h).addScaledVector(p, Math.sqrt(Math.max(a * a - h * h, 0))); this.punta(su, E); this.punta(giu, P); if (k < 1) { this.ossa[su].quaternion.copy(q0.slerp(this.ossa[su].quaternion, k)); this.ossa[giu].quaternion.copy(q1.slerp(this.ossa[giu].quaternion, k)); } return this;
  }
  gomiti() { for (const n of ['L', 'R']) { const a = this.ossa['avambraccio.' + n].quaternion, g = this.ossa['gomito.' + n]; g.quaternion.identity().slerp(a, .5); const k = 1 + .34 * (1 - Math.cos(Math.min(2.2, 2 * Math.acos(Math.min(1, Math.abs(a.w)))) / 1.4)); g.scale.set(k, k, 1); } return this; }
  palpebre(n, G, su, giu, tSu = 0, tGiu = tSu) { const k = n === 'L' ? 1 : -1, c = Math.cos(G * GR), s = Math.sin(G * GR), a = V(c, k * s, 0), r = V(k * s, -c, 0); for (const [o, g, t] of [['palpSu.', su, tSu], ['palpGiu.', giu, tGiu]]) this.ossa[o + n].quaternion.setFromAxisAngle(r, k * t * GR).multiply(_q.setFromAxisAngle(a, -g * GR)); }
  sguardo(n, gira, alza, pup) { const o = this.occhi[n]; o.dir.value.set(0, -1, 0).applyEuler(_e.set(-alza * GR, 0, gira * GR, 'ZXY')); if (pup !== undefined) o.pup.value = pup; }
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = V(), _rot = (M) => { const q = new THREE.Quaternion(); M.decompose(V(), q, V()); return q; };
export async function creaCorpo(chi, R, qualita = 1) {
  const [buf, foglio] = await Promise.all([fetch(`/zack/vivo/corpi/${chi}.bin`).then((r) => r.arrayBuffer()), PELLI[chi] ? new THREE.TextureLoader().loadAsync(`/zack/vivo/corpi/${chi}.webp`) : null]); if (foglio) { foglio.colorSpace = THREE.SRGBColorSpace; foglio.anisotropy = 4; foglio.generateMipmaps = false; foglio.minFilter = THREE.LinearFilter; }
  const nh = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, nh))); return new Corpo(H, ([o, n, t]) => new TIPI[t](buf, 4 + nh + o, n), ambiente(R), qualita, foglio);
}
