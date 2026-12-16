import { getDataKey } from '@/entrypoints/content/utils'
import { debugLog } from '@/utils'
import type { ReplacementsMap } from '@/utils/types'

interface TextMatch {
  text: string
  index: number
  pattern: RegExp
  replacement: string
}

/**
 * Wrapper element for replaced names. A custom element instead of <mark>/<span> so
 * site CSS aimed at those tags can't add spacing or backgrounds (#628).
 */
export const REPLACEMENT_TAG = 'chosen-name'
export const REPLACEMENT_SELECTOR = `${REPLACEMENT_TAG}[deadname]`

const NAME_START = '(?<!\\p{L}|\\p{L}[-\u2010\u2011])'
const NAME_END = '(?![-\u2010\u2011]?\\p{L})'

/** Strips the word-boundary lookarounds, leaving the bare name pattern */
export const stripNameBoundaries = (source: string): string =>
  source.slice(NAME_START.length, source.length - NAME_END.length)

export const createReplacementPattern = (name: string): RegExp => {
  const escaped = name
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/['']/g, '[\'\']')
    .replace(/[-]/g, '[-]')
  // case insensitive and unicode -- case matching is done in the replaceTextInNode method
  // A hyphen joined to a letter counts as part of the name, so "Marie" doesn't match
  // inside "Jean-Marie" (#578). Apostrophes don't, so "Marie's" still matches.
  return new RegExp(`${NAME_START}${escaped}${NAME_END}`, 'giu')
}

/*
This function doesn't provide an exact case match, which is by design.
It will either match all uppercase, all lowercase, or
default to capitalizing the first letter, i.e Ari

An exact case match could cause problems depending on the length of your name.
For example, with the proper name Aaron and deadname Isabella, this would be an exact match:
Isabella --> Aaron
isaBella --> aarOn
isabeLLA --> aaron (because Aaron is a shorter name, i.e. doesn't have 6th character to capitalize)
*/
function caseMatchReplacement(original: string, replacement: string): string {
  if (original === original.toUpperCase()) return replacement.toUpperCase()
  if (original === original.toLowerCase()) return replacement.toLowerCase()
  return replacement.charAt(0).toUpperCase() + replacement.slice(1)
}

export class TextProcessor {
  private static originalTitle: string | null = null
  // Constructed sheet shared by every shadow root we touch. Adopted sheets aren't
  // affected by page CSP, and updating it restyles all of them at once.
  private static shadowSheet: CSSStyleSheet | null = null

  static setShadowStyle(css: string): void {
    if (typeof CSSStyleSheet === 'undefined') return
    try {
      TextProcessor.shadowSheet ??= new CSSStyleSheet()
      TextProcessor.shadowSheet.replaceSync(css)
    }
    catch {
      // Constructable stylesheets unsupported; shadow names stay unhighlighted
    }
  }

  private static lastSetTitle: string | null = null

  /**
   * Replaces names in document.title. Safe to call whenever the title might have
   * changed (sites like Gmail and Outlook update it long after load).
   * @returns true if the title was changed
   */
  static processTitle(replacements: ReplacementsMap): boolean {
    const current = document.title
    // Skip empty titles and the title we set ourselves, which would otherwise loop
    // forever when a chosen name contains the deadname.
    if (!current || current === TextProcessor.lastSetTitle) return false

    let next = current
    replacements.forEach((replacement, pattern) => {
      next = next.replace(pattern, match => caseMatchReplacement(match, replacement))
    })
    if (next === current) return false

    TextProcessor.originalTitle = current
    TextProcessor.lastSetTitle = next
    document.title = next
    return true
  }

  // https://developer.mozilla.org/en-US/docs/Web/HTML/Element#forms
  private static readonly formElements = new Set([
    'datalist',
    'fieldset',
    'form',
    'input',
    'optgroup',
    'option',
    'select',
    'textarea',
  ])

  // https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes
  // https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes
  // https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Attributes
  private static readonly excludedAttributes: Record<string, readonly string[]> = {
    'contenteditable': ['true', ''],
    'role': [
      'checkbox',
      'input',
      'option',
      'searchbox',
      'select',
      'slider',
      'spinbutton',
      'switch',
      'textbox',
    ],
    'spellcheck': ['true'], // Often indicates editable content
    // ARIA attributes
    'aria-autocomplete': ['inline', 'list', 'both', 'none'],
    'aria-multiline': ['true'],
    'aria-readonly': ['false'],
    'aria-disabled': ['false'],
    'data-editable': ['true'], // Common custom attribute
  }

  private processedNodes = new WeakSet<Node>()
  private seenShadowRoots = new WeakSet<ShadowRoot>()
  /** Called the first time an open shadow root is found, so it can be observed */
  onShadowRoot: ((root: ShadowRoot) => void) | null = null
  private metrics = {
    nodesProcessed: 0,
    replacementsMade: 0,
    accessibilityAttributesUpdated: 0,
    processingTime: 0,
  }

  static readonly accessibilityAttributes = [
    'alt',
    'aria-label',
    'aria-description',
    'title',
    'placeholder',
  ] as const

  getMetrics() {
    return { ...this.metrics }
  }

  resetMetrics(): void {
    this.metrics = {
      nodesProcessed: 0,
      replacementsMade: 0,
      accessibilityAttributesUpdated: 0,
      processingTime: 0,
    }
  }

  /**
   * Processes the subtree either asynchronously (in batches) or synchronously.
   * @param root - The root element.
   * @param replacements - Map of replacement regex patterns and strings.
   * @param asyncProcessing - If true, process nodes in batches asynchronously; if false, process synchronously.
   *
   * When asyncProcessing is false, the entire subtree is processed in one go (which is useful
   * for the initial page load when you need to block until processing finishes).
   */
  processSubtree(
    root: HTMLElement,
    replacements: ReplacementsMap,
    asyncProcessing = true,
  ): Promise<void> | void {
    // TreeWalker.nextNode() doesn't yield the root — handle it explicitly
    if (!this.shouldProcessElement(root)) return asyncProcessing ? Promise.resolve() : undefined
    this.processElementNode(root, replacements)
    if (root.shadowRoot) this.processShadowRoot(root.shadowRoot, replacements)
    const skipTextUntil: { current: HTMLElement | null } = {
      current: this.isFormOrEditable(root) ? root : null,
    }

    if (asyncProcessing) {
      return new Promise((resolve) => {
        const walker = this.createTreeWalker(root)
        const batchSize = 30 // Adjust as needed.
        let count = 0
        let node: Node | null = null

        const processBatch = () => {
          count = 0
          while (count < batchSize && (node = walker.nextNode())) {
            this.processWalkerNode(node, walker, replacements, skipTextUntil)
            count++
          }
          if (!node) {
            // No more nodes to process.
            resolve()
          }
          else {
            // Schedule the next batch.
            requestAnimationFrame(processBatch)
          }
        }

        requestAnimationFrame(processBatch)
      })
    }
    else {
      // Synchronous processing.
      const walker = this.createTreeWalker(root)
      let node: Node | null
      while ((node = walker.nextNode())) {
        this.processWalkerNode(node, walker, replacements, skipTextUntil)
      }
    }
  }

  async processDocument({
    root,
    replacements,
    asyncProcessing = true,
  }: {
    root: HTMLElement
    replacements: ReplacementsMap
    asyncProcessing?: boolean
  }): Promise<void> {
    const startTime = performance.now()

    // Process document title synchronously.
    if (TextProcessor.processTitle(replacements)) this.metrics.replacementsMade++

    await this.processSubtree(root, replacements, asyncProcessing)

    this.metrics.processingTime = performance.now() - startTime

    // @ts-expect-error -- values are defined by WXT
    if ((import.meta.env as { DEV: boolean }).DEV) {
      await debugLog('replacement metrics', {
        nodesProcessed: this.metrics.nodesProcessed,
        replacementsMade: this.metrics.replacementsMade,
        accessibilityAttributesUpdated: this.metrics.accessibilityAttributesUpdated,
        processingTime: `${this.metrics.processingTime.toFixed(2)}ms`,
      })
    }
  }

  /**
   * Open shadow roots aren't reached by a TreeWalker on the light DOM, so widgets
   * (dropdowns, account menus, web components) keep their text there (#483).
   */
  processShadowRoot(shadow: ShadowRoot, replacements: ReplacementsMap): void {
    if (!this.seenShadowRoots.has(shadow)) {
      this.seenShadowRoots.add(shadow)
      const sheet = TextProcessor.shadowSheet
      if (sheet && !shadow.adoptedStyleSheets.includes(sheet)) {
        shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, sheet]
      }
      this.onShadowRoot?.(shadow)
    }
    const walker = this.createTreeWalker(shadow)
    const skipTextUntil: { current: HTMLElement | null } = { current: null }
    let node: Node | null
    while ((node = walker.nextNode())) {
      this.processWalkerNode(node, walker, replacements, skipTextUntil)
    }
  }

  private createTreeWalker(root: Node): TreeWalker {
    return document.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
      { acceptNode: (node: Node) => this.acceptWalkerNode(node) },
    )
  }

  private acceptWalkerNode(node: Node): number {
    if (node.nodeType === Node.TEXT_NODE) {
      return this.processedNodes.has(node)
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT
    }

    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement
      if (!this.shouldProcessElement(el)) return NodeFilter.FILTER_REJECT
      return NodeFilter.FILTER_ACCEPT
    }

    // Path shouldn't reach here
    return NodeFilter.FILTER_ACCEPT
  }

  /**
   * Form controls and editable regions: process attributes but not descendant text (matches legacy shouldProcessText).
   */
  private isFormOrEditable(element: HTMLElement): boolean {
    if (TextProcessor.formElements.has(element.tagName.toLowerCase())) return true
    for (const [attr, values] of Object.entries(TextProcessor.excludedAttributes)) {
      const attrValue = element.getAttribute(attr)?.toLowerCase()
      if (attrValue !== undefined && values.includes(attrValue)) return true
    }
    return false
  }

  private processWalkerNode(
    node: Node,
    walker: TreeWalker,
    replacements: ReplacementsMap,
    skipTextUntil: { current: HTMLElement | null },
  ): void {
    if (skipTextUntil.current && !skipTextUntil.current.contains(node)) {
      skipTextUntil.current = null
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement
      this.processElementNode(node, replacements)
      if (el.shadowRoot) this.processShadowRoot(el.shadowRoot, replacements)
      if (!skipTextUntil.current && this.isFormOrEditable(el)) {
        skipTextUntil.current = el
      }
    }
    else if (node.nodeType === Node.TEXT_NODE) {
      if (!skipTextUntil.current) {
        const textNode = node as Text
        const matches = this.findMatches(textNode.nodeValue ?? '', replacements)
        if (matches.length > 0) {
          const lastInserted = this.replaceTextInNode(textNode, matches)
          // TreeWalker keeps a detached currentNode after replaceChild; sync to inserted subtree.
          // nextNode() descends into the current node's children without filtering it, so
          // point at the mark's own text, not the mark, or the walker would process the
          // replacement again (and loop forever if the chosen name contains the deadname).
          if (lastInserted) walker.currentNode = lastInserted.lastChild ?? lastInserted
        }
      }
    }
  }

  private findMatches(text: string, replacements: ReplacementsMap): TextMatch[] {
    const matches: TextMatch[] = []

    for (const [pattern, replacement] of replacements) {
      pattern.lastIndex = 0 // Reset for global patterns
      let match
      while ((match = pattern.exec(text)) !== null) {
        matches.push({
          text: match[0],
          index: match.index,
          pattern,
          replacement,
        })
      }
    }

    // Sort by position (longest first on ties), then drop matches that overlap an
    // earlier one. Overlaps happen when names nest, e.g. "John" inside the email
    // "john.smith@example.com"; keeping both duplicated the text (#593).
    matches.sort((a, b) => a.index - b.index || b.text.length - a.text.length)
    const kept: TextMatch[] = []
    let end = 0
    for (const match of matches) {
      if (match.index < end) continue
      kept.push(match)
      end = match.index + match.text.length
    }
    return kept
  }

  private processElementNode(node: Node, replacements: ReplacementsMap): void {
    this.metrics.nodesProcessed++

    const element = node as HTMLElement

    for (const attr of TextProcessor.accessibilityAttributes) {
      if (element.hasAttribute(attr)) {
        const value = element.getAttribute(attr)
        if (value) {
          let newValue = value
          replacements.forEach((replacement, pattern) => {
            newValue = newValue.replaceAll(pattern, match =>
              caseMatchReplacement(match, replacement),
            )
          })

          if (newValue !== value) {
            // Store original value before replacement (camelCase)
            element.dataset[getDataKey(attr)] = value
            element.setAttribute(attr, newValue)
            this.metrics.accessibilityAttributesUpdated++
          }
        }
      }
    }
  }

  private replaceTextInNode(textNode: Text, matches: TextMatch[]): Node | null {
    const originalText = textNode.nodeValue
    if (!originalText || !textNode.parentNode) return null

    let lastIndex = 0
    // Create a fragment to hold the text and marks before replacement
    const fragments = new DocumentFragment()

    matches.forEach(({ text, index, replacement }) => {
      // Add any unmatched text that appears before the current match to the container
      if (index > lastIndex) {
        fragments.appendChild(
          document.createTextNode(originalText.slice(lastIndex, index)),
        )
      }

      // Create marked replacement (highlight determined by theme, set in style)
      const markElement = document.createElement(REPLACEMENT_TAG)
      markElement.setAttribute('deadname', '')
      markElement.dataset.original = text
      markElement.textContent = caseMatchReplacement(text, replacement)
      fragments.appendChild(markElement)

      this.metrics.replacementsMade++

      lastIndex = index + text.length
    })

    // Add any remaining text that appears after the last match to the container
    if (lastIndex < originalText.length) {
      fragments.appendChild(
        document.createTextNode(originalText.slice(lastIndex)),
      )
    }

    const lastInserted = fragments.lastChild
    textNode.parentNode.replaceChild(fragments, textNode)
    this.processedNodes.add(textNode)
    return lastInserted
  }

  private shouldProcessElement(element: HTMLElement): boolean {
    return !(
      (element.tagName.toLowerCase() === REPLACEMENT_TAG && element.hasAttribute('deadname'))
      || element.tagName.toLowerCase() === 'script'
      || element.tagName.toLowerCase() === 'style'
      || element.tagName.toLowerCase() === 'noscript'
      || element.tagName.toLowerCase() === 'template'
      || element.tagName.toLowerCase() === 'svg'
    )
  }

  static revertAllReplacements(): void {
    void debugLog('reverting all replacements')

    // Revert document title, unless the page has changed it since we replaced it
    if (TextProcessor.originalTitle !== null && document.title === TextProcessor.lastSetTitle) {
      document.title = TextProcessor.originalTitle
    }
    TextProcessor.originalTitle = null
    TextProcessor.lastSetTitle = null

    TextProcessor.accessibilityAttributes.forEach((attr) => {
      const selector = `[data-deadname-${attr}]`
      const dataKey = getDataKey(attr)
      document.querySelectorAll(selector).forEach((el) => {
        const original = (el as HTMLElement).dataset[dataKey]
        if (original) {
          (el as HTMLElement).setAttribute(attr, original)
          // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
          delete (el as HTMLElement).dataset[dataKey]
        }
      })
    })

    const replacedMarks = document.querySelectorAll(REPLACEMENT_SELECTOR)
    replacedMarks.forEach((mark) => {
      const original = (mark as HTMLElement).dataset.original
      if (original) {
        const textNode = document.createTextNode(original)
        mark.parentNode?.replaceChild(textNode, mark)
      }
    })
  }
}
