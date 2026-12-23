import config from '../vercel.json' with { type: 'json' }

const all = config.headers.find((h) => h.source === '/(.*)')
const get = (key: string) => all?.headers.find((h) => h.key.toLowerCase() === key.toLowerCase())?.value

describe('zone 응답 헤더 (vercel.json)', () => {
  it('검색 엔진에 잡히지 않는다', () => {
    expect(get('X-Robots-Tag')).toContain('noindex')
  })

  it('게임 주소(id)가 Referer 로 새지 않는다', () => {
    expect(get('Referrer-Policy')).toBe('no-referrer')
  })

  it('CSP 는 외부 출처를 하나도 열지 않는다', () => {
    const csp = get('Content-Security-Policy') ?? ''
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).not.toMatch(/https?:/)
    expect(csp).not.toContain("'unsafe-eval'")
    // 좁혀 둔 지시어 — 넓히려면 apps/web/src/security/headers.ts 의 gameContentSecurityPolicy 와 같이 바꾼다(web 의 headers.test 가 둘을 비교한다)
    expect(csp).toMatch(/script-src 'self';/)
    expect(csp).toMatch(/connect-src 'self' blob:;/)
    expect(csp).toMatch(/worker-src 'self';/)
  })

  it('index.html 은 캐시하지 않는다 — rev 를 올리면 옛 주소가 바로 죽어야 한다', () => {
    expect(get('Cache-Control')).toContain('must-revalidate')
  })
})
