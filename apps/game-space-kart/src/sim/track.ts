import { CatmullRomCurve3, Vector3 } from 'three'

/** 트랙은 "중심선 거리 s, 좌우 위치 d, 노면 높이 h" 좌표로 다룬다. 노면이 뒤집혀도 물리가 똑같이 동작한다. */
export interface Frame { pos: Vector3; tan: Vector3; up: Vector3; right: Vector3; k: number }
export interface Range { a: number; b: number }
export interface Pad { s: number; d: number }
export interface Portal { s: number; d: number; end: number }
export interface Spot { s: number; d: number }

const P: [number, number, number][] = [
  [0, 0, 0], [0, 0, -90], [10, 4, -180], [66, 14, -252], [150, 22, -246], [204, 20, -176], [200, 10, -92],
  [246, 4, -26], [326, 8, -42], [386, 22, -108], [404, 36, -200], [372, 46, -292], [290, 52, -352],
  [180, 52, -378], [70, 50, -386], [-40, 44, -380], [-132, 36, -350], [-190, 24, -280], [-170, 14, -204],
  [-104, 8, -160], [-84, 4, -96], [-124, 0, -36], [-190, 2, 14], [-206, 8, 90], [-146, 8, 150], [-60, 3, 142], [-8, 0, 84],
]
const N = 1800
export const PORTAL_R = 5.2
export const RAMP_H = 2.4

export const wrap = (x: number, L: number) => ((x % L) + L) % L
export const angWrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2))
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

export class Track {
  L: number
  n = N
  pos: Vector3[] = []; tan: Vector3[] = []; up: Vector3[] = []; right: Vector3[] = []
  k: Float32Array = new Float32Array(N)
  twist: Range
  ramps: Range[]
  gap: Range
  open: Range[]
  portals: Portal[]
  pads: Pad[]
  boxes: Spot[] = []
  stars: Spot[] = []
  constructor() {
    const curve = new CatmullRomCurve3(P.map(p => new Vector3(...p)), true, 'centripetal')
    curve.arcLengthDivisions = 6000
    this.L = curve.getLength()
    const step = this.L / N
    this.pos = curve.getSpacedPoints(N).slice(0, N)
    const at = <T,>(a: T[], i: number) => a[(i + N) % N]
    const Y = new Vector3(0, 1, 0)
    const up0: Vector3[] = [], r0: Vector3[] = [], kh: number[] = []
    for (let i = 0; i < N; i++) {
      const t = at(this.pos, i + 1).clone().sub(at(this.pos, i - 1)).normalize()
      this.tan.push(t)
      const r = t.clone().cross(Y).normalize(); r0.push(r); up0.push(r.clone().cross(t).normalize())
    }
    for (let i = 0; i < N; i++) kh.push(at(this.tan, i + 1).clone().sub(at(this.tan, i - 1)).dot(r0[i]) / (2 * step))
    this.twist = { a: this.near(12) + 25, b: this.near(15) - 10 }
    for (let i = 0; i < N; i++) {
      let m = 0; for (let j = -22; j <= 22; j++) m += at(kh, i + j) / 45
      const roll = clamp(m * 15, -0.55, 0.55) + Math.PI * 2 * smooth(this.twist.a, this.twist.b, i * step)
      const u = up0[i].clone().multiplyScalar(Math.cos(roll)).addScaledVector(r0[i], Math.sin(roll)).normalize()
      this.up.push(u); this.right.push(this.tan[i].clone().cross(u).normalize())
    }
    for (let i = 0; i < N; i++) this.k[i] = at(this.tan, i + 1).clone().sub(at(this.tan, i - 1)).dot(this.right[i]) / (2 * step)

    const g = this.near(22) + 18
    this.gap = { a: g, b: g + 26 }
    this.ramps = [{ a: g - 13, b: g }, { a: this.near(8) + 8, b: this.near(8) + 20 }]
    this.open = [{ a: this.near(12) - 10, b: this.near(12) + 24 }, { a: g - 40, b: g + 46 }]
    const portal = (s: number, d: number, len: number): Portal => ({ s, d, end: s + len })
    this.portals = [portal(this.near(1) - 20, 3.6, 120), portal(this.twist.a + 20, -3.4, 230), portal(this.near(24) + 10, 0, 120)]
    this.pads = [
      { s: g - 48, d: 0 }, { s: g - 48, d: -5.4 }, { s: g - 48, d: 5.4 },
      { s: this.near(4) - 10, d: 5.5 }, { s: this.near(6) + 16, d: -5 }, { s: this.near(8) - 18, d: 0 },
      { s: this.near(10) - 5, d: -5.5 }, { s: this.near(17) + 5, d: -5.5 }, { s: this.near(19) + 10, d: 5 }, { s: this.near(26) + 20, d: -4 },
    ]
    for (const i of [2.55, 7.3, 11.3, 16.4, 20.6, 25.3]) {
      const s = this.nearF(i); for (const d of [-7, -3.5, 0, 3.5, 7]) this.boxes.push({ s, d })
    }
    const arc = (i: number, n: number, d0: number, d1: number) => {
      const s = this.nearF(i); for (let j = 0; j < n; j++) this.stars.push({ s: s + j * 6, d: d0 + (d1 - d0) * j / (n - 1) })
    }
    arc(3, 9, 2, 6); arc(5, 8, 6, 5); arc(6.6, 7, -4, -5); arc(9, 9, -2, -6); arc(10.6, 7, -6, -5)
    arc(13.6, 10, -5, 5); arc(15.4, 8, -3, -6); arc(17.6, 9, -6, -4); arc(19.4, 6, 4, 6); arc(21, 7, 5, 0); arc(23.2, 8, 4, 6); arc(0.05, 5, -4, -4)
    for (const o of [...this.boxes, ...this.stars, ...this.pads]) o.s = wrap(o.s, this.L)
  }
  /** 제어점 i 근처의 s */
  near(i: number) {
    const p = new Vector3(...P[i % P.length]); let b = 0, bd = 1e9
    this.pos.forEach((q, j) => { const e = q.distanceToSquared(p); if (e < bd) { bd = e; b = j } })
    return b * this.L / N
  }
  nearF(x: number) {
    const i = Math.floor(x), a = this.near(i); let b = this.near(i + 1); if (b < a) b += this.L
    return wrap(a + (b - a) * (x - i), this.L)
  }
  sample(s: number, o: Frame): Frame {
    const f = wrap(s, this.L) / this.L * N, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f)
    o.pos.lerpVectors(this.pos[i], this.pos[j], t)
    o.tan.lerpVectors(this.tan[i], this.tan[j], t).normalize()
    o.up.lerpVectors(this.up[i], this.up[j], t).normalize()
    o.right.crossVectors(o.tan, o.up).normalize()
    o.k = this.k[i] + (this.k[j] - this.k[i]) * t
    return o
  }
  curv(s: number) { return this.k[Math.floor(wrap(s, this.L) / this.L * N) % N] }
  half(s: number) {
    s = wrap(s, this.L); const { a, b } = this.twist
    return 10 - 1.4 * smooth(a - 40, a, s) * (1 - smooth(b, b + 40, s))
  }
  in(r: Range, s: number) { return s >= r.a && s <= r.b }
  isOpen(s: number) { s = wrap(s, this.L); return this.open.some(r => this.in(r, s)) }
  /** 노면 높이. 끊긴 구간은 -Infinity */
  ground(s: number) {
    s = wrap(s, this.L)
    if (s > this.gap.a && s < this.gap.b) return -Infinity
    for (const r of this.ramps) if (this.in(r, s)) { const t = (s - r.a) / (r.b - r.a); return RAMP_H * t * t * (1.6 - .6 * t) }
    return 0
  }
  /** a에서 b까지 앞으로 가는 부호 있는 최단 거리 */
  delta(a: number, b: number) { let x = wrap(b - a, this.L); if (x > this.L / 2) x -= this.L; return x }
}
export const newFrame = (): Frame => ({ pos: new Vector3(), tan: new Vector3(), up: new Vector3(), right: new Vector3(), k: 0 })
export const place = (f: Frame, d: number, h: number, out: Vector3) => out.copy(f.pos).addScaledVector(f.right, d).addScaledVector(f.up, h)
