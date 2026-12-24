/** 소리: 엔진·미끄러짐·충돌은 CC0 샘플, 음악과 나머지 효과음은 WebAudio로 합성 */
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)
const PENTA = [72, 74, 76, 79, 81, 84, 86, 88, 91]
export class Sound {
  c!: AudioContext; out!: GainNode; mus!: GainNode; sfx!: GainNode; buf: Record<string, AudioBuffer> = {}; noise!: AudioBuffer; eng?: AudioBufferSourceNode; engG!: GainNode; skG!: GainNode; lp!: BiquadFilterNode
  muted = localStorage.getItem('sk-mute') === '1'; private last = 0; private step = 0; private next = 0; private timer = 0; bpm = 152; mode: 'menu' | 'race' | 'off' = 'off'
  async init() {
    if (this.c) { void this.c.resume(); return }
    const c = this.c = new AudioContext(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : .8
    const cp = c.createDynamicsCompressor(); this.out.connect(cp).connect(c.destination)
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.mus = c.createGain(); this.mus.gain.value = .3; this.mus.connect(this.lp).connect(this.out); this.sfx = c.createGain(); this.sfx.gain.value = .7; this.sfx.connect(this.out)
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    this.engG = c.createGain(); this.engG.gain.value = 0; this.engG.connect(this.sfx); this.skG = c.createGain(); this.skG.gain.value = 0; this.skG.connect(this.sfx)
    this.timer = window.setInterval(() => this.sched(), 40)
    await Promise.all(['engine', 'skid', 'impact'].map(async k => { try { this.buf[k] = await c.decodeAudioData(await (await fetch(`${import.meta.env.BASE_URL}audio/${k}.ogg`)).arrayBuffer()) } catch (e) { console.warn('소리 파일을 읽지 못했습니다', k, e) } }))
    const loop = (b: AudioBuffer | undefined, g: GainNode) => { if (!b) return; const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(g); s.start(); return s }
    this.eng = loop(this.buf.engine, this.engG); loop(this.buf.skid, this.skG)
  }
  setMute(m: boolean) { this.muted = m; localStorage.setItem('sk-mute', m ? '1' : '0'); if (this.c) this.out.gain.setTargetAtTime(m ? 0 : .8, this.c.currentTime, .02) }
  drive(v: number, drift: number, warp: boolean, on: boolean) {
    if (!this.c) return; const t = this.c.currentTime
    this.eng?.playbackRate.setTargetAtTime(.55 + Math.abs(v) / 47 * .95, t, .06); this.engG.gain.setTargetAtTime(on ? .2 + Math.abs(v) / 47 * .1 : 0, t, .08); this.skG.gain.setTargetAtTime(on && drift ? .16 : 0, t, .05)
    this.lp.frequency.setTargetAtTime(warp ? 900 : 18000, t, warp ? .05 : .25)
  }
  tone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'triangle', when = 0, dst: AudioNode = this.sfx) {
    if (!this.c) return; const c = this.c, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(dst); o.start(t); o.stop(t + dur + .02)
  }
  hiss(dur: number, vol: number, f0: number, f1: number, q = 1, when = 0, dst: AudioNode = this.sfx, type: BiquadFilterType = 'bandpass') {
    if (!this.c) return; const c = this.c, t = c.currentTime + when, s = c.createBufferSource(), g = c.createGain(), b = c.createBiquadFilter(); s.buffer = this.noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur)
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(b).connect(g).connect(dst); s.start(t, Math.random() * .5); s.stop(t + dur + .02)
  }
  /** 별이 바닥에 튕길 때: 펜타토닉 음이라 겹쳐도 듣기 좋다 */
  star(n: number, vol = 1) { if (!this.c || this.c.currentTime - this.last < .035) return; this.last = this.c.currentTime; const m = PENTA[Math.floor(Math.random() * PENTA.length)] + (n > 1 ? 12 : 0), v = .075 * vol / Math.sqrt(n); this.tone(hz(m), hz(m), .28, v, 'sine'); this.tone(hz(m) * 2.76, hz(m) * 2.7, .09, v * .5, 'sine') }
  seq(notes: number[], gap: number, vol: number, type: OscillatorType = 'triangle', len = .2) { notes.forEach((m, i) => this.tone(hz(m), hz(m), len, vol, type, i * gap)) }
  impact(v: number) { if (!this.c || !this.buf.impact) return; const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = this.buf.impact; s.playbackRate.value = .85 + Math.random() * .4; g.gain.value = Math.min(.7, v); s.connect(g).connect(this.sfx); s.start() }
  play(k: string) {
    if (!this.c) return
    switch (k) {
      case 'hop': return this.tone(260, 520, .13, .12)
      case 'tier1': return this.seq([79, 84], .05, .12, 'square', .1)
      case 'tier2': return this.seq([81, 86], .05, .13, 'square', .1)
      case 'tier3': return this.seq([83, 88, 91, 95], .045, .13, 'square', .12)
      case 'boost': this.hiss(.9, .5, 400, 5200, .8); this.tone(120, 620, .5, .22, 'sawtooth'); return
      case 'mini': this.hiss(.45, .3, 600, 4200); this.tone(220, 660, .25, .12, 'sawtooth'); return
      case 'portal': this.hiss(1.5, .8, 200, 7000, .6); this.tone(70, 900, 1.1, .28, 'sawtooth'); this.tone(1400, 90, .5, .2, 'sine'); this.seq([72, 76, 79, 84, 88, 91, 96], .06, .1, 'triangle', .35); return
      case 'portalExit': this.hiss(.8, .6, 5000, 200, .5); this.tone(300, 60, .6, .4, 'sine'); return
      case 'gauge': return this.seq([76, 79, 84, 88], .06, .16, 'square', .16)
      case 'box': this.hiss(.25, .25, 5000, 9000); return this.seq([84, 91, 96], .04, .12)
      case 'item': return this.seq([88, 93], .07, .16, 'square', .14)
      case 'pick': return this.seq([91, 96], .035, .07, 'sine', .22)
      case 'comet': this.hiss(.7, .5, 3000, 300); this.tone(900, 200, .6, .2, 'sawtooth'); return
      case 'hole': return this.tone(400, 50, .8, .35, 'sine')
      case 'shield': return this.seq([72, 79, 84], .06, .15, 'sine', .4)
      case 'power': return this.seq([72, 76, 79, 84, 79, 84, 88, 91], .06, .15, 'square', .14)
      case 'bolt': this.hiss(.5, .7, 6000, 200, .4); this.tone(1200, 60, .4, .3, 'sawtooth'); return
      case 'hit': this.impact(.7); this.tone(700, 120, .7, .25, 'square'); return
      case 'boom': this.hiss(.5, .6, 1600, 120, .4); return
      case 'fall': return this.tone(900, 90, 1.2, .22, 'sine')
      case 'trick': return this.seq([84, 88, 91], .05, .14, 'triangle', .2)
      case 'jump': this.tone(200, 800, .35, .18); return
      case 'land': this.impact(.3); return
      case 'cd': return this.tone(hz(69), hz(69), .3, .3, 'square')
      case 'go': return this.tone(hz(81), hz(81), .8, .32, 'square')
      case 'lap': return this.seq([79, 84, 88, 91], .08, .17, 'square', .2)
      case 'finish': return this.seq([72, 76, 79, 84, 0, 79, 84, 88, 91, 96].filter(Boolean), .11, .2, 'square', .3)
      case 'ui': return this.tone(700, 1000, .08, .12, 'square')
    }
  }
  music(m: 'menu' | 'race' | 'off', bpm = 152) { if (m !== this.mode) { this.step = 0; this.next = this.c ? this.c.currentTime + .08 : 0 } this.mode = m; this.bpm = bpm }
  private sched() {
    if (this.mode === 'off' || this.c.state !== 'running') return
    if (this.next < this.c.currentTime) this.next = this.c.currentTime + .05
    while (this.next < this.c.currentTime + .15) { this.note(this.step, this.next - this.c.currentTime); this.step++; this.next += 60 / this.bpm / 4 }
  }
  private note(i: number, w: number) {
    const CH = [[53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [48, 52, 55, 59], [48, 52, 55, 60]]
    const MA = [69, 72, 0, 69, 72, 0, 76, 74, 74, 71, 0, 71, 74, 0, 79, 0, 76, 79, 0, 76, 71, 0, 74, 76, 72, 0, 69, 72, 76, 0, 74, 72, 69, 72, 0, 69, 72, 0, 76, 77, 79, 0, 77, 76, 74, 0, 71, 74, 72, 0, 76, 0, 79, 0, 76, 79, 84, 0, 79, 76, 72, 0, 74, 76]
    const MB = [81, 0, 79, 77, 76, 0, 77, 0, 79, 0, 77, 76, 74, 0, 71, 0, 79, 0, 76, 0, 83, 0, 79, 0, 84, 0, 83, 81, 79, 0, 76, 0, 77, 0, 76, 77, 81, 0, 84, 0, 83, 0, 79, 0, 74, 79, 83, 86, 88, 0, 84, 0, 79, 0, 76, 79, 84, 0, 0, 0, 84, 83, 81, 79]
    const race = this.mode === 'race', bar = Math.floor(i / 16) % 8, sec = Math.floor(i / 128) % 3, s = i % 16, ch = CH[bar], D = this.mus
    if (i % 2 === 0) { const n = (sec === 1 ? MB : MA)[(i / 2) % 64]; if (n && (race || i % 4 === 0)) { this.tone(hz(n), hz(n), race ? .2 : .5, race ? .17 : .12, race ? 'square' : 'triangle', w, D); if (sec === 2) this.tone(hz(n + 12), hz(n + 12), .18, .07, 'triangle', w, D) } }
    const ar = ch[[0, 2, 1, 3][s % 4]] + 12 + (s >= 8 ? 12 : 0); this.tone(hz(ar), hz(ar), .12, .055, 'triangle', w, D)
    if (race) {
      if ([0, 3, 6, 8, 11, 14].includes(s)) { const b = ch[0] - 12 + (s === 6 || s === 14 ? 12 : 0); this.tone(hz(b), hz(b), .17, .32, 'sawtooth', w, D) }
      if (s % 4 === 0) this.tone(150, 42, .16, .75, 'sine', w, D)
      if (s === 4 || s === 12) { this.hiss(.14, .42, 1900, 1300, .6, w, D); this.tone(220, 150, .08, .2, 'triangle', w, D) }
      this.hiss(s % 4 === 2 ? .09 : .03, s % 2 ? .06 : .13, 8500, 9500, .8, w, D, 'highpass')
      if (bar === 7 && s >= 12) this.hiss(.07, .3, 1500 + s * 100, 1300, .7, w, D)
    } else if (s % 8 === 0) for (const n of ch) this.tone(hz(n), hz(n), 1.1, .05, 'sine', w, D)
  }
}
