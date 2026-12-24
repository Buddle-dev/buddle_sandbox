import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Track, newFrame, place } from '../sim/track.ts'
import { prop } from './assets.ts'
import { toon, addOutline } from './toon.ts'
import { GLSL, time } from './road.ts'

const SUN = new THREE.Vector3(-.55, .6, .58).normalize()

function skyCube(r: THREE.WebGLRenderer) {
  const sc = new THREE.Scene(), rt = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: false })
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d;
      float h(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float n(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
      void main(){ vec3 v=normalize(d);
        vec3 q = v*2.1 + vec3(fbm(v*1.8), fbm(v*1.8+5.2), fbm(v*1.8+9.7))*1.7;
        float a = fbm(q), b = fbm(q*1.3+4.), g = v.y;
        vec3 c = mix(vec3(.035,.02,.13), vec3(.10,.05,.30), smoothstep(-.9,.9,g));
        c = mix(c, vec3(.42,.10,.62), smoothstep(.42,.78,a)*.85);
        c = mix(c, vec3(.95,.28,.62), smoothstep(.58,.86,a)*.75);
        c = mix(c, vec3(.10,.42,.85), smoothstep(.5,.82,b)*.6);
        c = mix(c, vec3(.25,.85,.90), smoothstep(.66,.9,b)*.45);
        float band = exp(-pow(dot(v, normalize(vec3(.35,.82,-.45)))*3.2, 2.));  // 은하수
        c += band*(vec3(.30,.18,.45)*fbm(v*5.) + vec3(.55,.40,.60)*pow(fbm(v*9.+a),3.)*1.6);
        for(int k=0;k<3;k++){ float s=60.+float(k)*70.; vec3 p=v*s, i=floor(p); float r=h(i+float(k)*7.); if(r>.985){ vec3 o=vec3(h(i+1.),h(i+2.),h(i+3.))*.6+.2; float ds=length(fract(p)-o); c += smoothstep(.16,.0,ds)*mix(vec3(.7,.85,1.),vec3(1.,.8,.9),h(i+4.))*(1.2-float(k)*.25); } }
        gl_FragColor=vec4(c,1.); }`,
  })))
  const cam = new THREE.CubeCamera(.1, 50, rt); cam.update(r, sc); return rt.texture
}

const planetMat = (map: THREE.Texture | null, atm: number) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, uA: { value: new THREE.Color(atm) }, uS: { value: SUN } },
  vertexShader: 'varying vec2 u; varying vec3 n; varying vec3 q; void main(){ u=uv; vec4 w=modelMatrix*vec4(position,1.); n=normalize(mat3(modelMatrix)*normal); q=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec2 u; varying vec3 n; varying vec3 q; uniform sampler2D map; uniform vec3 uA, uS; void main(){ vec3 c = texture2D(map,u).rgb; c = pow(clamp(mix(vec3(dot(c,vec3(.333))), c, 1.45), 0., 1.), vec3(.72))*1.12; float l = dot(normalize(n),uS); float s = .3 + .38*smoothstep(-.12,-.04,l) + .42*smoothstep(.36,.44,l); float f = 1.-max(dot(normalize(n),q),0.); c = c*s*1.35 + uA*(.14 + .95*smoothstep(.5,1.,f)*(.4+.6*smoothstep(-.4,.4,l))); gl_FragColor=vec4(c,1.); }`,
})
let glowTex: THREE.Texture
export function softDot() {
  if (glowTex) return glowTex
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(.6, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128)
  return glowTex = new THREE.CanvasTexture(c)
}

export interface Space { group: THREE.Group; update(t: number, dt: number, cam: THREE.Vector3): void }
export function buildSpace(r: THREE.WebGLRenderer, scene: THREE.Scene, tr: Track): Space {
  scene.background = skyCube(r)
  const group = new THREE.Group(); let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const spin: [THREE.Object3D, number][] = [], bob: [THREE.Object3D, number, number][] = []
  const clear = (p: THREE.Vector3, rad: number) => { let b = 1e9; for (let i = 0; i < tr.n; i += 5) b = Math.min(b, tr.pos[i].distanceTo(p)); return b - rad }

  const PL: [string, number, number, number, number, number][] = [ // 모델, x, y, z, 반지름, 대기색
    ['planet-stripe', 40, 110, -900, 190, 0xffa86b], ['planet-ring', 760, 190, -330, 150, 0xffd08a], ['planet-y', 300, -190, -120, 120, 0x6bd0ff], ['planet-purple', -560, 60, -420, 130, 0xd58bff],
    ['planet-x', -330, -70, -60, 60, 0xaee8ff], ['planet-z', 90, -110, 400, 110, 0xffb877], ['planet-lava', 560, -60, 220, 80, 0xff5a3c], ['planet-ice', -470, 210, 260, 95, 0x9ff0ff],
    ['planet-moon', 90, 78, -120, 26, 0xc9c2ff], ['planet-star', -60, 120, -270, 20, 0xffd27a], ['planet-redring', 330, 130, -470, 46, 0xff7a8a], ['planet-purple', 240, 95, 70, 24, 0xff9df0],
  ]
  for (const [n, x, y, z, rad, atm] of PL) {
    const g = prop(n), m = new THREE.Mesh(g.geo, planetMat(g.map, atm)); m.position.set(x, y, z); m.scale.setScalar(rad); m.rotation.set(rnd() * .6 - .3, rnd() * 6, rnd() * .5 - .25); group.add(m); spin.push([m, .02 + rnd() * .04])
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: atm, transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.copy(m.position); s.scale.setScalar(rad * 3.6); group.add(s)
    if (clear(m.position, rad) < 12) console.warn('planet too close', n, clear(m.position, rad))
  }

  // 떠 있는 섬
  const KIT = ['crystal-a', 'crystal-b', 'tree-swirl', 'tree-swirl2', 'tree-float', 'tree-light', 'plant-balls', 'plant-helix', 'tree-blob'], SZ: Record<string, number> = { 'crystal-a': 4, 'crystal-b': 5, 'plant-balls': 5, 'plant-helix': 5 }
  const TOP = [0x8df0c8, 0xffa6dc, 0xa9b8ff, 0xffd98a], f = newFrame(), pmat = new Map<string, THREE.Material>()
  let made = 0
  for (let k = 0; k < 260 && made < 40; k++) {
    const s = rnd() * tr.L; if (s > tr.twist.a - 30 && s < tr.twist.b + 10) continue
    tr.sample(s, f); const side = rnd() < .5 ? -1 : 1, rad = 6 + rnd() * 9, p = place(f, side * (18 + rad + rnd() * 34), 0, new THREE.Vector3()); p.y += -9 + rnd() * 14
    if (clear(p, rad) < 13 || bob.some(b => b[0].position.distanceTo(p) < 34)) continue
    let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 4); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g)
    const q = g.getAttribute('position'), col = new Float32Array(q.count * 3), top = new THREE.Color(TOP[made % 4]), rk = new THREE.Color(0x7a5bd0), rk2 = new THREE.Color(0x4a3192), c = new THREE.Color(), o = rnd() * 50
    for (let i = 0; i < q.count; i++) { let x = q.getX(i), y = q.getY(i), z = q.getZ(i); const w = 1 + .16 * Math.sin(x * 4 + o) * Math.cos(z * 5 + o) + .08 * Math.sin(y * 9 + x * 7 + o); x *= w; z *= w; const hi = y > .12; y = hi ? .12 + (y - .12) * .14 : y * (1.15 + .3 * Math.sin(x * 6 + z * 5 + o)); if (!hi) { const t = 1 - .35 * Math.max(0, -y); x *= t; z *= t } q.setXYZ(i, x, y, z); c.copy(hi ? top : rk).lerp(rk2, hi ? 0 : Math.min(1, Math.max(0, -y))); c.toArray(col, i * 3) }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals()
    const isl = new THREE.Group(), m = new THREE.Mesh(g, toon({ vertexColors: true, rim: .5 })); m.scale.setScalar(rad); addOutline(m, .012); isl.add(m); isl.position.copy(p)
    const cnt = 2 + Math.floor(rnd() * 3)
    for (let j = 0; j < cnt; j++) {
      const nm = j === 0 && rnd() < .12 ? 'dome' : KIT[Math.floor(rnd() * KIT.length)], a = prop(nm, true), h = (SZ[nm] ?? (nm === 'dome' ? 5 : 8)) * (.75 + rnd() * .6), ang = j / cnt * 6.28 + rnd(), rr = nm === 'dome' ? 0 : rad * (.2 + rnd() * .38)
      let mt = pmat.get(nm); if (!mt) { const cr = nm.startsWith('crystal'), li = nm === 'tree-light' || nm === 'plant-balls' || nm === 'tree-float'; mt = toon({ map: a.map, color: new THREE.Color(1.5, 1.45, 1.6), glow: cr ? 0x2a6a88 : li ? 0x33301a : 0x150a22, rim: .6, spec: cr ? .8 : 0 }); pmat.set(nm, mt) }
      const e = new THREE.Mesh(a.geo, mt); e.scale.setScalar(h); e.position.set(Math.cos(ang) * rr, rad * .17, Math.sin(ang) * rr); e.rotation.y = rnd() * 6; addOutline(e, .012); isl.add(e)
    }
    group.add(isl); bob.push([isl, p.y, rnd() * 6]); made++
  }

  // 우주선
  const ships = ['ship-a', 'ship-b', 'ship-c', 'ship-d'].map((n, i) => { const a = prop(n), m = new THREE.Mesh(a.geo, toon({ map: a.map, color: new THREE.Color(1.5, 1.5, 1.6), rim: .5 })); m.scale.setScalar(5); addOutline(m, .018); const g = new THREE.Group(); g.add(m); group.add(g); return { g, i } })
  const shipAt = (i: number, t: number, o: THREE.Vector3) => { const a = t * (.11 + i * .017) + i * 1.7; return o.set(100 + Math.cos(a) * (230 + i * 45), 70 + i * 16 + Math.sin(a * 2.3) * 24, -120 + Math.sin(a) * (200 + i * 30)) }
  const pa = new THREE.Vector3(), pb = new THREE.Vector3()

  // 반짝이는 별 입자 (카메라 주변을 감싸며 속도감을 준다)
  const N = 900, B = 160, dp = new Float32Array(N * 3), dc = new Float32Array(N * 3), cc = new THREE.Color()
  for (let i = 0; i < N; i++) { for (let j = 0; j < 3; j++) dp[i * 3 + j] = rnd() * B; cc.setHSL([.13, .55, .78, .92][i % 4], .9, .8).toArray(dc, i * 3) }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('color', new THREE.BufferAttribute(dc, 3))
  const dm = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Vector3() }, uTime: time, uM: { value: softDot() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec3 color; varying vec3 c; varying float a; uniform vec3 uC; uniform float uTime; void main(){ vec3 p = mod(position - uC, ${B}.) - ${B / 2}. + uC; vec4 m = viewMatrix*vec4(p,1.); float d = -m.z; a = smoothstep(${B / 2}., ${B / 4}., d)*smoothstep(1.,6.,d)*(.55+.45*sin(uTime*3.+position.x*9.)); c = color; gl_PointSize = 460./max(d,1.); gl_Position = projectionMatrix*m; }`, fragmentShader: 'varying vec3 c; varying float a; uniform sampler2D uM; void main(){ gl_FragColor = vec4(c, texture2D(uM, gl_PointCoord).a*a); }' })
  const dust = new THREE.Points(dg, dm); dust.frustumCulled = false; group.add(dust)

  // 별똥별
  const mg = new THREE.PlaneGeometry(1, 1).translate(-.5, 0, 0), met = Array.from({ length: 9 }, () => {
    const m = new THREE.Mesh(mg, new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float uA; void main(){ float k = pow(clamp(u.x,0.,1.),2.5)*smoothstep(.5,.0,abs(u.y-.5)/max(u.x,.05)); gl_FragColor = vec4(mix(vec3(.6,.5,1.),vec3(1.,1.,.9),u.x)*1.6, k*uA); }' }))
    m.frustumCulled = false; group.add(m); return { m, t: rnd() * 6, life: 0, v: new THREE.Vector3() }
  })
  return {
    group,
    update(t, dt, cam) {
      for (const [o, v] of spin) o.rotation.y += v * dt
      for (const [o, y, p] of bob) { o.position.y = y + Math.sin(t * .6 + p) * .9; o.rotation.y = Math.sin(t * .15 + p) * .15 }
      for (const s of ships) { shipAt(s.i, t, pa); shipAt(s.i, t + .25, pb); s.g.position.copy(pa); s.g.lookAt(pb) }
      dm.uniforms.uC.value.copy(cam)
      for (const q of met) {
        q.t -= dt; q.life -= dt; const u = (q.m.material as THREE.ShaderMaterial).uniforms.uA
        if (q.t <= 0) { q.t = 2 + Math.random() * 7; q.life = 1.3; const a = Math.random() * 6.28; q.m.position.set(cam.x + Math.cos(a) * 700, cam.y + 120 + Math.random() * 330, cam.z + Math.sin(a) * 700); q.v.set(-Math.sin(a) * (Math.random() < .5 ? 1 : -1), -.5, Math.cos(a) * .6).normalize(); q.m.scale.set(150, 7, 1) }
        u.value = q.life > 0 ? Math.sin(q.life / 1.3 * Math.PI) : 0; q.m.visible = q.life > 0
        if (q.life > 0) { q.m.position.addScaledVector(q.v, 420 * dt); const x = q.v, z = pa.copy(cam).sub(q.m.position).normalize(), y = pb.crossVectors(z, x).normalize(); q.m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z.crossVectors(x, y))) }
      }
    },
  }
}
void GLSL
