import '@fontsource/jua'
import './style.css'
import * as THREE from 'three'
import { Track, clamp, newFrame, place } from './sim/track.ts'
import { Race, VMAX, LAPS, type Ev, type Kart, type Level } from './sim/race.ts'
import { loadAll } from './view/assets.ts'
import { buildRoad } from './view/road.ts'
import { buildSpace } from './view/space.ts'
import { BounceStars, Puffs, Rings, Sparks, CANDY } from './view/fx.ts'
import { KartView, makeComet, makeHole, TIER_C, type FX } from './view/kartView.ts'
import { RACERS } from './view/racers.ts'
import { Post } from './view/post.ts'
import { Sound } from './audio.ts'
import { Hud, fmt } from './hud.ts'

const $ = (id: string) => document.getElementById(id)!
const show = (id: string, v: boolean) => { $(id).hidden = !v }
const Q = new URLSearchParams(location.search)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? .35 : 1

const renderer = new THREE.WebGLRenderer({ canvas: $('c') as HTMLCanvasElement, antialias: false, powerPreference: 'high-performance', stencil: false })
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
let pr = Math.min(devicePixelRatio, 1.5)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, .3, 2600)
const hemi = new THREE.HemisphereLight(0xdcd2ff, 0x7a5ab0, 1.75), sun = new THREE.DirectionalLight(0xfff4e4, 2.5)
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); sun.shadow.normalBias = .06; sun.shadow.bias = -.0004
scene.add(hemi, sun, sun.target)
await Promise.all([loadAll(p => { $('lp').textContent = String(Math.round(p * 100)) }), document.fonts.load("40px 'Jua'", '별똥별 그랑프리★')])

const tr = new Track(), road = buildRoad(tr), space = buildSpace(renderer, scene, tr), post = new Post(renderer, scene, cam), snd = new Sound(), hud = new Hud(tr)
scene.add(road.group, space.group)
const fx: FX = { stars: new BounceStars(tr, scene), sparks: new Sparks(scene), puffs: new Puffs(scene), rings: new Rings(scene) }
const V = () => new THREE.Vector3(), a = V(), b = V(), c = V(), M = new THREE.Matrix4(), S1 = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), F = newFrame(), q = new THREE.Quaternion(), eu = new THREE.Euler()

fx.stars.onBounce = (s, p) => { if (p.distanceToSquared(cam.position) > 1600) return; tr.sample(s.s, F); fx.rings.add(p, F.up, s.size * 2.6, .32, CANDY[Math.floor(Math.random() * 6)]); if (s.n < 4) snd.star(s.n, mode === 'race' ? 1 : .5) }

// ── 상태 ──────────────────────────────
let mode: 'menu' | 'race' | 'result' = 'menu', paused = false, race: Race, views: KartView[] = [], me: Kart, mv: KartView, T = 0, cd = 9, resT = 0, wrong = 0
let pick = clamp(+(localStorage.getItem('sk-racer') ?? 0) || 0, 0, RACERS.length - 1), level = (localStorage.getItem('sk-level') ?? 'normal') as Level
if (!['easy', 'normal', 'hard'].includes(level)) level = 'normal'
const MENU_S = 290
const comets = new Map<number, THREE.Group>(), holes = new Map<number, THREE.Group>()

function clearRace() { for (const v of views) v.dispose(scene); views = []; for (const m of [comets, holes]) { for (const o of m.values()) scene.remove(o); m.clear() } for (const t of road.tunnels) t.visible = false }
function setup(order: number[], auto: boolean) { clearRace(); race = new Race(tr, order, level, auto, (Date.now() % 100000) + 1); views = race.karts.map(k => new KartView(tr, k, scene)); me = race.karts[0]; mv = views[0]; camInit = false }

function menu() {
  mode = 'menu'; paused = false; for (const x of ['hud', 'result', 'pause', 'warn']) show(x, false); show('menu', true); $('msg').className = 'msg'
  setup([pick], true); me.s = MENU_S; me.d = 0; showPick(0); if (snd.c) snd.music('menu', 104)
}
function showPick(d: number) {
  pick = (pick + d + RACERS.length) % RACERS.length; localStorage.setItem('sk-racer', String(pick)); $('rn').textContent = RACERS[pick].name; $('rn').style.color = RACERS[pick].css; $('rd').textContent = RACERS[pick].desc
  if (d) { clearRace(); race = new Race(tr, [pick], level, true, 5); me = race.karts[0]; me.s = MENU_S; me.d = 0; views = [mv = new KartView(tr, me, scene)]; mv.kick(-4); fx.stars.burst(MENU_S, 0, .6, 16, 7, 11, .36); snd.play('ui') }
}
function start() {
  void snd.init(); snd.play('ui'); const rest = RACERS.map((_, i) => i).filter(i => i !== pick).sort(() => Math.random() - .5)
  mode = 'race'; paused = false; setup([pick, ...rest], Q.has('auto')); cd = 9; wrong = 0; hud.prev = { rank: 0, lap: 0, item: 'x', boosters: -1 }
  for (const x of ['menu', 'result', 'pause', 'warn']) show(x, false); show('hud', true); $('msg').className = 'msg'; snd.music('off'); (document.activeElement as HTMLElement)?.blur()
}
function finish() {
  mode = 'result'; resT = 0; show('hud', false); show('result', true); $('msg').className = 'msg'
  $('rt').textContent = me.rank === 1 ? '우승!' : me.rank <= 3 ? `${me.rank}위, 시상대!` : `${me.rank}위 완주`
  const key = 'sk-best-' + level, old = +(localStorage.getItem(key) ?? 0), nw = !old || me.time < old; if (nw && !Q.has('auto')) localStorage.setItem(key, String(me.time))
  $('best').textContent = `가장 빠른 바퀴 ${fmt(me.best)}  ·  ` + (nw ? '내 최고 기록 갱신!' : `내 최고 기록 ${fmt(old)}`); list()
}
function list() { $('list').innerHTML = [...race.karts].sort((x, y) => x.rank - y.rank).map(k => `<li class="${k === me ? 'me' : ''}"><b>${k.rank}</b><i style="background:${RACERS[k.racer].css}"></i><span>${RACERS[k.racer].name}</span><span>${k.done ? fmt(k.time) : '달리는 중'}</span></li>`).join('') }

// ── 입력 ──────────────────────────────
const keys = new Set<string>()
const pause = (p: boolean) => { if (mode !== 'race' || me.done) return; paused = p; show('pause', p); if (p) { snd.drive(0, 0, false, false); $('resume').focus() } else (document.activeElement as HTMLElement)?.blur() }
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey) return
  if (/^(Arrow|Space)/.test(e.code) && !(paused || mode === 'result')) e.preventDefault()
  if (!e.repeat) {
    keys.add(e.code)
    if (e.code === 'KeyM') mute()
    if (e.code === 'Escape' || e.code === 'KeyP') pause(!paused)
    if (mode === 'menu') { if (e.code === 'ArrowLeft') showPick(-1); if (e.code === 'ArrowRight') showPick(1); if (e.code === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) start() }
  }
})
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); pause(true) })
const icon = () => { $('mute').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9Z" fill="#fff"/>${snd.muted ? '<path d="m17 9 5 6m0-6-5 6"/>' : '<path d="M17 8c2 2 2 6 0 8m3-11c4 4 4 10 0 14"/>'}</svg>` }
function mute() { snd.setMute(!snd.muted); icon() } icon()
const click = (id: string, f: () => void) => $(id).addEventListener('click', f)
click('mute', mute); click('pv', () => { void snd.init(); snd.music('menu', 104); showPick(-1) }); click('nx', () => { void snd.init(); snd.music('menu', 104); showPick(1) }); click('go', start); click('again', start); click('home', menu); click('quit', menu); click('restart', start); click('resume', () => pause(false))
const lv = () => document.querySelectorAll<HTMLElement>('#lv button').forEach(x => { x.classList.toggle('on', x.dataset.l === level); x.setAttribute('role', 'radio'); x.setAttribute('aria-checked', String(x.dataset.l === level)) }); lv()
document.querySelectorAll<HTMLElement>('#lv button').forEach(x => x.addEventListener('click', () => { level = x.dataset.l as Level; localStorage.setItem('sk-level', level); snd.play('ui'); lv() }))

let padPause = false
function input() {
  const on = (...k: string[]) => k.some(x => keys.has(x)), I = me.in
  I.gas = on('ArrowDown', 'KeyS') ? -1 : on('ArrowUp', 'KeyW') ? 1 : 0; I.steer = (on('ArrowRight', 'KeyD') ? 1 : 0) - (on('ArrowLeft', 'KeyA') ? 1 : 0)
  I.drift = on('Space', 'ShiftLeft', 'ShiftRight'); I.boost = on('KeyX', 'KeyK'); I.item = on('KeyZ', 'KeyJ', 'KeyE')
  const g = navigator.getGamepads?.().find(p => p?.connected && p.mapping === 'standard'); if (g) {
    const B = (i: number) => g.buttons[i]?.pressed; if (Math.abs(g.axes[0]) > .15) I.steer = g.axes[0]; if (B(14)) I.steer = -1; if (B(15)) I.steer = 1
    if (B(0)) I.gas = 1; if (B(1)) I.gas = -1; I.drift ||= B(5) || B(7); I.boost ||= B(2); I.item ||= B(4) || B(6); if (B(9) && !padPause) pause(!paused); padPause = B(9)
  }
}

// ── 이벤트 → 연출 ─────────────────────
function onEvent(e: Ev) {
  const k = race.karts[e.k], v = views[e.k], mine = k === me && mode !== 'menu', s = e.s ?? k.s, d = e.d ?? k.d, h = e.h ?? k.h
  tr.sample(s, F); place(F, d, h, a); const near = a.distanceToSquared(cam.position) < 8100, up = F.up
  const p = a.clone(), blast = (n: number, col: number[], sp: number, z: number, l = .6) => { for (let i = 0; i < n; i++) { b.randomDirection().multiplyScalar(sp * (.4 + Math.random())); fx.sparks.add(p, b, col[i % col.length], z, l * (.6 + Math.random() * .6)) } }
  if (mine) switch (e.t) {
    case 'hop': snd.play('hop'); break
    case 'driftTier': snd.play('tier' + e.v); break
    case 'driftEnd': if (e.v) { snd.play('mini'); fov += 5 } break
    case 'gaugeFull': snd.play('gauge'); break
    case 'boost': snd.play('boost'); post.suck = .2 * calm; shake = .5; fov += 9; break
    case 'rocket': snd.play('boost'); hud.msg('로켓 스타트!', 'c', 1); fov += 9; post.suck = .2 * calm; break
    case 'pad': snd.play('mini'); post.suck = .13 * calm; fov += 7; break
    case 'portal': snd.play('portal'); post.suck = 1.05 * calm; post.flash = .4 * calm; fov = 48; shake = .8; road.tunnels[e.idx!].visible = true; warpIdx = e.idx!; hud.msg('워프!', 'c', .9); break
    case 'portalExit': snd.play('portalExit'); post.flash = .5 * calm; shake = 1; break
    case 'bump': snd.impact(e.v! / 24); shake = Math.min(.9, e.v! / 20); break
    case 'jump': snd.play('jump'); break
    case 'trick': snd.play('trick'); break
    case 'land': if (e.v! > 9) { snd.play('land'); shake = .35 } if (e.v! > 20) snd.play('mini'); break
    case 'fall': snd.play('fall'); hud.msg('앗!', 'p', 1.2); break
    case 'box': snd.play('box'); break
    case 'item': snd.play('item'); break
    case 'star': snd.play('pick'); break
    case 'hit': snd.play('hit'); shake = 1.1; break
    case 'block': snd.play('shield'); hud.msg('막았다!', 'c', .9); break
    case 'lap': snd.play('lap'); if (e.v === LAPS) { hud.msg('마지막 바퀴!', 'y', 1.8); snd.music('race', 172) } else hud.msg(`${e.v}바퀴째`, 'y', 1.3); break
    case 'finish': snd.play('finish'); hud.msg('완주!', 'y', 2.6); me.human = false; resT = 0; show('warn', false); snd.music('menu', 120); break
  }
  if (e.t === 'clash' && (mine || e.idx === me.id)) { snd.impact(.3 + e.v! / 30); shake = Math.max(shake, .3) }
  if (e.t === 'use' && near) { snd.play(({ comet: 'comet', hole: 'hole', shield: 'shield', star: 'power', bolt: 'bolt' } as const)[e.kind!]) } else if (e.t === 'use' && e.kind === 'bolt') snd.play('bolt')
  if (e.t === 'bolt' && k === me) { post.flash = .7 * calm; hud.msg('번개를 맞았어요!', 'p s', 1.2) }
  if (!near) return
  switch (e.t) {
    case 'hop': v.kick(3); break
    case 'driftTier': fx.stars.burst(k.s - .8, k.d, .2, mine ? 9 + e.v! * 3 : 4, 6, 11, .3 + e.v! * .04, k.v * .8); fx.rings.add(a, up, 3.4, .35, TIER_C[e.v!]); break
    case 'driftEnd': if (e.v) { fx.stars.burst(k.s - 1.4, k.d, .3, 6 + e.v * 4, 8, 11, .32, k.v * .6); v.kick(-2.5) } break
    case 'rocket': case 'boost': fx.stars.burst(k.s - 1.6, k.d, .5, 16, 10, 12, .36, k.v * .55); fx.rings.add(a, F.tan, 5, .5, 0xffb84d); v.kick(-4); break
    case 'pad': fx.stars.burst(k.s, k.d, .2, 8, 7, 11, .32, k.v * .7); fx.rings.add(a, F.tan, 4.5, .4, 0xffa63d); break
    case 'portal': fx.stars.burst(k.s + 6, k.d, 2, 34, 13, 14, .46, 80); blast(60, CANDY, 26, 1); break
    case 'portalExit': fx.stars.burst(k.s + 4, k.d, 1, 30, 14, 15, .46, 60); for (let i = 0; i < 3; i++) fx.rings.add(place(F, k.d, 2, b), F.tan, 7 + i * 4, .5 + i * .15, CANDY[i * 2]); break
    case 'bump': fx.stars.burst(k.s, k.d + Math.sign(k.d), .8, 8, 7, 11, .34, k.v * .5); blast(14, [0xffffff, 0xffe14d], 12, .5); v.kick(3); break
    case 'clash': fx.stars.burst(k.s, k.d, .8, 5, 6, 10, .3, k.v * .8); blast(8, [0xffffff, 0xffe14d], 10, .5, .4); v.kick(2); views[e.idx!].kick(2); break
    case 'jump': fx.stars.burst(k.s - 2, k.d, .2, 12, 7, 13, .36, k.v * .5); break
    case 'trick': blast(26, CANDY, 11, .7); fx.rings.add(a, up, 4, .45, 0xff7ac2); break
    case 'land': v.kick(-Math.min(7, e.v! * .4)); if (e.v! > 6) { for (let i = 0; i < 8; i++) { const g = i / 8 * 6.28; fx.puffs.add(a, b.copy(F.right).multiplyScalar(Math.cos(g) * 6).addScaledVector(F.tan, Math.sin(g) * 6 + k.v * .5).addScaledVector(up, 1), .5, .45, 0xf4eeff) } fx.rings.add(a, up, 4, .4, 0xc9b8ff) } if (e.v! > 9) fx.stars.burst(k.s, k.d, .2, e.v! > 20 ? 22 : 12, 9, 12, .36, k.v * .7); break
    case 'box': blast(36, CANDY, 13, .7); fx.stars.burst(s, d, 1, 12, 8, 11, .34, k.v * .4); fx.rings.add(a, F.tan, 4, .4, 0xffffff); break
    case 'star': blast(10, [0xffe14d, 0xfff4b8], 7, .6, .4); break
    case 'hit': fx.stars.burst(k.s, k.d, 1, 20, 10, 14, .44, k.v * .5); blast(30, [0xffa63d, 0xffe14d, 0xff5a7a], 15, 1); fx.rings.add(a, up, 6, .5, 0xff8a3d); v.kick(-6); break
    case 'block': blast(40, [0x7fe9ff, 0xffffff, 0xff9df0], 15, .7); fx.rings.add(a, up, 5, .5, 0x7fe9ff); break
    case 'boom': blast(24, [0xffa63d, 0xffe14d, 0xff6bb8], 14, 1); break
    case 'bolt': for (let i = 0; i < 24; i++) { place(F, d + (Math.random() - .5) * .8, h + i * .5, b); fx.sparks.add(b, c.randomDirection().multiplyScalar(2), i % 2 ? 0xffe14d : 0xffffff, 1.6, .35) } fx.rings.add(a, up, 5, .4, 0xffe14d); break
    case 'use': v.kick(3); if (e.kind === 'star') fx.stars.burst(k.s, k.d, 1, 26, 10, 14, .42, k.v * .7); break
    case 'respawn': blast(30, CANDY, 9, .8); break
    case 'finish': for (let i = 0; i < 4; i++) fx.stars.burst(k.s + 8 + i * 5, (i % 2 ? 1 : -1) * 5, 1, 24, 9, 18, .46, k.v * .4); break
  }
}

// ── 카메라 ────────────────────────────
let camInit = false, fov = 70, shake = 0, warpIdx = -1, back = 0
const cp = V(), cf = V(), cu = V()
function camera(dt: number) {
  const k = me; tr.sample(k.s, F)
  if (mode === 'menu') {
    const an = .5 + Math.sin(T * .3) * .95, base = mv.pos; b.copy(F.right).multiplyScalar(Math.sin(an) * 6.4).addScaledVector(F.tan, Math.cos(an) * 6.4).addScaledVector(F.up, 2.3 + Math.sin(T * .4) * .4)
    cam.up.copy(F.up); cam.position.copy(base).add(b); cam.lookAt(a.copy(base).addScaledVector(F.up, .8)); fov = 44; cam.fov = 44; return
  }
  const intro = race.t < -1.2 && mode === 'race' ? clamp((-1.2 - race.t) / 2.8, 0, 1) : 0, e = intro * intro * (3 - 2 * intro)
  const boost = k.warp >= 0 ? 1 : k.boostT > 0 ? .45 : 0
  // 진행 방향은 차체보다 살짝 늦게 따라가고, 드리프트 때는 바깥쪽을 보여준다
  a.copy(F.tan).multiplyScalar(Math.cos(k.psi * .72)).addScaledVector(F.right, Math.sin(k.psi * .72 + mv.yaw * .22)).normalize()
  if (!camInit) { cf.copy(a); cu.copy(F.up); cp.copy(mv.pos); camInit = true }
  cf.lerp(a, 1 - Math.exp(-dt * (k.warp >= 0 ? 14 : 7.5))).normalize(); cu.lerp(F.up, 1 - Math.exp(-dt * 8)).normalize()
  const wantBack = keys.has('KeyC') && mode === 'race' ? 1 : mode === 'result' || k.done ? .5 + .28 * Math.sin(T * .4) : 0; back = wantBack === 1 || (back === 1 && !wantBack) ? wantBack : back + (wantBack - back) * Math.min(1, dt * 2.5)
  const ang = e * 2.7 + back * Math.PI, dist = 6.5 - boost * 1.1 - e * .6, hi = 2.75 - boost * .35 - e * 1.3
  b.copy(cf).applyAxisAngle(cu, ang)
  if (k.fallT > 0) cp.lerp(mv.pos, dt * 1.5); else cp.copy(mv.pos).addScaledVector(F.up, -k.h * .35 * (k.air ? 1 : 0))
  cam.position.copy(cp).addScaledVector(b, -dist).addScaledVector(cu, hi)
  c.copy(cp).addScaledVector(b, 5.5 * (1 - e)).addScaledVector(cu, 1.25)
  shake *= Math.exp(-5 * dt); const z = (shake * .22 + (k.warp >= 0 ? .07 : k.boostT > 0 ? .025 : 0)) * calm
  cam.position.addScaledVector(cu, (Math.sin(T * 71) + Math.sin(T * 47)) * .5 * z).addScaledVector(F.right, Math.sin(T * 59) * z)
  cam.up.copy(cu); cam.lookAt(c); cam.rotateZ(-k.steer * .018 - k.driftDir * .035)
  const want = k.warp >= 0 ? 112 : 68 + clamp(k.v / VMAX, 0, 1) * 6 + (k.boostT > 0 ? 15 : 0); fov += (want - fov) * (1 - Math.exp(-dt * (k.warp >= 0 ? 7 : 4.5))); cam.fov = fov
}

function items() {
  const sync = (map: Map<number, THREE.Group>, arr: { id: number; s: number; d: number }[], mk: () => THREE.Group, h: number, upd: (g: THREE.Group, o: { id: number; s: number; d: number }) => void) => {
    const live = new Set<number>()
    for (const o of arr) { live.add(o.id); let g = map.get(o.id); if (!g) { g = mk(); map.set(o.id, g); scene.add(g) } tr.sample(o.s, F); place(F, o.d, h, g.position); g.quaternion.setFromRotationMatrix(M.makeBasis(F.right, F.up, a.copy(F.tan).negate())); upd(g, o) }
    for (const [i, g] of map) if (!live.has(i)) { scene.remove(g); map.delete(i) }
  }
  sync(comets, race.shots, makeComet, 1.1, (g, o) => { g.children[0].rotation.z = T * 9; for (let i = 0; i < 2; i++) fx.sparks.add(g.position, b.copy(F.tan).multiplyScalar(20).addScaledVector(c.randomDirection(), 4), i ? 0xffe14d : 0xff7a3d, 1.1, .45); if (Math.random() < .4) fx.stars.add(o.s - 1, o.d, .8, 30, Math.random() * 8 - 4, 7, .26, CANDY[Math.floor(Math.random() * 6)], 1.2) })
  sync(holes, race.holes, makeHole, 0, g => { g.scale.setScalar(1 + Math.sin(T * 6) * .05); g.children[1].rotation.y = T })
  tr.boxes.forEach((o, i) => {
    tr.sample(o.s, F); const up = race.boxCd[i], k = up > .3 ? 0 : 1 - up / .3
    if (k <= 0) { road.boxes.setMatrixAt(i, ZERO); road.boxStar.setMatrixAt(i, ZERO); return }
    q.setFromRotationMatrix(M.makeBasis(F.right, F.up, a.copy(F.tan).negate())); const q2 = q.clone().multiply(new THREE.Quaternion().setFromEuler(eu.set(.5, T * 1.2 + i, .4))); place(F, o.d, 1.55 + Math.sin(T * 2.4 + i) * .16, b)
    road.boxes.setMatrixAt(i, M.compose(b, q2, c.setScalar(k))); road.boxStar.setMatrixAt(i, M.compose(b, q.multiply(new THREE.Quaternion().setFromEuler(eu.set(0, T * 2.5, 0))), c.setScalar(k * (1 + Math.sin(T * 6 + i) * .1))))
  })
  tr.stars.forEach((o, i) => {
    tr.sample(o.s, F); const up = race.starCd[i]; if (up > .3) { road.stars.setMatrixAt(i, ZERO); road.starsLine.setMatrixAt(i, ZERO); return }
    q.setFromRotationMatrix(M.makeBasis(F.right, F.up, a.copy(F.tan).negate())).multiply(new THREE.Quaternion().setFromEuler(eu.set(0, Math.sin(T * 2.6 + i * .4) * .9, 0)))
    const bn = Math.abs(Math.sin(T * 3.1 + i * .45)), g = Math.max(0, tr.ground(o.s)); place(F, o.d, g + .85 + bn * .75, b); M.compose(b, q, c.set(1 + (1 - bn) ** 6 * .3, 1 - (1 - bn) ** 6 * .3, 1).multiplyScalar(1 - up / .3)); road.stars.setMatrixAt(i, M); road.starsLine.setMatrixAt(i, M)
  })
  for (const m of [road.boxes, road.boxStar, road.stars, road.starsLine]) m.instanceMatrix.needsUpdate = true
}

function resize() { const w = innerWidth, h = innerHeight; cam.aspect = w / h; renderer.setPixelRatio(pr); post.composer.setSize(w, h); (fx.sparks.pts.material as THREE.ShaderMaterial).uniforms.uH.value = h * pr * .62 } addEventListener('resize', resize); resize()

// ── 메인 루프 ─────────────────────────
function tick(dt: number) {
  T += dt
  if (mode !== 'menu') {
    if (me.human) input()
    const n = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) race.step(dt / n)
    const x = race.ev; race.ev = []; x.forEach(onEvent)
    if (mode === 'race') {
      const now = Math.ceil(-race.t); if (now !== cd && now <= 3) { cd = now; if (now > 0) { hud.msg(String(now), 'big ' + ['', 'p', 'c', 'y'][now], 1); snd.play('cd') } else if (now === 0) { hud.msg('출발!', 'y', .7); snd.play('go'); snd.music('race', 152); fx.stars.burst(tr.L - 4, 0, 1, 40, 14, 17, .46) } }
      wrong = Math.cos(me.psi) < -.2 && me.v > 4 && me.human && !me.spinT ? wrong + dt : 0; show('warn', wrong > .7)
      if (me.done) { resT += dt; if (resT > 3) finish() }
    } else { resT += dt; if (resT > .5) { resT = 0; list() } }
  }
  for (const v of views) { v.near = v === mv || v.pos.distanceToSquared(cam.position) < 6400; v.update(dt, fx, v === mv, mode === 'menu') }
  if (mode === 'menu' && Math.random() < dt * 5) fx.stars.add(MENU_S + Math.random() * 12 - 6, Math.random() * 12 - 6, 5, 0, 0, 0, .3 + Math.random() * .2, CANDY[Math.floor(Math.random() * 6)], 3)
  // 카메라 추적은 카트 위치가 확정된 뒤에
  camera(dt); cam.updateProjectionMatrix()
  for (const v of views) if (v !== mv) v.spinRoot.visible = v.pos.distanceTo(cam.position) > 3.9 // 카메라 바로 앞을 막는 카트는 숨긴다
  road.update(T, dt); space.update(T, dt, cam.position); items(); fx.stars.cam.copy(cam.position); fx.puffs.cam.copy(cam.position); fx.stars.update(dt); fx.sparks.update(dt); fx.puffs.update(dt); fx.rings.update(dt)
  road.tunnels.forEach((t, i) => { const u = (t.material as THREE.ShaderMaterial).uniforms.uA, on = me.warp >= 0 && warpIdx === i && mode !== 'menu'; u.value += ((on ? .97 : 0) - u.value) * Math.min(1, dt * (on ? 12 : 9)); t.visible = u.value > .02 })
  tr.sample(me.s, F); a.copy(mv.pos).addScaledVector(F.tan, 8); sun.target.position.copy(a); sun.position.copy(a).addScaledVector(F.up, 38).addScaledVector(F.right, -16).addScaledVector(F.tan, -14); hemi.position.copy(F.up)
  const w = me.warp >= 0, bo = me.boostT > 0, act = mode !== 'menu', sp = clamp((me.v - 40) / 30, 0, 1)
  post.update(dt, T, act ? (w ? 1 : bo ? .5 : sp * .2) * calm : 0, act ? (w ? .8 : bo ? .75 : 0) * calm : 0, act ? (w ? 1 : bo ? .4 : 0) * calm : 0)
  if (mode === 'race') hud.update(race, me, dt); snd.drive(me.v, me.driftDir && !me.air ? 1 : 0, w, mode === 'race' && !me.done)
}
let last = performance.now(), slow = 0, frames = 0, sum = 0
function frame(now: number) {
  const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, 1 / 20)
  if (!paused && !manual) tick(dt)
  if (!manual) post.composer.render(dt)
  // 느린 기기에서는 해상도를 자동으로 낮춘다
  if (raw < .2 && !document.hidden) { sum += raw; if (++frames === 90) { const ms = sum / 90 * 1000; slow = ms > 18.5 ? slow + 1 : 0; if (slow >= 2 && pr > .8) { pr = Math.max(.8, pr - .25); slow = 0; resize() } frames = 0; sum = 0 } }
}
let manual = false
{ // 처음 쓰는 순간 멈칫하지 않도록 모든 효과의 셰이더를 미리 준비한다
  const warm = [makeComet(), makeHole()], kv = new KartView(tr, new Race(tr, [0], level, true).karts[0], scene); warm.forEach(o => scene.add(o)); kv.flames.forEach(f => { f.visible = true }); kv.bubble.visible = true
  road.tunnels.forEach(t => { t.visible = true }); await renderer.compileAsync(scene, cam); warm.forEach(o => { o.position.y = -5000 }); warm.forEach(o => { o.visible = false }); road.tunnels.forEach(t => { t.visible = false }); kv.dispose(scene)
}
console.info('ready', Math.round(performance.now()) + 'ms'); menu(); $('load').classList.add('off'); setTimeout(() => $('load').remove(), 600); renderer.setAnimationLoop(frame)
if (import.meta.env.DEV) Object.assign(window, { G: { get race() { return race }, get me() { return me }, get mode() { return mode }, start, menu, renderer, post, keys, fx, snd, get pr() { return pr }, render: () => post.composer.render(.016), ff(sec: number) { manual = true; for (let i = 0; i < sec * 60; i++) tick(1 / 60); post.composer.render(.016) }, live() { manual = false }, auto() { me.human = false },
  /** 화면이 검거나 하얗게 날아간 비율 */
  scan() { post.composer.render(.016); const o = document.createElement('canvas'); o.width = 64; o.height = 36; const x = o.getContext('2d')!; x.drawImage(renderer.domElement, 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data; let k = 0, w = 0; for (let i = 0; i < d.length; i += 4) { const l = d[i] + d[i + 1] + d[i + 2]; if (l < 12) k++; if (l > 755) w++ } return [k / 2304, w / 2304] } } })
void S1
