import * as THREE from 'three'

const ramp = new THREE.DataTexture(new Uint8Array([105, 105, 175, 175, 245, 255, 255, 255]), 8, 1, THREE.RedFormat)
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true

export interface ToonOpt { color?: THREE.ColorRepresentation; map?: THREE.Texture | null; vertexColors?: boolean; rim?: number; rimColor?: THREE.ColorRepresentation; spec?: number; glow?: THREE.ColorRepresentation; glowK?: number; suit?: THREE.ColorRepresentation; skin?: boolean }
/** 만화풍 재질: 3단 명암 + 테두리 빛 + 또렷한 하이라이트 */
export function toon(o: ToonOpt = {}) {
  const m = new THREE.MeshToonMaterial({ color: o.color ?? 0xffffff, map: o.map ?? null, vertexColors: !!o.vertexColors, gradientMap: ramp, emissive: o.glow ?? 0, emissiveIntensity: o.glowK ?? 1 })
  const u = { uRim: { value: new THREE.Color(o.rimColor ?? 0xb9a4ff) }, uRimK: { value: o.rim ?? 0.55 }, uSpec: { value: o.spec ?? 0 }, uFlash: { value: new THREE.Color(0) }, uSuit: { value: new THREE.Color(o.suit ?? 0xffffff) }, uSuitK: { value: o.suit != null ? (o.skin ? 2 : 1) : 0 } }
  m.userData.u = u
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    if (o.suit != null) s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aSuit; varying float vSuit;\nvoid main() { vSuit = aSuit;')
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `uniform vec3 uRim; uniform float uRimK; uniform float uSpec; uniform vec3 uFlash; uniform vec3 uSuit; uniform float uSuitK;${o.suit != null ? '\nvarying float vSuit;' : '\nconst float vSuit = 0.;'}\nvoid main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (uSuitK > 1.5) { // 초록 피부를 밝은 새 색으로
          vec3 dc = diffuseColor.rgb; float gr = smoothstep(.0, .035, dc.g - max(dc.r, dc.b));
          diffuseColor.rgb = mix(dc, uSuit * (.62 + dc.g * 3.), gr);
        } else if (uSuitK > 0. && vSuit > .5) { // 회색 우주복만 골라 팀 색으로 물들인다
          vec3 dc = diffuseColor.rgb; float mx = max(dc.r, max(dc.g, dc.b)), mn = min(dc.r, min(dc.g, dc.b));
          float gray = 1. - smoothstep(.12, .3, (mx - mn) / max(mx, .001));
          vec3 light = mix(vec3(1.), uSuit, .78) * clamp(mx * 2.6, 0., 1.05), dark = uSuit * .28 + vec3(.05, .03, .12);
          diffuseColor.rgb = mix(dc, mix(dark, light, smoothstep(.07, .2, mx)), gray * uSuitK);
        }`)
      .replace('#include <opaque_fragment>', `
        vec3 vd = normalize(vViewPosition);
        float fr = 1. - max(dot(normal, vd), 0.);
        outgoingLight += uRim * uRimK * smoothstep(.55, .72, fr) * (0.45 + .55 * smoothstep(-.2, .6, normal.y));
        vec3 hv = normalize(normalize(vec3(-.35, .85, .5)) + vd);
        outgoingLight += vec3(1.) * uSpec * smoothstep(.955, .972, dot(normal, hv));
        outgoingLight += uFlash;
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'toon3' + (o.suit != null)
  return m
}

/** 같은 위치의 정점끼리 법선을 평균 내서, 각진 모델도 외곽선이 끊기지 않게 한다 */
export function smoothNormals(g: THREE.BufferGeometry) {
  if (g.getAttribute('aSmooth')) return g
  if (!g.getAttribute('normal')) g.computeVertexNormals()
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), out = new Float32Array(p.count * 3), map = new Map<string, number[]>()
  g.computeBoundingSphere(); const q = 4000 / (g.boundingSphere!.radius || 1)
  for (let i = 0; i < p.count; i++) {
    const key = `${Math.round(p.getX(i) * q)},${Math.round(p.getY(i) * q)},${Math.round(p.getZ(i) * q)}`
    const a = map.get(key); if (a) a.push(i); else map.set(key, [i])
  }
  const v = new THREE.Vector3()
  for (const ids of map.values()) {
    v.set(0, 0, 0); for (const i of ids) v.add(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)))
    v.normalize(); for (const i of ids) v.toArray(out, i * 3)
  }
  g.setAttribute('aSmooth', new THREE.BufferAttribute(out, 3)); return g
}

export function outlineMat(thick: number, color: THREE.ColorRepresentation = 0x1b0f3a) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })
  m.onBeforeCompile = s => {
    s.uniforms.uT = { value: thick }
    s.vertexShader = 'attribute vec3 aSmooth; uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + aSmooth * uT;')
  }
  m.customProgramCacheKey = () => 'outline1'
  return m
}
export function addOutline(mesh: THREE.Mesh, thick = 0.03, color?: THREE.ColorRepresentation) {
  smoothNormals(mesh.geometry)
  let o: THREE.Mesh
  if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) { const s = mesh as THREE.SkinnedMesh; const k = new THREE.SkinnedMesh(s.geometry, outlineMat(thick, color)); k.bind(s.skeleton, s.bindMatrix); o = k; mesh.parent!.add(o); o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale) }
  else { o = new THREE.Mesh(mesh.geometry, outlineMat(thick, color)); mesh.add(o) }
  o.frustumCulled = mesh.frustumCulled; o.name = 'outline'
  return o
}

export function starShape(r = 1, inner = 0.52) {
  const s = new THREE.Shape(), pts: THREE.Vector2[] = []
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? inner * r : r; pts.push(new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q)) }
  const mid = (a: THREE.Vector2, b: THREE.Vector2, t: number) => a.clone().lerp(b, t)
  pts.forEach((p, i) => { const a = pts[(i + 9) % 10], b = pts[(i + 1) % 10], x = mid(p, a, 0.3), y = mid(p, b, 0.3); if (!i) s.moveTo(x.x, x.y); else s.lineTo(x.x, x.y); s.quadraticCurveTo(p.x, p.y, y.x, y.y) })
  s.closePath(); return s
}
/** 통통한 별 (게임 전체에서 공용) */
export function starGeo(r = 1, depth = 0.35) {
  const g = new THREE.ExtrudeGeometry(starShape(r), { depth: depth * r, bevelEnabled: true, bevelThickness: 0.2 * r, bevelSize: 0.14 * r, bevelSegments: 2, curveSegments: 3 })
  g.translate(0, 0, -depth * r / 2); return g
}
