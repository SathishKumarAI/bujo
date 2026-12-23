import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler, { FEEDBACK_LIMIT } from './feedback'

/**
 * The feedback function, against a fake GitHub and a fake Blob store (API-3).
 *
 * Named for what each one stops: a stranger making the owner's token ping a
 * GitHub user, render an image or link, post an unbounded body, or file
 * issues without a limit. The underscore keeps this file from being deployed.
 */

const blobs = new Map<string, string>()
vi.mock('@vercel/blob', () => ({
  list: async ({ prefix }: { prefix: string }) => ({
    blobs: [...blobs.keys()].filter((k) => k.startsWith(prefix)).map((k) => ({ pathname: k, url: `https://blob.test/${k}` })),
  }),
  put: async (pathname: string, body: string) => { blobs.set(pathname, body); return { pathname } },
}))

let issues: { title: string; body: string }[] = []

beforeEach(() => {
  blobs.clear()
  issues = []
  process.env.GITHUB_TOKEN = 'test-token-not-real'
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url.startsWith('https://blob.test/')) return new Response(blobs.get(url.slice(18).split('?')[0]) ?? '')
    issues.push(JSON.parse(String(init?.body)))
    return new Response(JSON.stringify({ html_url: 'https://github.test/1', number: 1 }), { status: 201 })
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  delete process.env.GITHUB_TOKEN
})

async function send(body: Record<string, unknown>, ip = '203.0.113.5') {
  const out = { code: 0, body: undefined as unknown, headers: {} as Record<string, string> }
  const res = {
    status: (n: number) => { out.code = n; return res },
    json: (b: unknown) => { out.body = b },
    setHeader: (k: string, v: string) => { out.headers[k] = v },
  }
  await handler({ method: 'POST', headers: { 'x-forwarded-for': ip }, body }, res)
  return out
}

describe('api/feedback', () => {
  it('breaks every @mention, in the message, the title, the contact and meta', async () => {
    await send({
      message: '@octocat look at this, cc @github/security',
      contact: 'me@example.com @someone',
      meta: { url: 'https://x.test/?u=@dependabot', ua: 'UA @renovate' },
    })
    const { title, body } = issues[0]
    for (const text of [title, body]) expect(text).not.toMatch(/@[A-Za-z0-9]/)
  })

  it('puts the user text in a fence the text cannot close, so Markdown does not render', async () => {
    const message = 'hi\n```\n![x](https://evil.test/i.png) [click](https://evil.test)\n```\n# Heading'
    await send({ message })
    const { body } = issues[0]
    const fence = body.match(/^(`{3,})text\n/)?.[1]
    expect(fence, body).toBeDefined()
    expect(fence!.length).toBeGreaterThan(3)
    // Nothing the user wrote sits outside the fence.
    const inside = body.slice(fence!.length + 5, body.indexOf(`\n${fence}\n`))
    expect(inside).toContain('![x](https://evil.test/i.png)')
    expect(body.slice(body.indexOf(`\n${fence}\n`))).not.toContain('evil.test')
  })

  it('caps and types meta, so the body has a fixed ceiling', async () => {
    await send({ message: 'x'.repeat(5000), contact: 'c'.repeat(5000), meta: { url: 'u'.repeat(50_000), ua: 'a'.repeat(50_000), version: 'not a number' } })
    const { body } = issues[0]
    expect(body.length).toBeLessThan(7000)
    expect(body).not.toContain('data version')
  })

  it('a person sending a few notes in a session never sees a 429', async () => {
    for (let i = 0; i < 5; i++) expect((await send({ message: `note ${i}` })).code).toBe(200)
  })

  it('past the limit, one IP gets 429 with Retry-After and GitHub is not called', async () => {
    for (let i = 0; i < FEEDBACK_LIMIT.max; i++) expect((await send({ message: `note ${i}` })).code).toBe(200)
    const out = await send({ message: 'one more' })
    expect(out.code).toBe(429)
    expect(Number(out.headers['Retry-After'])).toBeGreaterThan(0)
    expect(issues).toHaveLength(FEEDBACK_LIMIT.max)
    expect((await send({ message: 'from elsewhere' }, '192.0.2.8')).code).toBe(200)
  })
})
