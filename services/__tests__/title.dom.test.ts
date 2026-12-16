// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TextProcessor, createReplacementPattern } from '../textProcessor'
import { DOMObserver } from '../domObserver'

vi.mock('@/utils', async importOriginal => ({
  ...await importOriginal<typeof import('@/utils')>(),
  debugLog: () => Promise.resolve(),
}))

const replacements = new Map([[createReplacementPattern('John'), 'Jack']])
const flush = () => new Promise(r => setTimeout(r, 0))

describe('page title', () => {
  let observer: DOMObserver | null = null

  afterEach(() => {
    observer?.disconnect()
    TextProcessor.revertAllReplacements()
    document.title = ''
  })

  it('replaces names in titles set after load (#619)', async () => {
    document.title = 'Inbox'
    observer = new DOMObserver(new TextProcessor())
    observer.setup(replacements)

    document.title = 'Inbox (25) - john@example.com'
    await flush()
    expect(document.title).toBe('Inbox (25) - jack@example.com')
  })

  it('does not loop when the chosen name contains the deadname', async () => {
    const loopy = new Map([[createReplacementPattern('Ann'), 'Ann Lee']])
    observer = new DOMObserver(new TextProcessor())
    observer.setup(loopy)

    document.title = 'Ann'
    await flush()
    await flush()
    expect(document.title).toBe('Ann Lee')
  })

  it('reverts the title on disable', () => {
    document.title = 'John'
    TextProcessor.processTitle(replacements)
    expect(document.title).toBe('Jack')
    TextProcessor.revertAllReplacements()
    expect(document.title).toBe('John')
  })
})
