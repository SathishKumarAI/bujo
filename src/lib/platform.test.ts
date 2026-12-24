import { describe, expect, it } from 'vitest'
import { isMac } from './platform'

// The failure: "⌘K" printed on a Windows laptop, or "Ctrl+K" on a Mac.
describe('isMac', () => {
  const nav = (o: object) => o as Navigator
  it('prefers userAgentData, then navigator.platform', () => {
    expect(isMac(nav({ userAgentData: { platform: 'macOS' }, platform: 'Win32' }))).toBe(true)
    expect(isMac(nav({ userAgentData: { platform: 'Windows' }, platform: 'MacIntel' }))).toBe(false)
    expect(isMac(nav({ platform: 'MacIntel' }))).toBe(true)
    expect(isMac(nav({ platform: 'Linux x86_64' }))).toBe(false)
    expect(isMac(undefined)).toBe(false)
  })
})
