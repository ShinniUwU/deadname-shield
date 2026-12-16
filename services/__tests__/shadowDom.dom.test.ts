// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TextProcessor, createReplacementPattern } from '../textProcessor'
import { DOMObserver } from '../domObserver'

vi.mock('@/utils', async importOriginal => ({
  ...await importOriginal<typeof import('@/utils')>(),
  debugLog: () => Promise.resolve(),
}))

const replacements = new Map([[createReplacementPattern('John'), 'Jack']])
const settle = () => new Promise(r => setTimeout(r, 150))

function hostWith(html: string) {
  const host = document.createElement('div')
  host.attachShadow({ mode: 'open' }).innerHTML = html
  return host
}

describe('shadow DOM', () => {
  let observer: DOMObserver | null = null

  afterEach(() => {
    observer?.disconnect()
    document.body.innerHTML = ''
  })

  it('replaces names inside open shadow roots on the first pass (#483)', async () => {
    const host = hostWith('<span>Signed in as John</span>')
    document.body.append(host)
    await new TextProcessor().processDocument({ root: document.body, replacements, asyncProcessing: false })
    expect(host.shadowRoot?.textContent).toBe('Signed in as Jack')
  })

  it('replaces text added to a shadow root later (#569)', async () => {
    const host = hostWith('<ul></ul>')
    document.body.append(host)
    const textProcessor = new TextProcessor()
    observer = new DOMObserver(textProcessor)
    await textProcessor.processDocument({ root: document.body, replacements, asyncProcessing: false })
    observer.setup(replacements)

    const item = document.createElement('li')
    item.textContent = 'John (work account)'
    host.shadowRoot?.querySelector('ul')?.append(item)
    await settle()
    expect(item.textContent).toBe('Jack (work account)')
  })

  it('replaces names in shadow hosts added after load', async () => {
    const textProcessor = new TextProcessor()
    observer = new DOMObserver(textProcessor)
    observer.setup(replacements)

    const host = hostWith('<b>John</b>')
    document.body.append(host)
    await settle()
    expect(host.shadowRoot?.textContent).toBe('Jack')
  })
})
