import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js'
import { toon, addOutline, smoothNormals } from './toon.ts'

const NAMES = ['racer-frog', 'racer-bee', 'racer-flamingo', 'racer-panda', 'alien-small', 'alien-flying', 'ship-a', 'ship-b', 'ship-c', 'ship-d',
  'planet-purple', 'planet-stripe', 'planet-moon', 'planet-redring', 'planet-lava', 'planet-ice', 'planet-ring', 'planet-star', 'planet-x', 'planet-y', 'planet-z',
  'plant-balls', 'tree-light', 'tree-float', 'tree-swirl', 'tree-swirl2', 'crystal-a', 'crystal-b', 'plant-helix', 'tree-blob', 'pickup-thunder', 'dome']
export const raw = new Map<string, THREE.Object3D>()
export const clips = new Map<string, THREE.AnimationClip[]>()

export async function loadAll(progress: (p: number) => void) {
  const l = new GLTFLoader(); let n = 0
  await Promise.all(NAMES.map(async k => { const g = await l.loadAsync(`${import.meta.env.BASE_URL}models/${k}.glb`); raw.set(k, g.scene); clips.set(k, g.animations); progress(++n / NAMES.length) }))
}

/** 정적 모델 하나를 단일 지오메트리로 꺼낸다. 크기는 반지름 1, 바닥 기준 옵션 */
const cache = new Map<string, { geo: THREE.BufferGeometry; map: THREE.Texture | null }>()
export function prop(name: string, floor = false) {
  const key = name + floor; const c = cache.get(key); if (c) return c
  const root = raw.get(name)!; root.updateMatrixWorld(true)
  let geo!: THREE.BufferGeometry, map: THREE.Texture | null = null
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !geo) { geo = m.geometry.clone().applyMatrix4(m.matrixWorld); map = (m.material as THREE.MeshStandardMaterial).map } })
  geo.computeBoundingBox(); const b = geo.boundingBox!, ctr = b.getCenter(new THREE.Vector3())
  geo.translate(-ctr.x, floor ? -b.min.y : -ctr.y, -ctr.z)
  const sz = b.getSize(new THREE.Vector3()), k = floor ? 1 / sz.y : 2 / Math.max(sz.x, sz.y, sz.z); geo.scale(k, k, k)
  smoothNormals(geo); const r = { geo, map }; cache.set(key, r); return r
}

export interface Racer { root: THREE.Group; bones: Record<string, THREE.Bone>; rest: Map<string, THREE.Quaternion>; mats: THREE.MeshToonMaterial[]; head?: THREE.Object3D }

/** 뼈 하나에 주로 붙어 있는 삼각형만 남긴다 */
function keepBone(g: THREE.BufferGeometry, ok: (bone: number) => boolean) {
  const si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), ix = g.index!, out: number[] = []
  const main = (v: number) => { let b = 0, w = -1; for (let i = 0; i < 4; i++) if (sw.getComponent(v, i) > w) { w = sw.getComponent(v, i); b = si.getComponent(v, i) } return b }
  for (let i = 0; i < ix.count; i += 3) if (ok(main(ix.getX(i))) && ok(main(ix.getX(i + 1))) && ok(main(ix.getX(i + 2)))) out.push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2))
  const n = g.clone(); n.setIndex(out); return n
}
/** 스킨 메시의 일부 뼈 부위만 현재 자세 그대로 굳혀 정적 지오메트리로 만든다 (높이 1, 바닥 중심 기준) */
export function bakePart(name: string, bones: string[]) {
  const root = skClone(raw.get(name)!); root.updateMatrixWorld(true); let s!: THREE.SkinnedMesh
  root.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) s = o as THREE.SkinnedMesh })
  const ids = new Set(s.skeleton.bones.map((b, i) => bones.includes(b.name) ? i : -1)), g0 = keepBone(s.geometry, b => ids.has(b))
  const p = g0.getAttribute('position').clone() as THREE.BufferAttribute, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); s.applyBoneTransform(i, v); v.applyMatrix4(s.matrixWorld); p.setXYZ(i, v.x, v.y, v.z) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', p); g.setAttribute('uv', g0.getAttribute('uv')); g.setIndex(g0.index)
  const f = g.toNonIndexed(); f.computeVertexNormals(); f.computeBoundingBox(); const b = f.boundingBox!, c = b.getCenter(new THREE.Vector3()), h = b.max.y - b.min.y
  f.translate(-c.x, -b.min.y, -c.z); f.scale(1 / h, 1 / h, 1 / h); smoothNormals(f)
  return { geo: f, map: (s.material as THREE.MeshStandardMaterial).map }
}
export { keepBone }

export function skinned(name: string, tint?: THREE.ColorRepresentation, suit?: THREE.ColorRepresentation, drop: string[] = [], skin = false): Racer {
  const root = new THREE.Group(), m = skClone(raw.get(name)!) as THREE.Object3D, mats: THREE.MeshToonMaterial[] = [], kill: THREE.Object3D[] = [], sk: THREE.SkinnedMesh[] = []
  m.traverse(o => { if (/pistol|gun/i.test(o.name)) kill.push(o); else if ((o as THREE.SkinnedMesh).isSkinnedMesh) sk.push(o as THREE.SkinnedMesh) })
  kill.forEach(o => o.removeFromParent()); root.add(m)
  const bones: Record<string, THREE.Bone> = {}, rest = new Map<string, THREE.Quaternion>()
  for (const s of sk) {
    const mt = toon({ map: (s.material as THREE.MeshStandardMaterial).map, color: tint, rim: 0.4, suit, skin }); s.material = mt; mats.push(mt); if (drop.length) { const no = new Set(s.skeleton.bones.map((b, i) => drop.includes(b.name) ? i : -1)); s.geometry = keepBone(s.geometry, b => !no.has(b)) } if (suit != null) {
      s.geometry = s.geometry.clone(); const si = s.geometry.getAttribute('skinIndex'), sw = s.geometry.getAttribute('skinWeight'), a = new Float32Array(si.count), hd = new Set(s.skeleton.bones.map((b, i) => /^(Head|Neck)$/.test(b.name) ? i : -1))
      for (let i = 0; i < a.length; i++) { let w = 0; for (let j = 0; j < 4; j++) if (hd.has(si.getComponent(i, j))) w += sw.getComponent(i, j); a[i] = w > .5 ? 0 : 1 }
      s.geometry.setAttribute('aSuit', new THREE.BufferAttribute(a, 1))
    }
    s.frustumCulled = false; s.castShadow = true
    s.skeleton.bones.forEach(b => { bones[b.name] = b; rest.set(b.name, b.quaternion.clone()) })
  }
  root.userData.sk = sk
  return { root, bones, rest, mats }
}
/** 스킨 적용 후 실제 크기를 재서 키를 맞추고 외곽선을 붙인다 */
export function fit(r: Racer, height: number, outline = 0.025) {
  r.root.updateMatrixWorld(true)
  const box = new THREE.Box3(); for (const s of r.root.userData.sk as THREE.SkinnedMesh[]) box.expandByObject(s, true)
  const k = height / (box.max.y - box.min.y), inner = r.root.children[0]
  inner.scale.multiplyScalar(k); inner.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k)
  for (const s of r.root.userData.sk as THREE.SkinnedMesh[]) addOutline(s, outline / (100 * k))
  return r
}
