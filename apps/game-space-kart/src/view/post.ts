import * as THREE from 'three'
import { EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, ToneMappingEffect, ToneMappingMode, Effect, EffectAttribute, BlendFunction } from 'postprocessing'

/** 화면이 빨려 들어가는 왜곡 + 방사형 흐림 + 색 번짐 + 만화 집중선 */
class WarpEffect extends Effect {
  constructor() {
    super('Warp', `
      uniform float uBlur, uChroma, uSuck, uLines, uT, uFlash; uniform vec2 uC; uniform vec3 uFC;
      float hh(float n){ return fract(sin(n*91.345)*47453.5453); }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec2 d = uv - uC; float r = length(d*vec2(aspect, 1.));
        float k = uSuck*(1.-smoothstep(0., 1.05, r)); float an = k*.9; float ca = cos(an), sa = sin(an);
        d = vec2(d.x*aspect, d.y); d = mat2(ca, -sa, sa, ca)*d; d.x /= aspect; d *= 1. + k*1.25;
        vec3 c = vec3(0.); float amt = uBlur*.2*smoothstep(.08, .95, r), jit = hh(dot(gl_FragCoord.xy, vec2(.0671, .0583)));
        if (amt + uChroma + uSuck < .002) c = inputColor.rgb;
        else { float w = 0.; for (int i = 0; i < 14; i++) { float t = (float(i)+jit)/14.; float z = 1. - amt*t; float ch = uChroma*.022*r;
          c += vec3(texture2D(inputBuffer, uC + d*(z+ch)).r, texture2D(inputBuffer, uC + d*z).g, texture2D(inputBuffer, uC + d*(z-ch)).b); w += 1.; } c /= w; }
        float a = atan(d.y, d.x*aspect)/6.28318+.5; float ln = 0.;
        for (int q = 0; q < 2; q++) { float n = q == 0 ? 110. : 190., i = floor(a*n), f = fract(a*n), tk = floor(uT*(14.+float(q)*5.)); float h = hh(i + tk*17.3 + float(q)*50.); float st = .42 + .4*hh(i*3.1+tk); ln += step(.8, h)*smoothstep(.5, .1, abs(f-.5))*smoothstep(st, st+.35, r); }
        c += vec3(1., .98, 1.)*min(ln, 1.)*uLines*.75;
        c = mix(c, uFC, uFlash);
        outputColor = vec4(c, 1.);
      }`, {
      blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>([['uBlur', new THREE.Uniform(0)], ['uChroma', new THREE.Uniform(0)], ['uSuck', new THREE.Uniform(0)], ['uLines', new THREE.Uniform(0)], ['uT', new THREE.Uniform(0)], ['uFlash', new THREE.Uniform(0)], ['uC', new THREE.Uniform(new THREE.Vector2(.5, .56))], ['uFC', new THREE.Uniform(new THREE.Color(1.2, 1.1, 1.3))]]),
    })
  }
}
export class Post {
  composer: EffectComposer; warp = new WarpEffect(); suck = 0; flash = 0; blur = 0; lines = 0; chroma = 0; bloom: BloomEffect
  constructor(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera) {
    this.composer = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: 4 })
    this.composer.addPass(new RenderPass(scene, cam))
    this.bloom = new BloomEffect({ intensity: .95, luminanceThreshold: .82, luminanceSmoothing: .25, mipmapBlur: true, radius: .72 })
    this.composer.addPass(new EffectPass(cam, this.bloom))
    this.composer.addPass(new EffectPass(cam, this.warp, new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), new VignetteEffect({ offset: .22, darkness: .48 })))
  }
  /** 목표값으로 부드럽게 이동. suck·flash는 순간 충격 후 감쇠 */
  update(dt: number, t: number, blur: number, lines: number, chroma: number) {
    const e = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, dt * k)
    this.blur = e(this.blur, blur, blur > this.blur ? 9 : 4); this.lines = e(this.lines, lines, 7); this.chroma = e(this.chroma, chroma, 6); this.suck *= Math.exp(-3.4 * dt); this.flash *= Math.exp(-6 * dt)
    const u = this.warp.uniforms, z = (x: number) => x < .003 ? 0 : x
    u.get('uBlur')!.value = z(this.blur); u.get('uLines')!.value = z(this.lines); u.get('uChroma')!.value = z(this.chroma); u.get('uSuck')!.value = z(this.suck); u.get('uFlash')!.value = z(this.flash); u.get('uT')!.value = t
  }
}
