import * as THREE from 'three'
import { Track, newFrame, place } from '../sim/track.ts'
import { toon, starGeo, outlineMat } from './toon.ts'
import { outlineGeo } from './road.ts'
import { softDot } from './space.ts'

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), F = newFrame(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0)
export const CANDY = [0xffe14d, 0xff7ac2, 0x6fe7ff, 0x9dff7a, 0xffa24d, 0xc79bff]

interface Bs { on: boolean; s: number; d: number; h: number; vs: number; vd: number; vh: number; life: number; max: number; size: number; rx: number; rz: number; wx: number; wz: number; sq: number; n: number; glow: number }
/** 노면에서 통통 튀는 별. 트랙 좌표에서 계산하므로 기울거나 뒤집힌 길에서도 노면에 맞게 튄다 */
export class BounceStars {
  max = 800; a: Bs[] = []; i = 0; mesh: THREE.InstancedMesh; line: THREE.InstancedMesh; tr: Track
  cam = new THREE.Vector3(); onBounce: (s: Bs, pos: THREE.Vector3) => void = () => {}
  constructor(tr: Track, g: THREE.Object3D) {
    this.tr = tr; const geo = starGeo(1, .4)
    this.mesh = new THREE.InstancedMesh(geo, toon({ glow: 0xffffff, glowK: .12, spec: .85, rim: .5 }), this.max); this.line = new THREE.InstancedMesh(outlineGeo(geo), outlineMat(.11), this.max)
    this.line.instanceMatrix = this.mesh.instanceMatrix; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    for (let k = 0; k < this.max; k++) { this.a.push({ on: false, s: 0, d: 0, h: 0, vs: 0, vd: 0, vh: 0, life: 0, max: 1, size: 1, rx: 0, rz: 0, wx: 0, wz: 0, sq: 0, n: 0, glow: 0 }); this.mesh.setMatrixAt(k, ZERO); this.mesh.setColorAt(k, C.set(0xffffff)) }
    this.mesh.frustumCulled = this.line.frustumCulled = false; g.add(this.mesh, this.line)
  }
  add(s: number, d: number, h: number, vs: number, vd: number, vh: number, size: number, color: number, life = 1.7) {
    const k = this.i; this.i = (k + 1) % this.max; const b = this.a[k]
    Object.assign(b, { on: true, s, d, h, vs, vd, vh, size, life, max: life, rx: Math.random() * 6, rz: Math.random() * 6, wx: Math.random() * 10 - 5, wz: Math.random() * 14 - 7, sq: 0, n: 0 })
    this.mesh.setColorAt(k, C.set(color)); this.mesh.instanceColor!.needsUpdate = true
  }
  burst(s: number, d: number, h: number, n: number, sp: number, up: number, size: number, vs = 0) {
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * .4, r = sp * (.6 + Math.random() * .7); this.add(s, d + Math.sign(Math.sin(a)) * .9, h + .3, vs + Math.cos(a) * r, Math.sin(a) * r * 1.25, up * (.6 + Math.random() * .7), size * .72 * (.7 + Math.random() * .7), CANDY[i % 6], 1.5 + Math.random() * .7) }
  }
  update(dt: number) {
    for (let k = 0; k < this.max; k++) {
      const b = this.a[k]; if (!b.on) continue
      b.life -= dt; if (b.life <= 0) { b.on = false; this.mesh.setMatrixAt(k, ZERO); continue }
      b.vh -= 24 * dt; b.s += b.vs * dt; b.d += b.vd * dt; b.h += b.vh * dt; b.vs *= 1 - .7 * dt; b.vd *= 1 - .5 * dt; b.rx += b.wx * dt; b.rz += b.wz * dt; b.sq = Math.max(0, b.sq - dt * 5)
      this.tr.sample(b.s, F); const g = this.tr.ground(b.s), r = b.size * .75
      if (b.h < g + r && b.vh < 0 && Math.abs(b.d) < this.tr.half(b.s) && b.h > g - 1.5) { b.h = g + r; b.vh = Math.max(4.5, -b.vh * .74); b.sq = 1; b.n++; b.wz *= -1; place(F, b.d, g + .06, P); this.onBounce(b, P) }
      place(F, b.d, b.h, P); const fade = Math.min(1, b.life / .3, (b.max - b.life) / .08) * Math.min(1, Math.max(0, (P.distanceTo(this.cam) - 2.2) / 4)), /* 카메라 앞은 가리지 않게 */ st = 1 + Math.abs(b.vh) * .018 - b.sq * .45, wd = 1 + b.sq * .4
      S.set(b.size * fade * wd, b.size * fade * st, b.size * fade * wd)
      M.makeBasis(F.right, F.up, F.tan); Q.setFromRotationMatrix(M.makeBasis(F.right, F.up, F.tan.negate())); Q.multiply(new THREE.Quaternion().setFromEuler(E.set(0, b.rx, b.rz * .6)))
      this.mesh.setMatrixAt(k, M.compose(P, Q, S))
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** 빛나는 불꽃 입자 */
export class Sparks {
  n = 2600; i = 0; p: Float32Array; v: Float32Array; c: Float32Array; z: Float32Array; life: Float32Array; max: Float32Array; size: Float32Array; drag: Float32Array; geo = new THREE.BufferGeometry(); pts: THREE.Points
  constructor(g: THREE.Object3D) {
    const n = this.n; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.z = new Float32Array(n); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.size = new Float32Array(n); this.drag = new Float32Array(n)
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); this.geo.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); this.geo.setAttribute('z', new THREE.BufferAttribute(this.z, 1))
    this.pts = new THREE.Points(this.geo, new THREE.ShaderMaterial({ uniforms: { uM: { value: softDot() }, uH: { value: 900 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 color; attribute float z; varying vec3 c; uniform float uH; void main(){ c=color; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize = z*uH/max(-m.z,.5); gl_Position = z>0. ? projectionMatrix*m : vec4(2.,2.,2.,1.); }', fragmentShader: 'varying vec3 c; uniform sampler2D uM; void main(){ float a = texture2D(uM,gl_PointCoord).a; gl_FragColor=vec4(c*(1.+a*.9), a); }' }))
    this.pts.frustumCulled = false; g.add(this.pts)
  }
  add(p: THREE.Vector3, v: THREE.Vector3, color: THREE.ColorRepresentation, size: number, life: number, drag = 1.5) {
    const k = this.i; this.i = (k + 1) % this.n; p.toArray(this.p, k * 3); v.toArray(this.v, k * 3); C.set(color).toArray(this.c, k * 3); this.size[k] = size; this.life[k] = this.max[k] = life; this.drag[k] = drag
  }
  update(dt: number) {
    const { p, v, life } = this
    for (let k = 0; k < this.n; k++) { if (life[k] <= 0) { this.z[k] = 0; continue } life[k] -= dt; const g = Math.exp(-this.drag[k] * dt), j = k * 3; v[j] *= g; v[j + 1] *= g; v[j + 2] *= g; p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt; this.z[k] = this.size[k] * Math.max(0, life[k] / this.max[k]) }
    for (const a of ['position', 'color', 'z']) this.geo.getAttribute(a).needsUpdate = true
  }
}

/** 만화풍 뭉게 연기와 바닥 충격파 고리 */
export class Puffs {
  n = 160; i = 0; cam = new THREE.Vector3(); a = Array.from({ length: 160 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 1, l: 1, z: 1 })); m: THREE.InstancedMesh
  constructor(g: THREE.Object3D) { this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), toon({ glow: 0x554a88, glowK: .5, rim: .3 }), this.n); for (let i = 0; i < this.n; i++) { this.m.setMatrixAt(i, ZERO); this.m.setColorAt(i, C.set(0xffffff)) } this.m.frustumCulled = false; g.add(this.m) }
  add(p: THREE.Vector3, v: THREE.Vector3, z: number, l: number, c: number) { const o = this.a[this.i]; o.p.copy(p); o.v.copy(v); o.t = 0; o.l = l; o.z = z; this.m.setColorAt(this.i, C.set(c)); this.m.instanceColor!.needsUpdate = true; this.i = (this.i + 1) % this.n }
  update(dt: number) { this.a.forEach((o, i) => { if (o.t >= o.l) return; o.t += dt; const k = Math.min(1, o.t / o.l); o.p.addScaledVector(o.v, dt); o.v.multiplyScalar(1 - 2.5 * dt); this.m.setMatrixAt(i, k >= 1 ? ZERO : M.compose(o.p, Q.identity(), S.setScalar(o.z * Math.min(1, Math.max(0, (o.p.distanceTo(this.cam) - 3) / 4)) * Math.sin(Math.min(1, k * 1.15 + .12) * Math.PI)))) }); this.m.instanceMatrix.needsUpdate = true }
}
export class Rings {
  n = 60; i = 0; a = Array.from({ length: 60 }, () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), t: 1, l: 1, z: 1, c: new THREE.Color() })); m: THREE.InstancedMesh
  constructor(g: THREE.Object3D) { this.m = new THREE.InstancedMesh(new THREE.RingGeometry(.78, 1, 36), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), this.n); for (let i = 0; i < this.n; i++) { this.m.setMatrixAt(i, ZERO); this.m.setColorAt(i, C.set(0)) } this.m.frustumCulled = false; g.add(this.m) }
  add(p: THREE.Vector3, normal: THREE.Vector3, z: number, l: number, c: number) { const o = this.a[this.i]; this.i = (this.i + 1) % this.n; o.p.copy(p); o.q.setFromUnitVectors(S.set(0, 0, 1), normal); o.t = 0; o.l = l; o.z = z; o.c.set(c) }
  update(dt: number) { this.a.forEach((o, i) => { if (o.t >= o.l) return; o.t += dt; const k = Math.min(1, o.t / o.l); this.m.setMatrixAt(i, k >= 1 ? ZERO : M.compose(o.p, o.q, S.setScalar(o.z * (1 - (1 - k) ** 3)))); this.m.setColorAt(i, C.copy(o.c).multiplyScalar((1 - k) * 1.3)) }); this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor!.needsUpdate = true }
}

/** 바퀴 뒤로 이어지는 빛 띠 */
export class Ribbon {
  n = 44; pts: { p: THREE.Vector3; u: THREE.Vector3; a: number }[] = []; geo = new THREE.BufferGeometry(); mesh: THREE.Mesh; pos: Float32Array; al: Float32Array; mat: THREE.ShaderMaterial; w: number
  constructor(g: THREE.Object3D, w = .24) {
    this.w = w; const n = this.n; this.pos = new Float32Array(n * 6); this.al = new Float32Array(n * 4); const I: number[] = []
    for (let i = 0; i < n - 1; i++) { const c = i * 2; I.push(c, c + 1, c + 2, c + 1, c + 3, c + 2) }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('al', new THREE.BufferAttribute(this.al, 2)); this.geo.setIndex(I)
    this.mat = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(0xffffff) }, uR: { value: 0 }, uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 al; varying vec2 a; void main(){ a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 a; uniform vec3 uC; uniform float uR,uT; void main(){ vec3 r = .5+.5*cos(6.283*(a.y*1.3-uT*1.5+vec3(0.,.33,.67))); gl_FragColor=vec4(mix(uC,r*1.5,uR), a.x*.8); }' })
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; g.add(this.mesh)
  }
  push(p: THREE.Vector3, side: THREE.Vector3, a: number) { const o = this.pts.length >= this.n ? this.pts.pop()! : { p: new THREE.Vector3(), u: new THREE.Vector3(), a: 0 }; o.p.copy(p); o.u.copy(side); o.a = a; this.pts.unshift(o) }
  update(dt: number) {
    this.mat.uniforms.uT.value += dt; let any = false
    for (let i = 0; i < this.n; i++) { const o = this.pts[Math.min(i, this.pts.length - 1)]; if (!o) break; const k = 1 - i / (this.n - 1), w = this.w * (.3 + .7 * k); if (o.a > .01) any = true; for (const s of [0, 1]) { const j = (i * 2 + s) * 3, e = s ? w : -w; this.pos[j] = o.p.x + o.u.x * e; this.pos[j + 1] = o.p.y + o.u.y * e; this.pos[j + 2] = o.p.z + o.u.z * e; this.al[(i * 2 + s) * 2] = o.a * k * k; this.al[(i * 2 + s) * 2 + 1] = i / this.n } }
    this.mesh.visible = any; if (any) { this.geo.getAttribute('position').needsUpdate = true; this.geo.getAttribute('al').needsUpdate = true }
  }
  clear() { this.pts.length = 0 }
}
