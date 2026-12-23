import { Track, angWrap, clamp, wrap, PORTAL_R } from './track.ts'

export const LAPS = 3
export type ItemKind = 'comet' | 'hole' | 'shield' | 'star' | 'bolt'
export const ITEMS: ItemKind[] = ['comet', 'hole', 'shield', 'star', 'bolt']
export type Level = 'easy' | 'normal' | 'hard'
export interface Input { gas: number; steer: number; drift: boolean; boost: boolean; item: boolean }
export type EventType =
  | 'hop' | 'driftStart' | 'driftTier' | 'driftEnd' | 'gaugeFull' | 'boost' | 'pad' | 'portal' | 'portalExit' | 'bump' | 'clash'
  | 'jump' | 'trick' | 'land' | 'fall' | 'respawn' | 'box' | 'item' | 'use' | 'hit' | 'block' | 'star' | 'lap' | 'finish' | 'bolt' | 'boom' | 'rocket'
export interface Ev { t: EventType; k: number; s?: number; d?: number; h?: number; v?: number; kind?: ItemKind; idx?: number }

export interface Kart {
  id: number; racer: number; human: boolean
  s: number; d: number; h: number; lap: number; vh: number; vd: number; psi: number; v: number
  air: boolean; airT: number; steer: number
  driftDir: number; driftT: number; tier: number; gauge: number; boosters: number
  boostT: number; boostPow: number; warp: number; padCd: number
  spinT: number; invT: number; shieldT: number; starT: number; slowT: number; fallT: number
  item: ItemKind | null; rollT: number; trick: number; trickT: number; fromRamp: boolean
  rev: number; rank: number; done: boolean; time: number; best: number; lapStart: number
  in: Input; prev: Input
  ai: { skill: number; lane: number; tgt: number; wait: number; aimT: number; seed: number }
}
export interface Shot { id: number; s: number; d: number; owner: number; target: number; life: number }
export interface Hole { id: number; s: number; d: number; owner: number; arm: number; life: number }

export const VMAX = 47
const GRAV = 27
const noInput = (): Input => ({ gas: 0, steer: 0, drift: false, boost: false, item: false })
/** 드리프트 회전량(rad/s): 기본값 ± 핸들 조절폭 */
export const DR0 = 1.04, DR1 = 0.86
export const TIER_T = [0.65, 1.4, 2.3]

export class Race {
  tr: Track
  karts: Kart[] = []
  shots: Shot[] = []
  holes: Hole[] = []
  boxCd: Float32Array
  starCd: Float32Array
  ev: Ev[] = []
  t = 0            // 출발 신호 이후 시간. 음수면 카운트다운 중
  level: Level
  private uid = 1
  private seed: number
  constructor(tr: Track, order: number[], level: Level, autopilot = false, seed = 7) {
    this.tr = tr; this.level = level; this.seed = seed; this.t = -4
    this.boxCd = new Float32Array(tr.boxes.length); this.starCd = new Float32Array(tr.stars.length)
    const n = order.length
    order.forEach((racer, i) => {
      const slot = i === 0 ? n - 2 : i - 1 >= n - 2 ? i : i - 1 // 플레이어는 뒤쪽에서 출발
      this.karts.push({
        id: i, racer, human: i === 0 && !autopilot, s: wrap(-8 - slot * 6.5, tr.L), d: slot % 2 ? 3.6 : -3.6, h: 0, lap: -1, vh: 0, vd: 0, psi: 0, v: 0,
        air: false, airT: 0, steer: 0, driftDir: 0, driftT: 0, tier: 0, gauge: 0, boosters: 0, boostT: 0, boostPow: 1, warp: -1, padCd: 0,
        spinT: 0, invT: 0, shieldT: 0, starT: 0, slowT: 0, fallT: 0, item: null, rollT: 0, trick: 0, trickT: 0, fromRamp: false,
        rev: 0, rank: slot + 1, done: false, time: 0, best: 0, lapStart: 0, in: noInput(), prev: noInput(),
        ai: { skill: 0.955 + 0.05 * (n - 1 - i) / (n - 1), lane: (i % 3 - 1) * 3, tgt: 0, wait: 1, aimT: 0, seed: this.rnd() },
      })
    })
  }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296 }
  prog(k: Kart) { return k.lap * this.tr.L + k.s }
  emit(t: EventType, k: Kart | number, o: Partial<Ev> = {}) {
    this.ev.push(typeof k === 'number' ? { t, k, ...o } : { t, k: k.id, s: k.s, d: k.d, h: k.h, ...o })
  }

  step(dt: number) {
    this.t += dt
    for (const k of this.karts) {
      if (!k.human) this.think(k, dt)
      if (this.t < 0) { k.rev = k.in.gas > 0 ? k.rev + dt : 0; Object.assign(k.prev, k.in); continue } // 출발 신호 전에는 공회전만
      if (k.rev >= 0) { // 신호 직전(0.6초 안)에 가속을 밟았으면 로켓 스타트
        if (k.rev > 0.03 && k.rev < 0.6) { this.boost(k, 1.1, 1.3); this.emit('rocket', k) }
        k.rev = -1
      }
      this.move(k, dt)
      Object.assign(k.prev, k.in)
    }
    this.collide()
    this.world(dt)
    const o = [...this.karts].sort((a, b) => a.done && b.done ? a.time - b.time : a.done ? -1 : b.done ? 1 : this.prog(b) - this.prog(a))
    o.forEach((k, i) => { k.rank = i + 1 })
  }

  private boost(k: Kart, time: number, pow: number) { if (k.boostT <= 0 || pow >= k.boostPow) k.boostPow = pow; k.boostT = Math.max(k.boostT, time) }

  private move(k: Kart, dt: number) {
    const tr = this.tr, I = k.in
    const dec = (x: number) => Math.max(0, x - dt)
    k.invT = dec(k.invT); k.shieldT = dec(k.shieldT); k.starT = dec(k.starT); k.slowT = dec(k.slowT); k.padCd = dec(k.padCd); k.boostT = dec(k.boostT); k.trickT = dec(k.trickT)
    if (k.rollT > 0) { k.rollT -= dt; if (k.rollT <= 0) { k.item = this.pick(k); this.emit('item', k, { kind: k.item }) } }

    if (k.fallT > 0) {
      k.fallT -= dt; k.vh -= GRAV * dt; k.h += k.vh * dt; k.s = this.adv(k, k.v * 0.5 * dt)
      if (k.fallT <= 0) {
        if (k.s > tr.gap.a - 2 && k.s < tr.gap.b + 6) k.s = tr.gap.b + 6
        Object.assign(k, { h: 3, vh: 0, d: 0, vd: 0, psi: 0, v: 18, air: true, airT: 0, invT: 2.2, driftDir: 0, fallT: 0, fromRamp: false }); this.emit('respawn', k)
      }
      return
    }

    // 조향
    const spinning = k.spinT > 0
    if (spinning) k.spinT -= dt
    const st = spinning ? 0 : clamp(I.steer, -1, 1)
    k.steer += (st - k.steer) * Math.min(1, dt * 11)
    const pressed = I.drift && !k.prev.drift
    if (pressed && !spinning && this.t > 0) {
      if (!k.air) { k.vh = 4.2; k.air = true; k.airT = 0; k.fromRamp = false; this.emit('hop', k) }
      else if (k.fromRamp && !k.trick) { k.trick = 1; k.trickT = 0.6; this.emit('trick', k) }
    }
    if (I.drift && !k.driftDir && !spinning && Math.abs(st) > 0.25 && k.v > 17 && (!k.air || !k.fromRamp)) {
      k.driftDir = Math.sign(st); k.driftT = 0; k.tier = 0; this.emit('driftStart', k)
    }
    if (k.driftDir && (!I.drift || spinning || k.v < 13)) {
      if (!spinning && k.v >= 13 && k.tier > 0) { this.boost(k, 0.35 + k.tier * 0.3, 1.16 + k.tier * 0.05); this.emit('driftEnd', k, { v: k.tier }) } else this.emit('driftEnd', k, { v: 0 })
      k.driftDir = 0; k.driftT = 0; k.tier = 0
    }

    let yaw: number
    const grip = clamp(k.v / 14, -1, 1)
    if (k.driftDir) {
      const into = k.steer * k.driftDir
      yaw = k.driftDir * (DR0 + DR1 * into) * grip
      if (!k.air) {
        k.driftT += dt; k.d -= k.driftDir * 2.4 * dt
        k.gauge += dt * (0.38 + 0.18 * Math.max(0, into)) * (k.boosters >= 2 ? 0 : 1)
        const tier = TIER_T.filter(x => k.driftT > x).length
        if (tier > k.tier) { k.tier = tier; this.emit('driftTier', k, { v: tier }) }
      }
    } else yaw = k.steer * 1.42 * grip
    if (k.air && k.fromRamp) yaw *= 0.45
    if (k.gauge >= 1) { if (k.boosters < 2) { k.boosters++; k.gauge -= 1; this.emit('gaugeFull', k) } else k.gauge = 1 }

    // 속도
    if (I.boost && !k.prev.boost && k.boosters > 0 && !spinning && this.t > 0) { k.boosters--; this.boost(k, 2.1, 1.42); this.emit('boost', k) }
    let top = VMAX * (k.human ? 1 : this.pace(k))
    if (!k.driftDir) top *= 1 - 0.1 * Math.abs(k.steer); else top *= 0.965
    if (k.starT > 0) top *= 1.2
    if (k.slowT > 0) top *= 0.62
    for (const o of this.karts) if (o !== k && !k.driftDir) { const g = tr.delta(k.s, o.s); if (g > 3 && g < 16 && Math.abs(o.d - k.d) < 2) { top *= 1.05; break } }
    const boosting = k.boostT > 0
    if (boosting) top *= k.boostPow
    if (k.warp >= 0) top = 104
    if (spinning) k.v += (4 - k.v) * Math.min(1, dt * 2.2)
    else if (I.gas > 0 || boosting || k.warp >= 0) {
      if (k.v < top) k.v = Math.min(top, k.v + (k.warp >= 0 ? 150 : boosting ? 62 : 10 + 22 * Math.max(0, 1 - k.v / top)) * dt)
      else k.v += (top - k.v) * Math.min(1, dt * 2)
    } else if (I.gas < 0) k.v = k.v > 0 ? Math.max(0, k.v - 48 * dt) - (k.v < 1 ? 1 : 0) * dt * 14 : Math.max(-13, k.v - 14 * dt)
    else k.v -= Math.sign(k.v) * Math.min(Math.abs(k.v), 13 * dt)

    // 이동 (트랙의 휘어짐만큼 상대 방향이 돌아간다)
    const kap = tr.curv(k.s)
    if (k.warp >= 0) { yaw = kap * k.v - k.psi * 5; k.d += (clamp(k.d, -5, 5) - k.d) * dt * 2 + k.steer * 7 * dt }
    const ds = k.v * Math.cos(k.psi) * dt / Math.max(0.25, 1 - k.d * kap)
    k.d += k.v * Math.sin(k.psi) * dt + k.vd * dt
    k.vd *= Math.exp(-5 * dt)
    k.psi = angWrap(k.psi + yaw * dt - kap * ds)
    const s0 = k.s, g0 = tr.ground(k.s)
    k.s = this.adv(k, ds)
    if (k.warp >= 0 && tr.delta(k.s, k.warp) <= 0) { k.warp = -1; this.boost(k, 0.7, 1.3); this.emit('portalExit', k) }

    // 높이와 점프
    const g1 = tr.ground(k.s)
    if (!k.air && g0 > 1 && (g1 === -Infinity || g1 < g0 - 1)) { k.air = true; k.airT = 0; k.fromRamp = true; k.trick = 0; k.h = g0; k.vh = 7.5 + k.v * 0.075; this.emit('jump', k) }
    if (!k.air) { if (g1 === -Infinity) { k.air = true; k.airT = 0; k.vh = 0 } else k.h = g1 }
    if (k.air) {
      k.airT += dt; k.vh -= GRAV * dt; k.h += k.vh * dt
      if (k.h <= g1 && k.vh <= 0 && k.h > g1 - 2.5 && Math.abs(k.d) < tr.half(k.s) + 0.8) {
        const imp = -k.vh; k.air = false; k.h = g1; k.vh = 0
        if (k.fromRamp && k.trick) { this.boost(k, 0.9, 1.3); k.gauge = Math.min(1, k.gauge + 0.25) }
        this.emit('land', k, { v: k.fromRamp ? imp + (k.trick ? 10 : 0) : imp }); k.fromRamp = false; k.trick = 0
      } else if (k.h < -3) return this.fall(k)
    }

    // 난간 / 낙하
    const w = tr.half(k.s) - 1.1, side = Math.sign(k.d)
    if (Math.abs(k.d) > w) {
      if (!tr.isOpen(k.s) || k.warp >= 0) {
        const out = Math.sin(k.psi) * side * Math.max(k.v, 0)
        k.d = side * w
        if (out > 0) {
          if (out > 7) { this.emit('bump', k, { v: out }); k.vd = -side * Math.min(14, 4 + out * 0.5); k.v *= clamp(1 - out * 0.012, 0.65, 0.95); if (out > 17 && k.driftDir) { k.driftDir = 0; k.tier = 0; k.driftT = 0 } }
          else k.v *= 1 - 0.35 * dt
          k.psi = Math.abs(k.psi) < Math.PI / 2 ? -k.psi * 0.25 : k.psi * 0.9
        }
        if (k.vd * side > 0) k.vd *= -0.5
      } else if (Math.abs(k.d) > w + 1.9 && !k.air) return this.fall(k)
    }

    // 발판·포털 (한 스텝에 지나친 구간까지 검사)
    const cross = (s: number) => { const a = tr.delta(s0, s); return a >= 0 && a < ds + 1e-6 }
    if (k.h < 1.6 && k.padCd <= 0) for (const p of tr.pads) { const a = tr.delta(k.s, p.s); if (Math.abs(a) < 3 && Math.abs(p.d - k.d) < 2.5) { this.boost(k, 1.05, 1.32); k.padCd = 0.8; this.emit('pad', k) } }
    if (ds > 0 && k.h < 8) tr.portals.forEach((p, i) => { if (cross(p.s) && Math.abs(p.d - k.d) < PORTAL_R) { k.warp = wrap(p.end, tr.L); k.driftDir = 0; k.driftT = 0; k.tier = 0; k.spinT = 0; k.invT = Math.max(k.invT, 1); this.emit('portal', k, { idx: i }) } })

    // 아이템 사용
    if (I.item && !k.prev.item && k.item && !spinning && this.t > 0) this.use(k)
  }

  private adv(k: Kart, ds: number) {
    const s = k.s + ds, L = this.tr.L
    if (s >= L) {
      k.lap++
      if (k.lap > 0 && !k.done) { const lt = this.t - k.lapStart; if (!k.best || lt < k.best) k.best = lt }
      if (k.lap >= 0) k.lapStart = this.t
      if (k.lap >= LAPS && !k.done) { k.done = true; k.time = this.t; this.emit('finish', k) } else if (k.lap > 0 && !k.done) this.emit('lap', k, { v: k.lap + 1 })
    } else if (s < 0) k.lap--
    return wrap(s, L)
  }
  private fall(k: Kart) { k.fallT = 1.5; k.air = true; k.driftDir = 0; k.tier = 0; k.boostT = 0; k.vh = Math.min(k.vh, 0); this.emit('fall', k) }

  hit(k: Kart, by: number) {
    if (k.invT > 0 || k.starT > 0 || k.fallT > 0 || k.warp >= 0) return false
    if (k.shieldT > 0) { k.shieldT = 0; k.invT = 0.8; this.emit('block', k); return false }
    k.spinT = 1.15; k.invT = 2.8; k.v *= 0.45; k.boostT = 0; if (!k.air) { k.air = true; k.airT = 0; k.vh = 6; k.fromRamp = false }
    this.emit('hit', k, { idx: by }); return true
  }

  private pick(k: Kart): ItemKind {
    const b = (k.rank - 1) / (this.karts.length - 1) // 0 = 1등
    const w = [0.9 + b, 1.5 - b, 1.3 - b * 0.7, 0.1 + b * 1.3, b < 0.3 ? 0 : b * 0.7]
    let r = this.rnd() * w.reduce((a, x) => a + x, 0)
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return ITEMS[i] }
    return 'comet'
  }
  private use(k: Kart) {
    const it = k.item!; k.item = null; this.emit('use', k, { kind: it })
    if (it === 'comet') {
      let target = -1, best = 1e9
      for (const o of this.karts) if (o !== k && !o.done) { const g = this.prog(o) - this.prog(k); if (g > 0 && g < best && g < 420) { best = g; target = o.id } }
      this.shots.push({ id: this.uid++, s: wrap(k.s + 3, this.tr.L), d: k.d, owner: k.id, target, life: 5 })
    } else if (it === 'hole') this.holes.push({ id: this.uid++, s: wrap(k.s - 5, this.tr.L), d: k.d, owner: k.id, arm: 0.6, life: 40 })
    else if (it === 'shield') k.shieldT = 9
    else if (it === 'star') { k.starT = 6; k.spinT = 0 }
    else for (const o of this.karts) if (o !== k && !o.done && this.prog(o) > this.prog(k)) { this.emit('bolt', o); if (this.hit(o, k.id)) { o.spinT = 0.7; o.slowT = 2.6 } }
  }

  private collide() {
    const K = this.karts
    for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) {
      const a = K[i], b = K[j]
      if (a.fallT > 0 || b.fallT > 0 || Math.abs(a.h - b.h) > 1.8 || a.warp >= 0 || b.warp >= 0) continue
      const x = this.tr.delta(a.s, b.s), y = b.d - a.d, r = Math.hypot(x, y)
      if (r > 2.5 || r < 1e-4) continue
      const nx = x / r, ny = y / r, push = (2.5 - r) / 2
      a.d -= ny * push; b.d += ny * push; a.s = this.adv(a, -nx * push); b.s = this.adv(b, nx * push)
      const imp = Math.max(0, (a.v - b.v) * nx + (a.vd - b.vd) * ny)
      if (a.starT > 0 && b.starT <= 0) this.hit(b, a.id); else if (b.starT > 0 && a.starT <= 0) this.hit(a, b.id)
      const f = 3 + imp * 0.4; a.vd = clamp(a.vd - ny * f, -12, 12); b.vd = clamp(b.vd + ny * f, -12, 12)
      const ex = imp * nx * 0.35; a.v -= Math.max(0, ex); b.v += Math.max(0, ex) * 0.8
      if (imp > 3 || Math.abs(ny) > 0.6) this.emit('clash', a, { v: imp + 3, idx: b.id })
    }
  }

  private world(dt: number) {
    const tr = this.tr
    for (let i = 0; i < this.boxCd.length; i++) this.boxCd[i] = Math.max(0, this.boxCd[i] - dt)
    for (let i = 0; i < this.starCd.length; i++) this.starCd[i] = Math.max(0, this.starCd[i] - dt)
    for (const k of this.karts) {
      if (k.fallT > 0 || k.h > 3) continue
      tr.boxes.forEach((b, i) => { if (!this.boxCd[i] && Math.abs(tr.delta(k.s, b.s)) < 1.9 && Math.abs(b.d - k.d) < 1.9) { this.boxCd[i] = 3.5; this.emit('box', k.id, { s: b.s, d: b.d, h: 1.4 }); if (!k.item && k.rollT <= 0) k.rollT = 1.2 } })
      tr.stars.forEach((b, i) => { if (!this.starCd[i] && Math.abs(tr.delta(k.s, b.s)) < 1.7 && Math.abs(b.d - k.d) < 1.7) { this.starCd[i] = 7; k.gauge = Math.min(1, k.gauge + 0.045); this.emit('star', k.id, { s: b.s, d: b.d, h: 1 }) } })
    }
    this.shots = this.shots.filter(m => {
      m.life -= dt; const tg = m.target >= 0 ? this.karts[m.target] : null
      m.s = wrap(m.s + (tg ? Math.max(88, tg.v + 34) : 88) * dt, tr.L)
      if (tg) m.d += clamp(tg.d - m.d, -16 * dt, 16 * dt)
      for (const k of this.karts) if (k.id !== m.owner && k.fallT <= 0 && Math.abs(tr.delta(m.s, k.s)) < 2.4 && Math.abs(k.d - m.d) < 2 && k.h < 5) { this.hit(k, m.owner); this.emit('boom', k); return false }
      if (m.life <= 0) { this.emit('boom', m.owner, { s: m.s, d: m.d, h: 1 }); return false }
      return true
    })
    this.holes = this.holes.filter(o => {
      o.life -= dt; o.arm -= dt; if (o.arm > 0) return true
      for (const k of this.karts) {
        const x = tr.delta(k.s, o.s), y = o.d - k.d
        if (k.fallT > 0 || k.h > 2.6 || k.warp >= 0 || Math.abs(x) > 9) continue
        if (Math.abs(y) < 5.5 && k.starT <= 0) k.d += Math.sign(y) * Math.min(Math.abs(y), 5 * dt) // 끌어당김
        if (Math.abs(x) < 2.2 && Math.abs(y) < 2.1) { this.hit(k, o.owner); this.emit('boom', o.owner, { s: o.s, d: o.d, h: 1 }); return false }
      }
      return o.life > 0
    })
  }

  private pace(k: Kart) {
    const base = { easy: 0.9, normal: 0.965, hard: 1.005 }[this.level]
    const me = this.karts[0]; if (!me.human) return base * k.ai.skill
    const gap = this.prog(k) - this.prog(me)
    return base * k.ai.skill * clamp(1 - gap / 1500, 0.93, 1.07)
  }

  /** AI 조작: 목표 차선을 정하고 필요한 회전량을 계산해 핸들과 드리프트를 정한다 */
  private think(k: Kart, dt: number) {
    const tr = this.tr, A = k.ai, I = k.in
    I.gas = this.t < -0.1 - A.seed * 1.2 ? 0 : 1; I.boost = false; I.item = false
    if (this.t < 0 || k.fallT > 0) return
    A.aimT -= dt
    if (A.aimT <= 0) {
      A.aimT = 0.35 + this.rnd() * 0.3
      const curveAhead = tr.curv(k.s + 45), W = tr.half(k.s) - 2.4
      let tgt = clamp(A.lane + clamp(curveAhead * 260, -5, 5), -W, W)
      const see = (s: number, r: number) => { const g = tr.delta(k.s, s); return g > 4 && g < r }
      if (!k.item && k.rollT <= 0) { let b = 99; tr.boxes.forEach((x, i) => { if (see(x.s, 55) && !this.boxCd[i] && Math.abs(x.d - k.d) < b) { b = Math.abs(x.d - k.d); tgt = x.d } }) }
      for (const p of tr.pads) if (see(p.s, 50) && Math.abs(p.d - k.d) < 5) tgt = p.d
      tr.portals.forEach((p, i) => { if (see(p.s, 75) && ((A.seed * 97 + i * 31 + k.lap * 17) % 10) / 10 < (this.level === 'hard' ? 0.95 : 0.7)) tgt = p.d })
      for (const o of this.holes) if (see(o.s, 40) && Math.abs(o.d - tgt) < 4) tgt = clamp(o.d + (o.d > 0 ? -6 : 6), -W, W)
      if (tr.isOpen(k.s + 25)) tgt = clamp(tgt, -5, 5)
      A.tgt = tgt
    }
    const look = 10 + Math.max(0, k.v) * 0.32
    const want = clamp(Math.atan2(A.tgt - k.d, look), -0.5, 0.5)
    const need = tr.curv(k.s + k.v * 0.12) * k.v + (want - k.psi) * 3.4
    if (k.driftDir) {
      if (need * k.driftDir < 0.45 || (k.driftT > 0.5 && Math.abs(tr.curv(k.s + 25)) < 0.007)) I.drift = false
      I.steer = clamp((need * k.driftDir - DR0) / DR1, -1, 1) * k.driftDir
    } else {
      const c = tr.curv(k.s + 12); I.steer = clamp(need / 1.42, -1, 1)
      I.drift = Math.abs(c) > 0.0135 && c * need > 0 && Math.abs(need) > 0.6 && k.v > 26 && !k.air && k.warp < 0
      if (k.fromRamp && k.air && k.airT > 0.25 && !k.trick && A.seed > 0.35) I.drift = !k.prev.drift
    }
    A.wait -= dt
    if (A.wait <= 0) {
      const straight = Math.abs(tr.curv(k.s + 30)) < 0.009
      if (k.boosters > 0 && straight && k.boostT <= 0 && k.warp < 0) { I.boost = true; A.wait = 1.5 + this.rnd() * 2 }
      else if (k.item) {
        const near = this.karts.some(o => o !== k && tr.delta(o.s, k.s) > 3 && tr.delta(o.s, k.s) < 45)
        if (k.item === 'hole' ? near : k.item === 'comet' ? k.rank > 1 : true) { I.item = true; A.wait = 1.5 + this.rnd() * 3 }
        else A.wait = 0.5
      } else A.wait = 0.4
    }
  }
}
