import { TextProcessor, stripNameBoundaries } from './textProcessor'

const scheduleIdle: (cb: () => void) => void
  = typeof requestIdleCallback === 'function'
    ? cb => requestIdleCallback(cb, { timeout: 100 })
    : cb => setTimeout(cb, 0)

/** Shared so reconnect cannot drift from the initial observe() config */
const OBSERVE_OPTIONS: MutationObserverInit = {
  childList: true,
  subtree: true,
  characterData: true,
}

export class DOMObserver {
  private observer: MutationObserver | null = null
  private titleObserver: MutationObserver | null = null
  private textProcessor: TextProcessor

  private shadowRoots: ShadowRoot[] = []
  private shadowObservers: MutationObserver[] = []
  private handleMutations: MutationCallback | null = null

  constructor(textProcessor: TextProcessor) {
    this.textProcessor = textProcessor
    // Shadow roots found during the initial pass (before setup) are queued and
    // observed once setup runs; later ones are observed right away.
    textProcessor.onShadowRoot = (root) => {
      this.shadowRoots.push(root)
      this.observeShadowRoot(root)
    }
  }

  private observeShadowRoot(root: ShadowRoot): void {
    if (!this.handleMutations) return
    const observer = new MutationObserver(this.handleMutations)
    observer.observe(root, OBSERVE_OPTIONS)
    this.shadowObservers.push(observer)
  }

  /** Text inside shadow roots isn't part of textContent, so hosts always need a pass */
  private containsShadowHost(root: HTMLElement): boolean {
    if (root.shadowRoot) return true
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT)
    while (walker.nextNode()) {
      if ((walker.currentNode as HTMLElement).shadowRoot) return true
    }
    return false
  }

  private matchesQuickCheck(text: string, quickCheck: RegExp): boolean {
    quickCheck.lastIndex = 0
    return quickCheck.test(text)
  }

  private hasAnyMatch(root: HTMLElement, quickCheck: RegExp): boolean {
    const text = root.textContent
    if (text && this.matchesQuickCheck(text, quickCheck)) return true

    // Check the root element itself (querySelectorAll only searches descendants)
    for (const attr of TextProcessor.accessibilityAttributes) {
      const value = root.getAttribute(attr)
      if (value && this.matchesQuickCheck(value, quickCheck)) return true
    }

    const selector = TextProcessor.accessibilityAttributes
      .map(attr => `[${attr}]`)
      .join(',')
    const nodes = root.querySelectorAll(selector)
    for (const el of nodes) {
      for (const attr of TextProcessor.accessibilityAttributes) {
        const value = el.getAttribute(attr)
        if (value && this.matchesQuickCheck(value, quickCheck)) return true
      }
    }
    return false
  }

  /**
   * characterData updates are small but high volume, run quick check
   * on content before adding overhead of enqueuing
   */
  private shouldEnqueueCharacterData(
    mutation: MutationRecord,
    quickCheck: RegExp | null,
  ): HTMLElement | null {
    if (!quickCheck) return null
    if (mutation.target.nodeType !== Node.TEXT_NODE) return null

    const textNode = mutation.target as Text
    const parent = textNode.parentElement
    if (!parent) return null

    const value = textNode.nodeValue
    if (!value) return null

    if (!this.matchesQuickCheck(value, quickCheck)) return null

    return parent
  }

  setup(replacements: Map<RegExp, string>): void {
    // Clean up any existing observer
    this.disconnect()

    const quickCheckSources: string[] = []
    for (const pattern of replacements.keys()) {
      // Strip Unicode word boundary lookaround for fast pre-check
      quickCheckSources.push(stripNameBoundaries(pattern.source))
    }
    const quickCheck = quickCheckSources.length > 0
      ? new RegExp(quickCheckSources.join('|'), 'iu')
      : null

    const pendingRoots = new Set<HTMLElement>()
    let scheduled = false

    const handleMutations = (mutations: MutationRecord[]) => {
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => {
            if (node instanceof HTMLElement) {
              pendingRoots.add(node)
            }
            else if (node.nodeType === Node.TEXT_NODE && node.parentElement) {
              // Process the parent element if needed.
              pendingRoots.add(node.parentElement)
            }
          })
        }
        else if (mutation.type === 'characterData') {
          const parent = this.shouldEnqueueCharacterData(mutation, quickCheck)
          if (parent) pendingRoots.add(parent)
        }
      }
      if (pendingRoots.size > 0 && !scheduled) {
        const observerForThisFlush = this.observer
        if (!observerForThisFlush) {
          return
        }
        scheduled = true
        scheduleIdle(() => {
          if (this.observer !== observerForThisFlush) {
            pendingRoots.clear()
            scheduled = false
            return
          }

          const rootsArray = Array.from(pendingRoots)
          pendingRoots.clear()
          scheduled = false

          const deduped = rootsArray.filter(root =>
            !rootsArray.some(other => other !== root && other.contains(root)),
          )

          observerForThisFlush.disconnect()
          try {
            for (const root of deduped) {
              if (!quickCheck || this.hasAnyMatch(root, quickCheck) || this.containsShadowHost(root)) {
                void this.textProcessor.processSubtree(root, replacements, false)
              }
            }
          }
          finally {
            observerForThisFlush.observe(document.body, OBSERVE_OPTIONS)
          }
        })
      }
    }

    this.handleMutations = handleMutations
    this.observer = new MutationObserver(handleMutations)
    this.observer.observe(document.body, OBSERVE_OPTIONS)
    this.shadowRoots.forEach((root) => {
      this.observeShadowRoot(root)
    })

    // Watch for title changes after load (Gmail, Outlook and other apps update it)
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    const titleRoot = document.head ?? document.documentElement
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (titleRoot) {
      this.titleObserver = new MutationObserver(() => {
        TextProcessor.processTitle(replacements)
      })
      this.titleObserver.observe(titleRoot, OBSERVE_OPTIONS)
    }
  }

  disconnect(): void {
    if (this.observer) {
      this.observer.disconnect()
      this.observer = null
    }
    if (this.titleObserver) {
      this.titleObserver.disconnect()
      this.titleObserver = null
    }
    this.shadowObservers.forEach((observer) => {
      observer.disconnect()
    })
    this.shadowObservers = []
    this.handleMutations = null
  }
}
