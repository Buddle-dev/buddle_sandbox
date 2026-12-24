import { Track, newFrame } from '../src/sim/track.ts'
import { Race, DR0, DR1 } from '../src/sim/race.ts'
const tr = new Track()
let kmax = 0, si = 0; tr.k.forEach((k, i) => { if (Math.abs(k) > kmax) { kmax = Math.abs(k); si = i } })
console.log('L', tr.L.toFixed(0), 'min radius', (1 / kmax).toFixed(1), 'at', (si / tr.n * tr.L).toFixed(0))
// 자기 교차 검사: 멀리 떨어진 구간끼리 너무 가까우면 안 됨
let near = 1e9; for (let i = 0; i < tr.n; i += 6) for (let j = i + 60; j < tr.n; j += 6) { if (tr.n - j + i < 60) continue; near = Math.min(near, tr.pos[i].distanceTo(tr.pos[j])) }
console.log('closest separate sections', near.toFixed(1))
const f0 = newFrame(), f1 = newFrame(); let jump = 0; for (let s = 0; s < tr.L; s += 1) { tr.sample(s, f0); tr.sample(s + 1, f1); jump = Math.max(jump, f0.up.angleTo(f1.up)) }
console.log('max up change per unit', jump.toFixed(3))
console.log('portals', tr.portals.map(p => p.s.toFixed(0) + '-' + p.end.toFixed(0)), 'gap', tr.gap, 'twist', tr.twist)
let bad = 0
{ // 출발 신호 전에는 아무도 움직이지 않아야 한다
  const r = new Race(tr, [0, 1, 2, 3, 4, 5], 'normal', true, 1), s0 = r.karts.map(k => k.s); while (r.t < -0.02) r.step(1 / 120)
  if (r.karts.some((k, i) => k.s !== s0[i])) { console.error('FAIL 카운트다운 중 이동'); process.exit(1) }
}
{ // 사람이 직접 조작: 드리프트로 게이지를 채워 부스터를 얻고 써서 빨라지는지
  const r = new Race(tr, [0, 1], 'normal', false, 1), k = r.karts[0]; r.karts[1].d = 8; const run = (t: number, f: () => void) => { for (let i = 0; i < t * 120; i++) { f(); r.step(1 / 120) } }
  run(4.02, () => {}); k.s = 480; k.lap = 0; run(2.5, () => { k.in.gas = 1; k.in.steer = Math.max(-1, Math.min(1, tr.curv(k.s) * k.v / 1.42 - k.psi * 2 - k.d * .2)) })
  const g0 = k.gauge + k.boosters; k.d = 0; run(1.6, () => { k.in.drift = true; const dir = Math.sign(tr.curv(k.s + 5)) || 1; k.in.steer = k.driftDir ? Math.max(-1, Math.min(1, ((tr.curv(k.s) * k.v - k.psi * 3) * k.driftDir - DR0) / DR1)) * k.driftDir : dir })
  console.log('drift gauge', g0.toFixed(2), '->', (k.gauge + k.boosters).toFixed(2), 'tier', k.tier); if (k.gauge + k.boosters < g0 + .4) { console.error('FAIL 게이지'); process.exit(1) }
  k.in.drift = false; k.boosters = 1; k.s = 20; k.psi = 0; k.d = -4; k.boostT = 0; const v0 = 47; k.in.steer = 0; run(.05, () => {}); run(.02, () => { k.in.boost = true }); k.in.boost = false; run(.7, () => { k.in.steer = 0 }); console.log('boost speed', k.v.toFixed(1)); if (k.v < v0 * 1.3) { console.error('FAIL 부스터'); process.exit(1) }
}
for (const lv of ['easy', 'normal', 'hard'] as const) for (const seed of [1, 2, 3]) {
  const r = new Race(tr, [0, 1, 2, 3, 4, 5], lv, true, seed); const c: Record<string, number> = {}
  while (r.karts.some(k => !k.done) && r.t < 300) {
    r.step(1 / 120); for (const e of r.ev) c[e.t] = (c[e.t] || 0) + 1; r.ev.length = 0
    for (const k of r.karts) if (![k.s, k.d, k.h, k.v, k.psi].every(Number.isFinite)) throw new Error('NaN ' + JSON.stringify(k))
  }
  const un = r.karts.filter(k => !k.done).length; bad += un
  console.log(lv, seed, 'times', r.karts.map(k => k.time.toFixed(0)).join(' '), 'best', Math.min(...r.karts.map(k => k.best)).toFixed(1), JSON.stringify(c))
}
if (bad || near < 22 || kmax > 1 / 24) { console.error('FAIL', { bad, near, kmax }); process.exit(1) }
console.log('PASS')
