import { createReplacementPattern, REPLACEMENT_SELECTOR, TextProcessor } from '@/services/textProcessor'
import { debugLog, errorLog, kebabToCamel } from '@/utils'
import type { Names, ReplacementsMap, NameEntry, UserSettings } from '@/utils/types'

export async function waitUntilDOMReady() {
  if (document.readyState !== 'complete' && document.readyState !== 'interactive') {
    await debugLog('waiting for DOM to be ready')
    await new Promise((resolve) => {
      document.addEventListener('DOMContentLoaded', resolve, { once: true })
    })
    await debugLog('DOM is ready')
  }
}

const BLOCKER_ID = 'deadname-remover-blocker'
const NOT_READY_CLASS = 'deadname-remover-not-ready'

// Safety net so a hung or failed run can never leave the page hidden. Processing
// itself is synchronous, so these timers can only fire while a run is stuck
// awaiting something, not in the middle of replacing names.
export const UNBLOCK_FALLBACK_LOADING_MS = 10_000
export const UNBLOCK_FALLBACK_READY_MS = 2_000
let unblockTimer: ReturnType<typeof setTimeout> | null = null

export function armUnblockFallback(ms: number) {
  if (unblockTimer) clearTimeout(unblockTimer)
  unblockTimer = setTimeout(() => {
    unblockTimer = null
    if (!document.getElementById(BLOCKER_ID)) return
    errorLog(`page still blocked after ${String(ms)}ms, unblocking so it does not stay blank`)
    unblockContent()
  }, ms)
}

export function blockContent() {
  if (document.getElementById(BLOCKER_ID)) return

  // Despite what TypeScript thinks, sometimes these aren't available which causes
  // the extension to err out at this step and not replace names.
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  document.documentElement?.classList.add(NOT_READY_CLASS)
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  document.body?.classList.add(NOT_READY_CLASS)

  const style = document.createElement('style')
  style.id = BLOCKER_ID
  style.textContent = `
    html.${NOT_READY_CLASS}, body.${NOT_READY_CLASS} {
      visibility: hidden !important;
    }
  `
  // <head> may not exist yet at document_start
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  ;(document.head ?? document.documentElement).appendChild(style)
  armUnblockFallback(UNBLOCK_FALLBACK_LOADING_MS)
}

export function unblockContent() {
  if (unblockTimer) {
    clearTimeout(unblockTimer)
    unblockTimer = null
  }
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  document.documentElement?.classList.remove(NOT_READY_CLASS)
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  document.body?.classList.remove(NOT_READY_CLASS)
  document.getElementById(BLOCKER_ID)?.remove()
}

/**
 * Returns a function that runs async tasks one at a time, in call order.
 * A failing task is reported through onError and does not stop later tasks.
 */
export function createSerialQueue(onError: (error: unknown) => void) {
  let tail: Promise<void> = Promise.resolve()
  return (task: () => Promise<void>): Promise<void> => {
    tail = tail.then(task).catch(onError)
    return tail
  }
}

export function createReplacementsMap(names: Names): ReplacementsMap {
  const replacements: ReplacementsMap = new Map<RegExp, string>()
  Object.values(names).forEach((nameArray: NameEntry[]) => {
    nameArray.forEach(({ mappings }) => {
      replacements.set(createReplacementPattern(mappings[0]), mappings[1])
    })
  })
  return replacements
}

export function setStyle({
  document,
  theme,
  highlight,
}: {
  document: Document
  theme: UserSettings['theme']
  highlight: boolean
}): void {
  document.querySelector('style[deadname]')?.remove()

  const backgroundStyling = {
    'non-binary': 'linear-gradient(90deg, rgb(255, 244, 48) 0%, white 25%, rgb(156, 89, 209) 50%, white 75%, rgb(255, 244, 48) 100%)',
    'trans': 'linear-gradient(90deg, rgba(85,205,252) 0%, rgb(247,168,184) 25%, white 50%, rgb(247,168,184) 75%, rgb(85,205,252) 100%)',
    'high-contrast': 'yellow',
  } as const

  const style: Element = document.createElement('style')
  style.setAttribute('deadname', '')
  document.head.appendChild(style)

  // Add CSS rules directly to the style element
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  const sheet = (style as HTMLStyleElement).sheet!
  const rule = `
    /* Styling for the Deadname Shield extension. Selection based on attribute to avoid styling conflicts based on class. */
    ${REPLACEMENT_SELECTOR} {
      all: unset;
      background: ${highlight ? backgroundStyling[theme] : 'none'};
      color: ${highlight ? 'black' : 'inherit'};
    }
  `
  sheet.insertRule(rule)
  // Document styles don't reach into shadow roots, so they get the same rule
  TextProcessor.setShadowStyle(rule)
}

/**
 * Converts a kebab-cased attribute name into camelCase format,
 * prefixing it with 'deadname-' to create a data key.
 *
 * @param {string} attr - The attribute name in kebab-case.
 * @returns {string} The converted data key in camelCase.
 */
export function getDataKey(attr: string): string {
  return kebabToCamel(`deadname-${attr}`)
}
