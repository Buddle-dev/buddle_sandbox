import * as THREE from 'three'
import { skinned, fit, bakePart, type Racer } from './assets.ts'
import { toon, addOutline } from './toon.ts'
import { makeKart, type KartModel, type Livery } from './kartModel.ts'

export interface RacerInfo { key: string; name: string; desc: string; model: string; livery: Livery; css: string }
export const RACERS: RacerInfo[] = [
  { key: 'frog', name: '퐁이', desc: '연못별에서 온 개구리', model: 'racer-frog', livery: { main: 0x3ddc84, accent: 0xffd23f, trim: 0xffffff }, css: '#3ddc84' },
  { key: 'panda', name: '단풍', desc: '붉은 행성의 레서판다', model: 'racer-panda', livery: { main: 0xff6b35, accent: 0xfff0d6, trim: 0xffc24b }, css: '#ff7a3d' },
  { key: 'bee', name: '붕붕', desc: '꿀 은하의 꿀벌', model: 'racer-bee', livery: { main: 0xffc51f, accent: 0x3a2f66, trim: 0xfff3b0 }, css: '#ffcb2e' },
  { key: 'flamingo', name: '로즈', desc: '분홍 성운의 플라밍고', model: 'racer-flamingo', livery: { main: 0xff5fa8, accent: 0xffffff, trim: 0xffb3d6 }, css: '#ff6fb1' },
  { key: 'sprout', name: '새싹', desc: '새싹별의 꼬마 외계인', model: 'alien-small', livery: { main: 0x4da8ff, accent: 0xb8ff5c, trim: 0xffffff }, css: '#5db2ff' },
  { key: 'twin', name: '쌍둥', desc: '머리가 둘, 겁은 반', model: 'alien-flying', livery: { main: 0x9b5cff, accent: 0x5cf2e3, trim: 0xe6d6ff }, css: '#a76dff' },
]
export interface Driver { r: Racer; kart: KartModel; root: THREE.Group; info: RacerInfo }
const v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion()
/** 뼈가 자식 뼈를 향하는 방향을 월드 방향 dir로 돌린다 */
function aim(b: THREE.Bone, child: THREE.Object3D, dir: THREE.Vector3) {
  b.updateWorldMatrix(true, false); child.updateWorldMatrix(true, false)
  b.getWorldPosition(v); child.getWorldPosition(w); w.sub(v).normalize()
  q.setFromUnitVectors(w, dir.clone().normalize()); b.getWorldQuaternion(q2); q2.premultiply(q)
  b.parent!.getWorldQuaternion(q).invert(); b.quaternion.copy(q.multiply(q2)); b.updateMatrixWorld(true)
}
const LEGS = ['L', 'R'].flatMap(x => ['Foot', 'UpperLeg', 'LowerLeg'].flatMap(n => [n + x, n + '.' + x]))
export function makeDriver(i: number): Driver {
  const info = RACERS[i], kart = makeKart(info.livery), root = new THREE.Group()
  const panda = info.key === 'panda', astro = info.model.startsWith('racer')
  const r = astro ? skinned(panda ? 'racer-frog' : info.model, info.key === 'frog' ? new THREE.Color(1.25, 1.75, 1.2) : info.key === 'flamingo' ? new THREE.Color(1.25, 1.2, 1.2) : undefined, info.key === 'bee' ? 0xffc51f : info.livery.main, [...LEGS, ...(panda ? ['Head', 'Neck'] : [])]) : skinned(info.model, undefined, info.key === 'twin' ? 0x59e6d2 : 0xa4ee4f, [], true)
  fit(r, panda ? 1.2 : astro ? 1.62 : info.key === 'twin' ? 2.1 : 1.75)
  if (astro) r.root.position.set(0, .3, .22); else r.root.position.set(0, .48, .2)
  if (panda) {
    const h = bakePart('racer-panda', ['Head']), m = new THREE.Mesh(h.geo, toon({ map: h.map, rim: .4 })); m.scale.setScalar(.82); addOutline(m, .03)
    r.mats.push(m.material); m.castShadow = true; const g = new THREE.Group(); g.add(m)
    const back = new THREE.Mesh(new THREE.SphereGeometry(.3, 18, 14), toon({ color: 0xc4581f, rim: .4 })); back.scale.set(1.02, 1.05, .95); back.position.set(0, .34, -.1); addOutline(back, .025); g.add(back)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.33, .075, 10, 24), toon({ color: 0xfff0d6, spec: .5 })); ring.rotation.x = Math.PI / 2; ring.position.y = .03; addOutline(ring, .022); g.add(ring)
    g.position.set(0, .98, .02); r.root.add(g); r.head = g
  }
  r.root.rotation.y = Math.PI
  const B = r.bones, find = (n: string) => B[n] ?? B[n.replace('.', '')]
  if (find('UpperArm.L')) for (const s of ['L', 'R']) {
    const x = s === 'L' ? 1 : -1 // 아직 회전 전 기준: 모델은 +Z를 본다
    r.root.rotation.y = 0; r.root.updateMatrixWorld(true)
    aim(find('UpperArm.' + s), find('LowerArm.' + s), new THREE.Vector3(x * .55, -.75, .45))
    aim(find('LowerArm.' + s), find('Middle1.' + s), new THREE.Vector3(-x * .35, .12, 1))
    r.root.rotation.y = Math.PI
  }
  if (astro && !panda) find('Head').scale.setScalar(1.3)
  for (const k in B) r.rest.set(k, B[k].quaternion.clone())
  kart.body.add(r.root); root.add(kart.root)
  return { r, kart, root, info }
}
