import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { toon, addOutline, starGeo } from './toon.ts'

export interface Livery { main: number; accent: number; trim: number }
type Part = [THREE.BufferGeometry, number, [number, number, number], [number, number, number]?, [number, number, number]?]
function build(parts: Part[]) {
  const e = new THREE.Euler(), q = new THREE.Quaternion(), mt = new THREE.Matrix4()
  return mergeGeometries(parts.map(([g0, c, p, r = [0, 0, 0], s = [1, 1, 1]]) => {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    g.applyMatrix4(mt.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(...r)), new THREE.Vector3(...s)))
    const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) col.toArray(a, i)
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g
  }))!
}
const box = (x: number, y: number, z: number, r = 0.08) => new RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 2, y / 2, z / 2) * 0.98)
const ball = new THREE.SphereGeometry(1, 22, 16)
const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 6, 14)
const cyl = (a: number, b: number, h: number) => new THREE.CylinderGeometry(a, b, h, 16)

function wheel(r: number, w: number, L: Livery) {
  const pts = [[r * .55, -w * .5], [r * .86, -w * .5], [r * .98, -w * .34], [r, -w * .12], [r, w * .12], [r * .98, w * .34], [r * .86, w * .5], [r * .55, w * .5]].map(p => new THREE.Vector2(p[0], p[1]))
  const P: Part[] = [[new THREE.LatheGeometry(pts, 26), 0x2b2350, [0, 0, 0], [0, 0, Math.PI / 2]], [cyl(r * .6, r * .6, w * .92), L.trim, [0, 0, 0], [0, 0, Math.PI / 2]]]
  for (const x of [-1, 1]) P.push([starGeo(r * .42, .2), L.accent, [x * w * .46, 0, 0], [0, Math.PI / 2, 0]])
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; P.push([box(w * .9, .05, .09, .02), 0x4a3f7d, [0, Math.cos(a) * r, Math.sin(a) * r], [a, 0, 0]]) }
  return build(P)
}

export interface KartModel { root: THREE.Group; body: THREE.Group; front: THREE.Group[]; wheels: THREE.Mesh[]; handle: THREE.Mesh; mats: THREE.MeshToonMaterial[]; exhaust: THREE.Vector3[]; rear: THREE.Vector3[] }
/** 앞쪽이 -Z */
export function makeKart(L: Livery): KartModel {
  const D = 0x3a2f66, W = 0xffffff
  const g = build([
    [box(1.15, .2, 2.35, .1), D, [0, .32, 0]],
    [ball, L.main, [0, .5, -.82], [.12, 0, 0], [.6, .33, .78]],           // 코
    [ball, L.accent, [0, .62, -.98], [.22, 0, 0], [.26, .25, .6]],         // 코 줄무늬
    [starGeo(.17, .3), 0xffe14d, [0, .8, -1.2], [-.95, 0, 0]],
    [cap(.13, .95), W, [0, .36, -1.5], [0, 0, Math.PI / 2]],               // 범퍼
    [cap(.17, .12), L.accent, [-.55, .36, -1.46], [0, 0, Math.PI / 2]], [cap(.17, .12), L.accent, [.55, .36, -1.46], [0, 0, Math.PI / 2]],
    [ball, 0xfff6c9, [-.34, .66, -1.33], [0, 0, 0], [.13, .13, .09]], [ball, 0xfff6c9, [.34, .66, -1.33], [0, 0, 0], [.13, .13, .09]],
    [cap(.25, .85), L.main, [-.68, .46, .08], [Math.PI / 2, 0, 0]], [cap(.25, .85), L.main, [.68, .46, .08], [Math.PI / 2, 0, 0]],
    [cap(.1, .95), L.accent, [-.86, .5, .08], [Math.PI / 2, 0, 0]], [cap(.1, .95), L.accent, [.86, .5, .08], [Math.PI / 2, 0, 0]],
    [box(1.0, .5, .5, .16), L.main, [0, .6, -.36]],                        // 계기판
    [box(.98, .72, .24, .12), L.accent, [0, .8, .7], [-.16, 0, 0]],         // 등받이
    [box(.84, .4, .56, .12), D, [0, .56, 1.02]],                           // 엔진
    [cyl(.16, .13, .5), 0xd9d4f5, [-.27, .66, 1.36], [1.25, 0, 0]], [cyl(.16, .13, .5), 0xd9d4f5, [.27, .66, 1.36], [1.25, 0, 0]],
    [cyl(.11, .11, .04), 0xff8a3d, [-.27, .74, 1.6], [1.25, 0, 0]], [cyl(.11, .11, .04), 0xff8a3d, [.27, .74, 1.6], [1.25, 0, 0]],
    [box(.08, .55, .2, .03), D, [-.42, 1.0, 1.16], [.2, 0, 0]], [box(.08, .55, .2, .03), D, [.42, 1.0, 1.16], [.2, 0, 0]],
    [box(1.75, .1, .46, .05), L.main, [0, 1.3, 1.24], [.16, 0, 0]],         // 날개
    [box(.1, .36, .56, .05), L.accent, [-.88, 1.32, 1.24]], [box(.1, .36, .56, .05), L.accent, [.88, 1.32, 1.24]],
  ])
  const root = new THREE.Group(), body = new THREE.Group(), mat = toon({ vertexColors: true, spec: .75, rim: .5 }), mats = [mat]
  const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true; addOutline(mesh, .03); body.add(mesh); root.add(body)
  const hg = build([[new THREE.TorusGeometry(.24, .05, 8, 20), D, [0, 0, 0]], [cap(.035, .36), D, [0, 0, 0], [0, 0, Math.PI / 2]], [starGeo(.09, .3), 0xffe14d, [0, 0, .03]]])
  const handle = new THREE.Mesh(hg, mat); handle.position.set(0, .98, -.3); handle.rotation.x = -.5; addOutline(handle, .018); body.add(handle)
  const fg = wheel(.37, .32, L), rg = wheel(.45, .42, L), wheels: THREE.Mesh[] = [], front: THREE.Group[] = []
  for (const [x, z, f] of [[-.82, -.88, 1], [.82, -.88, 1], [-.86, .86, 0], [.86, .86, 0]]) {
    const p = new THREE.Group(), m = new THREE.Mesh(f ? fg : rg, mat); m.castShadow = true; addOutline(m, .028); p.position.set(x, f ? .37 : .45, z); p.add(m); root.add(p); wheels.push(m); if (f) front.push(p)
  }
  return { root, body, front, wheels, handle, mats, exhaust: [new THREE.Vector3(-.27, .78, 1.68), new THREE.Vector3(.27, .78, 1.68)], rear: [new THREE.Vector3(-.86, .05, .95), new THREE.Vector3(.86, .05, .95)] }
}
