// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TextProcessor, createReplacementPattern } from '../textProcessor'

vi.mock('@/utils', async importOriginal => ({
  ...await importOriginal<typeof import('@/utils')>(),
  debugLog: () => Promise.resolve(),
}))

const map = (pairs: [string, string][]) =>
  new Map(pairs.map(([dead, chosen]) => [createReplacementPattern(dead), chosen]))

async function run(html: string, pairs: [string, string][], times = 1) {
  document.body.innerHTML = html
  for (let i = 0; i < times; i++) {
    await new TextProcessor().processDocument({
      root: document.body,
      replacements: map(pairs),
      asyncProcessing: false,
    })
  }
  return document.body.textContent
}

describe('TextProcessor in a real DOM', () => {
  beforeEach(() => {
    document.title = ''
  })

  it('replaces a name', async () => {
    expect(await run('<p>Hi John Smith</p>', [['John', 'Jack']])).toBe('Hi Jack Smith')
  })

  it('does not double replace when processed twice (#593)', async () => {
    expect(await run('<p>John Smith</p>', [['John', 'Jack']], 2)).toBe('Jack Smith')
  })

  it('does not recurse when the chosen name contains the deadname (#578)', async () => {
    expect(await run('<p>Marie</p>', [['Marie', 'Jean-Marie']], 2)).toBe('Jean-Marie')
  })

  it('leaves other hyphenated names alone (#578)', async () => {
    expect(await run('<p>Jean-Marie and Marie</p>', [['Marie', 'Jean']])).toBe('Jean-Marie and Jean')
  })

  it('still replaces possessives', async () => {
    expect(await run('<p>Marie\'s book</p>', [['Marie', 'Jean']])).toBe('Jean\'s book')
  })
})

describe('stripNameBoundaries', () => {
  it('returns the bare name pattern used for quick checks', async () => {
    const { stripNameBoundaries } = await import('../textProcessor')
    expect(stripNameBoundaries(createReplacementPattern('Jean-Marie').source)).toBe('Jean[-]Marie')
  })
})

describe('replacement element', () => {
  it('wraps names in an element sites do not style and reverts cleanly (#628)', async () => {
    document.body.innerHTML = '<p>Hi John</p>'
    await new TextProcessor().processDocument({
      root: document.body,
      replacements: map([['John', 'Jack']]),
      asyncProcessing: false,
    })
    expect(document.querySelector('mark')).toBeNull()
    expect(document.querySelector('chosen-name[deadname]')?.textContent).toBe('Jack')
    TextProcessor.revertAllReplacements()
    expect(document.body.innerHTML).toBe('<p>Hi John</p>')
  })
})

describe('overlapping names', () => {
  it('does not duplicate text when names overlap (#593)', async () => {
    expect(await run('<p>Signed in as john.smith@example.com</p>', [
      ['John', 'Jack'],
      ['john.smith@example.com', 'jack.smith@example.com'],
    ])).toBe('Signed in as jack.smith@example.com')
  })

  it('prefers the longer name when two start at the same place', async () => {
    expect(await run('<p>John Smith</p>', [['John', 'Jack'], ['John Smith', 'Jack Doe']])).toBe('Jack Doe')
  })
})
