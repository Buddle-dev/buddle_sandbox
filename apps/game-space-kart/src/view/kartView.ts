import * as THREE from 'three'
import { Track, newFrame, place, clamp } from '../sim/track.ts'
import { TIER_T, type Kart } from '../sim/race.ts'
import { makeDriver, type Driver } from './racers.ts'
import { toon, addOutline } from './toon.ts'
import { Ribbon, type BounceStars, type Sparks, type Puffs, type Rings, CANDY } from './fx.ts'
import { GLSL, time } from './road.ts'

export interface FX { stars: BounceStars; sparks: Sparks; puffs: Puffs; rings: Rings }
export const TIER_C = [0xffffff, 0x58c8ff, 0xffa63d, 0xff6be0]
const V = () => new THREE.Vector3(), a = V(), b = V(), vel = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0)
const flameMat = new THREE.ShaderMaterial({
  uniforms: { uTime: time }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 u; uniform float uTime; ${GLSL} void main(){ float y = 1.-u.y; float n = sin(u.x*25.+uTime*30.)*.08 + sin(u.x*44.-uTime*47.)*.05; float k = smoothstep(1.,.2,y+n); vec3 c = mix(vec3(1.,.35,.75), vec3(.4,.85,1.), smoothstep(.75,.25,y+n)); c = mix(c, vec3(1.), smoothstep(.38,.1,y+n)); gl_FragColor = vec4(c*1.5, k); }`,
})
const bubbleMat = () => new THREE.ShaderMaterial({
  uniforms: { uTime: time, uK: { value: 1 } }, transparent: true, depthWrite: false,
  vertexShader: 'varying vec3 n; varying vec3 q; varying vec3 o; void main(){ o=position; vec4 w=modelMatrix*vec4(position,1.); n=normalize(mat3(modelMatrix)*normal); q=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec3 n; varying vec3 q; varying vec3 o; uniform float uTime, uK; ${GLSL} void main(){ float f = clamp(1.-abs(dot(normalize(n),q)),0.,1.); vec3 c = hsv(fract(o.y*.5+o.x*.3+uTime*.2), .45, 1.); float hi = smoothstep(.975,.982,dot(normalize(n), normalize(q+vec3(-.5,.9,.2)))); gl_FragColor = vec4(c + hi, (.1 + .75*pow(f,2.) + hi*.8)*uK); }`,
})

/** 물리 상태 하나를 화면의 카트로 옮긴다 */
export class KartView {
  k: Kart; tr: Track; dr: Driver; f = newFrame(); fwd = V(); up = V(); right = V(); pos = V()
  spinRoot = new THREE.Group(); yaw = 0; roll = 0; pitch = 0; sq = 0; sqv = 0; wheel = 0; flames: THREE.Mesh[] = []; fl = 0; bubble: THREE.Mesh; bub = 0; rib: Ribbon[] = []; acc = 0; face = 0; headAxis?: THREE.Vector3; shadow: THREE.Mesh; tr0 = 0; near = true
  constructor(tr: Track, k: Kart, scene: THREE.Object3D) {
    this.tr = tr; this.k = k; this.dr = makeDriver(k.racer); this.spinRoot.add(this.dr.root); scene.add(this.spinRoot)
    for (const e of this.dr.kart.exhaust) { const g = new THREE.ConeGeometry(.24, 1.7, 14, 6, true).rotateX(Math.PI / 2).translate(0, 0, .85), m = new THREE.Mesh(g, flameMat); m.position.copy(e); m.rotation.x = -.25; this.dr.kart.body.add(m); this.flames.push(m) }
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(2.05, 32, 24), bubbleMat()); this.bubble.position.y = .95; this.spinRoot.add(this.bubble); this.bubble.renderOrder = 3
    this.rib = [new Ribbon(scene), new Ribbon(scene)]
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x140830, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); this.shadow.matrixAutoUpdate = false; scene.add(this.shadow)
    const h = this.dr.r.bones.Head; if (h && !this.dr.r.head) { this.dr.root.updateMatrixWorld(true); h.parent!.getWorldQuaternion(Q); this.headAxis = UP.clone().applyQuaternion(Q.invert()) }
  }
  dispose(scene: THREE.Object3D) {
    const all = [this.spinRoot, this.shadow, this.rib[0].mesh, this.rib[1].mesh]; scene.remove(...all)
    for (const r of all) r.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); if (m.material !== flameMat) (m.material as THREE.Material).dispose(); (o as THREE.SkinnedMesh).skeleton?.dispose() })
  }
  kick(v: number) { this.sqv += v }
  /** 카트 기준 좌표를 월드로 */
  local(x: number, y: number, z: number, o: THREE.Vector3) { return this.dr.root.localToWorld(o.set(x, y, z)) }

  update(dt: number, fx: FX, me: boolean, podium = false) {
    const { k, tr, dr, f } = this; tr.sample(k.s, f); place(f, k.d, k.h, this.pos)
    this.up.copy(f.up); this.fwd.copy(f.tan).multiplyScalar(Math.cos(k.psi)).addScaledVector(f.right, Math.sin(k.psi)); this.right.crossVectors(this.fwd, this.up).normalize()
    const L = (x: number, y: number, r: number) => x + (y - x) * Math.min(1, dt * r)
    this.yaw = L(this.yaw, k.driftDir ? k.driftDir * (.42 + .16 * k.steer * k.driftDir) : k.steer * .13, 8)
    this.roll = L(this.roll, k.driftDir ? -k.driftDir * .05 : k.steer * .07, 8)
    const gh = tr.ground(k.s), slope = !k.air && gh > 0 ? (tr.ground(k.s + .4) - gh) / .4 : 0
    this.pitch = L(this.pitch, k.air ? clamp(k.vh * .028, -.35, .35) : Number.isFinite(slope) && slope > 0 ? Math.atan(slope) : k.boostT > 0 ? .06 : 0, 9)
    this.sqv += (-this.sq * 260 - this.sqv * 15) * dt; this.sq = clamp(this.sq + this.sqv * dt, -.35, .35)
    M.makeBasis(this.right, this.up, a.copy(this.fwd).negate()); this.spinRoot.quaternion.setFromRotationMatrix(M); this.spinRoot.position.copy(this.pos)
    const spin = k.spinT > 0 ? (1 - (k.spinT / 1.15) ** 2) * Math.PI * 4 : k.trickT > 0 ? (1 - k.trickT / .6) * Math.PI * 2 : 0
    dr.root.rotation.set(this.pitch + (k.fallT > 0 ? (1.5 - k.fallT) * 3 : 0), -this.yaw - spin, this.roll, 'YXZ')
    dr.kart.body.scale.set(1 - this.sq * .5, 1 + this.sq, 1 - this.sq * .5)
    dr.kart.body.position.y = Math.sin(time.value * 34 + k.id) * .012 * (k.v > 1 ? 1 : .6)
    this.wheel -= k.v * dt / .42; for (const w of dr.kart.wheels) w.rotation.x = this.wheel
    const st = k.steer - k.driftDir * .7; for (const g of dr.kart.front) g.rotation.y = -st * .5; dr.kart.handle.rotation.z = -k.steer * 1.1
    // 운전자
    const R = dr.r; R.root.rotation.z = L(R.root.rotation.z, (k.steer * .13 + k.driftDir * .13), 7)
    this.face = L(this.face, k.driftDir ? k.driftDir * .6 : k.steer * .45, 7)
    if (R.head) R.head.rotation.y = -this.face; else if (this.headAxis) { const h = R.bones.Head; h.quaternion.setFromAxisAngle(this.headAxis, -this.face).multiply(R.rest.get('Head')!) }
    R.root.scale.y = 1 + Math.sin(time.value * (podium ? 9 : 5) + k.id) * (podium ? .05 : .018) - this.sq * .6
    // 불꽃·보호막·무적
    const bo = k.warp >= 0 ? 1.7 : k.boostT > 0 ? 1.15 : k.starT > 0 ? .8 : 0; this.fl = L(this.fl, bo, bo ? 16 : 7)
    this.flames.forEach((m, i) => { m.visible = this.fl > .03; const w = 1 + Math.sin(time.value * 60 + i * 2) * .12; m.scale.set(this.fl * w, this.fl * w, this.fl * (1.1 + Math.sin(time.value * 47 + i) * .2)) })
    this.bub = L(this.bub, k.shieldT > 0 ? 1 : 0, 9); this.bubble.visible = this.bub > .02; this.bubble.scale.setScalar(Math.max(.01, this.bub * (1 + Math.sin(time.value * 5) * .03))); (this.bubble.material as THREE.ShaderMaterial).uniforms.uK.value = k.shieldT < 2 && k.shieldT > 0 ? .5 + .5 * Math.sin(time.value * 18) : 1
    const fc = new THREE.Color(0); if (k.starT > 0) fc.setHSL(time.value * 1.6 % 1, 1, .5).multiplyScalar(k.starT < 1.5 ? .25 + .3 * Math.sin(time.value * 25) : .5); else if (k.slowT > 0) fc.setRGB(.05, .05, .35)
    for (const m of [...dr.kart.mats, ...R.mats]) m.userData.u.uFlash.value.copy(fc)
    dr.root.visible = !(k.invT > 0 && k.spinT <= 0 && k.starT <= 0 && k.warp < 0 && k.fallT <= 0 && Math.sin(time.value * 40) > .3) || podium

    // 바닥 그림자
    const g = gh === -Infinity || Math.abs(k.d) > tr.half(k.s) ? null : gh; this.shadow.visible = g !== null && k.fallT <= 0
    if (g !== null) { place(f, k.d, g + .04, a); const q = clamp(1 - k.h * .1, .35, 1); M.makeBasis(this.right, this.up, b.copy(this.fwd).negate()); M.scale(b.set(1.15 * q, 1, 1.75 * q)).setPosition(a); this.shadow.matrix.copy(M) }

    // 드리프트: 별, 불꽃, 연기
    dr.root.updateWorldMatrix(true, false)
    const on = !k.air && k.fallT <= 0, dr0 = k.driftDir && on
    this.acc += dt; const tick = this.acc > 1 / 60; if (tick) this.acc = 0
    if (dr0 && tick && this.near) {
      const c = TIER_C[k.tier], vs = k.v * Math.cos(k.psi)
      for (const [i, r] of dr.kart.rear.entries()) {
        this.local(r.x, .15, r.z + .2, a); const outer = (i ? 1 : -1) === -k.driftDir
        for (let j = 0; j < (me ? 3 : 1); j++) { vel.copy(this.fwd).multiplyScalar(k.v * .55 - 4 * Math.random()).addScaledVector(this.right, -k.driftDir * (2 + Math.random() * 7)).addScaledVector(this.up, 2 + Math.random() * 6); fx.sparks.add(a, vel, k.tier === 3 ? CANDY[Math.floor(Math.random() * 6)] : c, .28 + k.tier * .09, .3 + Math.random() * .25, 1) }
        fx.sparks.add(a, vel.copy(this.fwd).multiplyScalar(k.v * .9), c, .9 + k.tier * .3, .09, 0)
        if (Math.random() < .35) fx.puffs.add(a, vel.copy(this.fwd).multiplyScalar(k.v * .35).addScaledVector(this.up, 1.6), .24 + Math.random() * .2, .38, 0xf1eaff)
        // 통통 튀는 별
        if (Math.random() < (me ? .5 + k.tier * .12 : .09) * (outer ? 1.3 : .8)) fx.stars.add(k.s - 1.2, k.d + (i ? .8 : -.8), .4, vs * .62 + Math.random() * 6, -k.driftDir * (4 + Math.random() * 8), 7 + Math.random() * 6, .2 + Math.random() * .17 + k.tier * .03, k.tier === 0 ? CANDY[Math.random() < .7 ? 0 : 2] : CANDY[Math.floor(Math.random() * 6)], 1.5)
      }
    }
    if (this.fl > .3 && tick && this.near) for (const e of dr.kart.exhaust) {
      this.local(e.x, e.y, e.z + .6, a); vel.copy(this.fwd).multiplyScalar(k.v * .5).addScaledVector(this.right, Math.random() * 4 - 2).addScaledVector(this.up, Math.random() * 3)
      fx.sparks.add(a, vel, CANDY[Math.floor(Math.random() * 6)], .4, .4)
      if (Math.random() < .14) fx.stars.add(k.s - 2, k.d + e.x, .8, k.v * .5, Math.random() * 8 - 4, 5 + Math.random() * 5, .22 + Math.random() * .15, CANDY[Math.floor(Math.random() * 6)], 1.3)
    }
    if (k.starT > 0 && tick && this.near) { this.local(Math.random() * 2 - 1, Math.random() * 2, Math.random() * 2 - 1, a); fx.sparks.add(a, vel.copy(this.fwd).multiplyScalar(k.v * .7), CANDY[Math.floor(Math.random() * 6)], .8, .5) }
    const ra = on && (k.driftDir || k.boostT > 0 || k.warp >= 0) ? 1 : 0
    this.rib.forEach((r, i) => { const w = dr.kart.rear[i]; this.local(w.x, .1, w.z, a); r.push(a, this.right, ra); r.mat.uniforms.uR.value = k.boostT > 0 || k.warp >= 0 || k.tier === 3 ? 1 : 0; r.mat.uniforms.uC.value.set(TIER_C[k.tier]); r.update(dt) })
    void TIER_T
  }
}

/** 화면에 떠다니는 아이템(혜성, 블랙홀) */
export function makeComet() {
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.IcosahedronGeometry(.75, 2), toon({ color: 0xffb03a, glow: 0xff5a1f, glowK: .9 })); addOutline(m, .07); g.add(m)
  const t = new THREE.Mesh(new THREE.ConeGeometry(.8, 4, 16, 6, true).rotateX(Math.PI / 2).translate(0, 0, 2), flameMat); g.add(t); return g
}
export function makeHole() {
  const g = new THREE.Group(), c = new THREE.Mesh(new THREE.SphereGeometry(1.05, 28, 20), new THREE.ShaderMaterial({ vertexShader: 'varying vec3 n; void main(){ n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 n; void main(){ float f=1.-n.z; gl_FragColor=vec4(mix(vec3(.02,.0,.06), vec3(1.,.45,1.4), smoothstep(.55,1.,f)),1.); }' })); c.position.y = 1.25; g.add(c)
  const d = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uTime: time }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u=(uv-.5)*2.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float uTime; ${GLSL} void main(){ float r=length(u), a=atan(u.y,u.x); float s=sin(a*3.+9./(r+.2)+uTime*8.)*.5+.5; vec3 c=hsv(fract(.72+r*.35+s*.1),.7,1.); gl_FragColor=vec4(c*(.4+1.2*s), smoothstep(1.,.55,r)*smoothstep(.2,.4,r)); }` })); d.position.y = .3; d.rotation.z = .14; g.add(d)
  const d2 = d.clone(); d2.position.y = 1.25; d2.scale.setScalar(.62); d2.rotation.set(.35, 0, -.3); g.add(d2); return g
}
