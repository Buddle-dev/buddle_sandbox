import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Track, newFrame, place, PORTAL_R, RAMP_H, wrap } from '../sim/track.ts'
import { toon, addOutline, starGeo, outlineMat } from './toon.ts'

export const time = { value: 0 }
export const GLSL = `
float h1(vec2 p){ p = fract(p*vec2(123.34, 345.45)); p += dot(p, p+34.345); return fract(p.x*p.y); }
vec3 hsv(float h, float s, float v){ vec3 k = clamp(abs(mod(h*6.+vec3(0,4,2),6.)-3.)-1.,0.,1.); return v*mix(vec3(1.), k*k*(3.-2.*k), s); }
float star5(vec2 p, float r){ float a = atan(p.x, p.y), k = 6.28318/5.; a = mod(a+k*.5, k)-k*.5; vec2 q = length(p)*vec2(cos(a), abs(sin(a))); q -= r*vec2(1.,0.); vec2 e = r*vec2(-.62,.36); float h = clamp(dot(q,e)/dot(e,e),0.,1.); q -= e*h; return length(q)*sign(q.y*-e.x + q.x*e.y > 0. ? 1. : -1.); }
`
const m4 = new THREE.Matrix4(), f = newFrame(), f2 = newFrame(), V = () => new THREE.Vector3()

export interface RoadView { group: THREE.Group; boxes: THREE.InstancedMesh; boxStar: THREE.InstancedMesh; stars: THREE.InstancedMesh; starsLine: THREE.InstancedMesh; tunnels: THREE.Mesh[]; portals: THREE.Group[]; update(t: number, dt: number): void; gateY: THREE.Object3D }

export function buildRoad(tr: Track): RoadView {
  const group = new THREE.Group(), n = tr.n, step = tr.L / n
  const isGap = (i: number) => { const s = wrap(i, n) * step; return s > tr.gap.a && s < tr.gap.b }

  // ── 노면 ─────────────────────────────
  const X = 12, cols = X + 1, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], under: number[] = [], uN: number[] = [], uUv: number[] = [], uIdx: number[] = []
  const p = V()
  for (let i = 0; i <= n; i++) {
    const s = i * step; tr.sample(s, f); const w = tr.half(s)
    for (let j = 0; j <= X; j++) { const x = j / X * 2 - 1; place(f, x * w, 0, p); pos.push(p.x, p.y, p.z); nor.push(f.up.x, f.up.y, f.up.z); uv.push(x, s) }
    const prof: [number, number][] = [[-w, 0], [-w - .35, -.35], [-w * .72, -1.5], [0, -2.1], [w * .72, -1.5], [w + .35, -.35], [w, 0]]
    prof.forEach(([d, h], j) => { place(f, d, h, p); under.push(p.x, p.y, p.z); const q = f.right.clone().multiplyScalar(d / w).addScaledVector(f.up, j === 0 || j === 6 ? .2 : -.8).normalize(); uN.push(q.x, q.y, q.z); uUv.push(j / 6, s) })
    if (i < n && !isGap(i) && !isGap(i + 1)) {
      for (let j = 0; j < X; j++) { const a = i * cols + j; idx.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols) }
      for (let j = 0; j < 6; j++) { const a = i * 7 + j; uIdx.push(a, a + 7, a + 1, a + 1, a + 7, a + 8) }
    }
  }
  const mk = (P: number[], N: number[], U: number[], I: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g }
  const road = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  road.onBeforeCompile = s => {
    s.uniforms.uTime = time; s.uniforms.uL = { value: tr.L }
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vR; varying vec3 vW;\nvoid main() { vR = uv; vW = position;')
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec2 vR; varying vec3 vW; uniform float uTime; uniform float uL; vec3 roadGlow;\n${GLSL}\nvoid main() {`)
      .replace('#include <map_fragment>', `
        float x = vR.x, s = vR.y;
        float band = (x*.5+.5)*7., bi = min(floor(band), 6.), bf = band - bi, aw = fwidth(band)*1.2;
        vec3 A = hsv(bi/7.*.86, .92, 1.), B = hsv(min(bi+1.,6.)/7.*.86, .92, 1.);
        vec3 c = mix(A, B, smoothstep(1.-aw-.03, 1.03, bf));
        float ln = 1. - smoothstep(0., .035+aw, min(bf, 1.-bf));
        float ts = s/5. + mod(bi, 2.)*.5, ti = floor(ts), tf = fract(ts), tw = fwidth(ts)*1.2;
        float far = smoothstep(.9, .15, tw);
        c *= .86 + .2*h1(vec2(bi, ti))*far;
        float jt = (1. - smoothstep(0., .02+tw, min(tf, 1.-tf)))*far;
        c = mix(c, vec3(1.), (ln*.5 + jt*.22));
        c = mix(c, c*vec3(.75,.7,1.), .35*smoothstep(.55, 1., abs(x)));
        roadGlow = c*.17;
        float pu = fract(s/90. - uTime*.55); roadGlow += c*pow(pu, 14.)*1.1;           // 앞으로 흐르는 빛
        vec2 sc = vec2(x*10., s)/2.1, si = floor(sc), sf = fract(sc)-.5; float r = h1(si+3.7);
        if (r > .7) { vec2 o = (vec2(h1(si+9.1), h1(si+5.3))-.5)*.5; float tk = .5+.5*sin(uTime*(2.+r*4.)+r*90.); float sd = star5(sf-o, .13+.1*h1(si)); roadGlow += (1.-smoothstep(0., .03, sd))*tk*vec3(1.,.97,.8)*1.1*far; }
        roadGlow += smoothstep(.945, .975, abs(x))*vec3(.9,.85,1.)*1.1;
        float ck = s < 3.4 ? 1. : 0.;                                                    // 출발선
        if (ck > .5) { float q = mod(floor(x*12.) + floor(s/1.13), 2.); c = mix(vec3(.12,.07,.25), vec3(1.), q); roadGlow = c*.35; }
        diffuseColor.rgb = c*c*.5;`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += roadGlow; vec3 vv = normalize(vViewPosition); totalEmissiveRadiance += vec3(.45,.4,.9)*pow(clamp(1.-abs(dot(normal, vv)),0.,1.), 4.)*.4;`)
  }
  const rm = new THREE.Mesh(mk(pos, nor, uv, idx), road); rm.receiveShadow = true; rm.frustumCulled = false; group.add(rm)
  const um = new THREE.ShaderMaterial({
    uniforms: { uTime: time }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 u; varying vec3 n; void main(){ u=uv; n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; varying vec3 n; uniform float uTime; ${GLSL} void main(){ float k = smoothstep(.0,.9,abs(u.x-.5)*2.); vec3 c = mix(vec3(.12,.06,.32), vec3(.38,.2,.8), k); float rib = smoothstep(.42,.5,abs(fract(u.y/9.)-.5)); c = mix(c, hsv(fract(u.y/420.+uTime*.05), .55, 1.), rib*.75); c += vec3(.5,.35,.9)*pow(clamp(1.-abs(n.z),0.,1.),3.)*.5; gl_FragColor = vec4(c,1.); }`,
  })
  const ub = new THREE.Mesh(mk(under, uN, uUv, uIdx), um); ub.frustumCulled = false; group.add(ub)

  // ── 난간과 별 가로등 ─────────────────
  const railG: THREE.BufferGeometry[] = [], posts: THREE.Matrix4[] = []
  for (const side of [-1, 1]) {
    let run: THREE.Vector3[] = []
    const flush = () => { if (run.length > 3) railG.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(run), run.length * 2, .17, 6)); run = [] }
    for (let i = 0; i <= n; i += 3) { const s = i * step; if (tr.isOpen(s)) { flush(); continue } tr.sample(s, f); run.push(place(f, side * (tr.half(s) + .15), .78, V())) }
    flush()
    for (let s = 6; s < tr.L; s += 15) {
      if (tr.isOpen(s)) continue
      tr.sample(s, f); place(f, side * (tr.half(s) + .15), .4, p); posts.push(new THREE.Matrix4().makeBasis(f.right, f.up, f.tan.clone().negate()).setPosition(p))
    }
  }
  const rail = new THREE.Mesh(mergeGeometries(railG)!, new THREE.ShaderMaterial({
    uniforms: { uTime: time }, vertexShader: 'varying vec3 w; varying vec3 n; void main(){ w=position; n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 w; varying vec3 n; uniform float uTime; ${GLSL} void main(){ vec3 c = hsv(fract((w.x+w.z)*.004 + w.y*.01 - uTime*.12), .5, 1.); gl_FragColor = vec4(c*(.75+.75*smoothstep(.3,.9,n.z)), 1.); }`,
  })); rail.frustumCulled = false; group.add(rail)
  const postM = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.13, .7, 4, 8), toon({ color: 0x6a55c9 }), posts.length)
  const lampG = starGeo(.42, .35).translate(0, 1.2, 0), lamp = new THREE.InstancedMesh(lampG, toon({ color: 0xffd84a, glow: 0xffa51f, glowK: .55, spec: .6 }), posts.length)
  lampG.computeVertexNormals(); const lampO = new THREE.InstancedMesh(outlineGeo(lampG), outlineMat(.05), posts.length)
  posts.forEach((m, i) => { postM.setMatrixAt(i, m); lamp.setMatrixAt(i, m); lampO.setMatrixAt(i, m) }); for (const x of [postM, lamp, lampO]) { x.frustumCulled = false; group.add(x) }

  // ── 점프대 / 가속 발판 ───────────────
  const strip = (a: number, b: number, d0: number, d1: number, h: (s: number) => number, mat: THREE.Material, side = false) => {
    const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], q = Math.max(4, Math.ceil((b - a) / 1))
    for (let i = 0; i <= q; i++) { const s = a + (b - a) * i / q; tr.sample(s, f); for (const [j, d] of [d0, d1].entries()) { place(f, d, h(s), p); P.push(p.x, p.y, p.z); N.push(f.up.x, f.up.y, f.up.z); U.push(j, i / q * (b - a)) } if (i < q) { const c = i * 2; I.push(c, c + 1, c + 2, c + 1, c + 3, c + 2) } }
    if (side) for (const j of [0, 1]) for (let i = 0; i < q; i++) { const c = P.length / 3; for (const k of [i, i + 1]) { const s = a + (b - a) * k / q; tr.sample(s, f); for (const hh of [h(s), 0]) { place(f, [d0, d1][j], hh, p); P.push(p.x, p.y, p.z); N.push(f.right.x, f.right.y, f.right.z); U.push(.5, 0) } } I.push(c, c + 1, c + 2, c + 1, c + 3, c + 2) }
    const m = new THREE.Mesh(mk(P, N, U, I), mat); m.frustumCulled = false; group.add(m); return m
  }
  const chev = (c0: string, c1: string) => new THREE.ShaderMaterial({
    uniforms: { uTime: time }, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float uTime; void main(){ float v = fract(u.y*.32 + abs(u.x-.5)*.95 - uTime*2.2); float k = smoothstep(.45,.5,v)*(1.-smoothstep(.95,1.,v)); vec3 c = mix(${c0}, ${c1}, k); float e = smoothstep(.44,.47,abs(u.x-.5)); c = mix(c, vec3(1.3), e); gl_FragColor = vec4(c,1.); }`,
  })
  const padMat = chev('vec3(.95,.25,.05)', 'vec3(1.7,1.35,.25)'), rampMat = chev('vec3(.1,.35,.9)', 'vec3(.55,1.5,1.6)')
  for (const q of tr.pads) strip(q.s - 2.8, q.s + 2.8, q.d - 2.1, q.d + 2.1, () => .05, padMat)
  for (const r of tr.ramps) { const w = tr.half(r.b) - .2; strip(r.a, r.b - .02, -w, w, s => Math.min(RAMP_H, tr.ground(Math.min(s, r.b - .03))) + .03, rampMat, true) }

  // ── 포털 ─────────────────────────────
  const portals: THREE.Group[] = [], tunnels: THREE.Mesh[] = []
  tr.portals.forEach((q, i) => {
    const g = new THREE.Group(); tr.sample(q.s, f); place(f, q.d, 4.1, p); g.matrixAutoUpdate = false
    g.matrix.makeBasis(f.right, f.up, f.tan.clone().negate()).setPosition(p); group.add(g); portals.push(g)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(PORTAL_R, .55, 14, 48), toon({ color: 0x8f6bff, spec: .8, glow: 0x4a1fd0, glowK: .6 })); addOutline(ring, .09); g.add(ring)
    const disc = new THREE.Mesh(new THREE.CircleGeometry(PORTAL_R - .2, 48), new THREE.ShaderMaterial({
      uniforms: { uTime: time, uH: { value: i * .27 } }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
      vertexShader: 'varying vec2 u; void main(){ u=(uv-.5)*2.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 u; uniform float uTime, uH; ${GLSL} void main(){ float r = length(u), a = atan(u.y,u.x); float z = .35/(r+.06); float sp = sin(a*3. + z*5. - uTime*7.)*.5+.5, s2 = sin(a*5. - z*7. - uTime*9.)*.5+.5; vec3 c = hsv(fract(z*.16 + uH + uTime*.1 + sp*.1), .62, 1.); c = c*(.35+.9*smoothstep(.45,.55,sp)) + vec3(1.)*smoothstep(.8,.95,s2)*.5; c += vec3(1.,.95,1.)*pow(max(0.,1.-r*1.5),2.)*2.2; gl_FragColor = vec4(c, smoothstep(1.,.93,r)*.93); }`,
    })); g.add(disc)
    const orb = new THREE.Group(); for (let j = 0; j < 8; j++) { const a = j / 8 * Math.PI * 2, st = new THREE.Mesh(starGeo(.62), toon({ color: j % 2 ? 0xffe14d : 0xff8ad0, glow: j % 2 ? 0xffa000 : 0xff3fa0, glowK: .5, spec: .6 })); st.position.set(Math.cos(a) * (PORTAL_R + .1), Math.sin(a) * (PORTAL_R + .1), .3); addOutline(st, .07); orb.add(st) } g.add(orb); g.userData.orb = orb
    // 웜홀 내부 터널: 플레이어가 통과하는 동안에만 보인다
    const P: number[] = [], U: number[] = [], I: number[] = [], R = 14, S = 40, len = q.end - q.s + 6, m = Math.ceil(len / 3)
    for (let a = 0; a <= m; a++) { const s = q.s - 4 + len * a / m; tr.sample(s, f2); for (let b = 0; b <= S; b++) { const t = b / S * Math.PI * 2; place(f2, Math.cos(t) * R, Math.sin(t) * R * .92 + 5, p); P.push(p.x, p.y, p.z); U.push(b / S, s - q.s); if (a < m && b < S) { const c = a * (S + 1) + b; I.push(c, c + 1, c + S + 1, c + 1, c + S + 2, c + S + 1) } } }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); tg.setIndex(I)
    const tm = new THREE.Mesh(tg, new THREE.ShaderMaterial({
      uniforms: { uTime: time, uA: { value: 0 }, uLen: { value: len }, uH: { value: i * .27 } }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 u; uniform float uTime, uA, uLen, uH; ${GLSL} void main(){
        float tw = u.x + u.y*.004; float n = 40., i = floor(fract(tw)*n), fx = fract(fract(tw)*n);
        float r = h1(vec2(i, 3.)), z = u.y*(.012+.02*r) - uTime*(-1.6-2.2*r) + r*7.; float st = smoothstep(.0,.75,fract(z))*smoothstep(1.,.93,fract(z))*smoothstep(.5,.15,abs(fx-.5));
        vec3 bg = mix(vec3(.1,.02,.32), vec3(.32,.06,.55), .5+.5*sin(u.y*.09 + uTime*5. + sin(u.x*12.566)*1.5));
        vec3 c = bg + hsv(fract(u.x*1. + u.y*.003 + uH + uTime*.15), .6, 1.)*st*1.5;
        float rg = smoothstep(.9,1.,sin(u.y*.22 + uTime*16.)); c += hsv(fract(u.y*.01+uTime*.4), .5, 1.)*rg*.55;
        c += vec3(1.,.95,1.)*smoothstep(uLen-55., uLen-6., u.y)*1.6;
        gl_FragColor = vec4(c, uA*smoothstep(-6., 6., u.y)); }`,
    })); tm.frustumCulled = false; tm.visible = false; tm.renderOrder = -1; group.add(tm); tunnels.push(tm)
  })

  // ── 출발 아치 ────────────────────────
  const gate = new THREE.Group(); tr.sample(1.6, f); gate.matrixAutoUpdate = false; gate.matrix.makeBasis(f.right, f.up, f.tan.clone().negate()).setPosition(f.pos); group.add(gate)
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128; const c = cv.getContext('2d')!
  c.fillStyle = '#2b1a63'; c.fillRect(0, 0, 1024, 128); for (let i = 0; i < 64; i++) for (const y of [0, 7]) if ((i + y) % 2) { c.fillStyle = '#fff'; c.fillRect(i * 16, y * 16, 16, 16) }
  c.font = "84px 'Jua', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffe14d'; c.fillText('★  별똥별 그랑프리  ★', 512, 68)
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8
  for (const x of [-1, 1]) {
    const pl = new THREE.Mesh(new THREE.CapsuleGeometry(.6, 8.6, 6, 16), toon({ color: 0xff7ac2, spec: .7 })); pl.position.set(x * 11.4, 4, 0); addOutline(pl, .09); gate.add(pl)
    const st = new THREE.Mesh(starGeo(1.5), toon({ color: 0xffe14d, glow: 0xffa51f, glowK: .45, spec: .7 })); st.position.set(x * 11.4, 10.2, 0); addOutline(st, .1); gate.add(st)
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(22, 2.75, .7), [0, 1, 2, 3, 4, 5].map(i => i > 3 ? new THREE.MeshBasicMaterial({ map: tx }) : toon({ color: 0x5a3fc0 }))); bar.position.y = 8; addOutline(bar, .1); gate.add(bar)

  // ── 아이템 상자와 별 조각 ────────────
  const boxMat = new THREE.ShaderMaterial({
    uniforms: { uTime: time }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 n; varying vec3 q; varying vec2 u; varying float id; void main(){ u=uv; id=float(gl_InstanceID); vec4 w = modelMatrix*instanceMatrix*vec4(position,1.); n = normalize(mat3(modelMatrix*instanceMatrix)*normal); q = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 n; varying vec3 q; varying vec2 u; varying float id; uniform float uTime; ${GLSL} void main(){ float fr = 1.-abs(dot(normalize(n),q)); vec2 e = abs(u-.5); float ed = smoothstep(.4,.44,max(e.x,e.y)); vec3 c = hsv(fract(uTime*.25 + id*.13 + (u.x+u.y)*.22), .6, 1.); gl_FragColor = vec4(mix(c, vec3(1.25), ed*.8), .3 + .45*fr + ed*.6); }`,
  })
  const nb = tr.boxes.length, boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 1.9, 1.9), boxMat, nb), boxStar = new THREE.InstancedMesh(starGeo(.55), toon({ color: 0xffffff, glow: 0xffe9a0, glowK: .4, spec: .6 }), nb)
  const sg = starGeo(.5), stars = new THREE.InstancedMesh(sg, toon({ color: 0xffd83a, glow: 0xff9d1f, glowK: .5, spec: .8 }), tr.stars.length), starsLine = new THREE.InstancedMesh(outlineGeo(sg), outlineMat(.055), tr.stars.length)
  for (const x of [boxes, boxStar, stars, starsLine]) { x.frustumCulled = false; group.add(x) }
  boxes.renderOrder = 2
  return {
    group, boxes, boxStar, stars, starsLine, tunnels, portals, gateY: gate,
    update(t) { time.value = t; for (const g of portals) { g.userData.orb.rotation.z = t * .7; for (const o of g.userData.orb.children) o.rotation.z = -t * 1.6 } },
  }
}
export function outlineGeo(g: THREE.BufferGeometry) { const o = new THREE.Mesh(g); addOutline(o, 0.01); return g }
void m4
