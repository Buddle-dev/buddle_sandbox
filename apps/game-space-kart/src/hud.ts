import type { ItemKind, Kart, Race } from './sim/race.ts'
import { LAPS } from './sim/race.ts'
import type { Track } from './sim/track.ts'
import { RACERS } from './view/racers.ts'

const svg = (b: string) => `<svg viewBox="0 0 64 64" fill="none" stroke="#241152" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${b}</svg>`
export const ICON: Record<ItemKind, string> = {
  comet: svg('<path d="M58 6 30 22c-4 2-8 2-11 5A15 15 0 1 0 41 48c3-3 2-8 4-12Z" fill="#ff8a3d"/><path d="M50 14 33 29" stroke="#ffe14d"/><circle cx="27" cy="38" r="9" fill="#ffe14d"/>'),
  hole: svg('<ellipse cx="32" cy="34" rx="27" ry="12" fill="#c26bff" transform="rotate(-16 32 34)"/><circle cx="32" cy="32" r="13" fill="#1a0b3d"/><path d="M8 42c12 6 34 0 46-12" stroke="#ff9df0"/>'),
  shield: svg('<circle cx="32" cy="32" r="25" fill="#7fe9ff" fill-opacity=".75"/><path d="M17 27c1-6 5-10 11-12" stroke="#fff" stroke-width="6"/><circle cx="43" cy="44" r="3" fill="#fff" stroke="none"/>'),
  star: svg('<path d="m32 5 8 17 19 3-14 13 4 19-17-10-17 10 4-19L5 25l19-3Z" fill="#ffe14d"/><path d="M26 30v5M38 30v5"/>'),
  bolt: svg('<path d="M36 4 12 36h15l-5 24 28-34H34Z" fill="#ffd22e"/>'),
}
export const ITEM_NAME: Record<ItemKind, string> = { comet: '유도 혜성', hole: '미니 블랙홀', shield: '비눗방울 방패', star: '무적 별', bolt: '은하 번개' }
export const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`
const $ = (id: string) => document.getElementById(id)!

export class Hud {
  map: { x: number; y: number }[]; cx: CanvasRenderingContext2D; roll = 0; prev = { rank: 0, lap: 0, item: '' as string, boosters: -1 }; msgT = 0
  constructor(tr: Track) {
    const x0 = Math.min(...tr.pos.map(p => p.x)), x1 = Math.max(...tr.pos.map(p => p.x)), z0 = Math.min(...tr.pos.map(p => p.z)), z1 = Math.max(...tr.pos.map(p => p.z)), k = 372 / Math.max(x1 - x0, z1 - z0)
    this.map = tr.pos.map(p => ({ x: (p.x - (x0 + x1) / 2) * k + 200, y: (p.z - (z0 + z1) / 2) * k + 200 })); this.cx = ($('map') as HTMLCanvasElement).getContext('2d')!
  }
  pop(id: string) { const e = $(id); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop') }
  msg(t: string, cls = '', time = 1.4) { const e = $('msg'); e.textContent = t; e.className = 'msg show ' + cls; void e.offsetWidth; e.classList.add('pop'); this.msgT = time }
  update(r: Race, me: Kart, dt: number) {
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) $('msg').classList.remove('show') }
    if (me.rank !== this.prev.rank) { $('rank').innerHTML = `${me.rank}<small>위</small>`; $('rank').dataset.r = String(me.rank); this.pop('rank'); this.prev.rank = me.rank }
    const lap = Math.min(LAPS, Math.max(1, me.lap + 1)); if (lap !== this.prev.lap) { $('lap').innerHTML = `<b>${lap}</b> / ${LAPS} 바퀴`; this.pop('lap'); this.prev.lap = lap }
    $('time').textContent = fmt(me.done ? me.time : Math.max(0, r.t))
    $('speed').textContent = String(Math.round(Math.abs(me.v) * 3.4)); $('dial').style.setProperty('--v', String(Math.min(1, Math.abs(me.v) / 104)))
    $('gfill').style.transform = `scaleX(${me.gauge})`; $('gauge').classList.toggle('charging', !!me.driftDir); $('gauge').dataset.tier = String(me.tier)
    if (me.boosters !== this.prev.boosters) { document.querySelectorAll('#tanks i').forEach((e, i) => e.classList.toggle('on', i < me.boosters)); if (me.boosters > this.prev.boosters) this.pop('tanks'); this.prev.boosters = me.boosters }
    let it: string = me.item ?? ''; if (me.rollT > 0) { this.roll += dt * 16; it = (['comet', 'hole', 'shield', 'star', 'bolt'] as const)[Math.floor(this.roll) % 5] }
    if (it !== this.prev.item) { $('itemi').innerHTML = it ? ICON[it as ItemKind] : ''; if (me.item) this.pop('item'); this.prev.item = it }
    $('item').classList.toggle('ready', !!me.item); $('itemn').textContent = me.item ? ITEM_NAME[me.item] : ''
    const c = this.cx; c.clearRect(0, 0, 400, 400); c.lineJoin = 'round'
    for (const [w, col] of [[22, '#241152'], [13, '#ffffff']] as const) { c.beginPath(); this.map.forEach((p, i) => i % 6 ? 0 : i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); c.lineWidth = w; c.strokeStyle = col; c.stroke() }
    const at = (s: number) => this.map[Math.floor(s / r.tr.L * r.tr.n) % r.tr.n]
    for (const p of r.tr.portals) { const q = at(p.s); c.beginPath(); c.arc(q.x, q.y, 7, 0, 7); c.fillStyle = '#a05cff'; c.fill() }
    for (const k of [...r.karts].reverse()) { const p = at(k.s), z = k === me ? 17 : 11; c.beginPath(); c.arc(p.x, p.y, z, 0, 7); c.fillStyle = RACERS[k.racer].css; c.fill(); c.lineWidth = k === me ? 6 : 4; c.strokeStyle = k === me ? '#fff' : '#241152'; c.stroke() }
  }
}
