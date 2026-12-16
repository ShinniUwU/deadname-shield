// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  armUnblockFallback,
  blockContent,
  createSerialQueue,
  unblockContent,
  UNBLOCK_FALLBACK_LOADING_MS,
  UNBLOCK_FALLBACK_READY_MS,
} from '../utils'

const isBlocked = () =>
  document.documentElement.classList.contains('deadname-remover-not-ready')
  || document.getElementById('deadname-remover-blocker') !== null

describe('content blocking', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  afterEach(() => {
    unblockContent()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('blocks and unblocks the page', () => {
    blockContent()
    expect(isBlocked()).toBe(true)
    unblockContent()
    expect(isBlocked()).toBe(false)
  })

  it('unblocks by itself if a run hangs while the page is loading', () => {
    blockContent()
    vi.advanceTimersByTime(UNBLOCK_FALLBACK_LOADING_MS - 1)
    expect(isBlocked()).toBe(true)
    vi.advanceTimersByTime(1)
    expect(isBlocked()).toBe(false)
  })

  it('uses the shorter fallback once the DOM is ready', () => {
    blockContent()
    armUnblockFallback(UNBLOCK_FALLBACK_READY_MS)
    vi.advanceTimersByTime(UNBLOCK_FALLBACK_READY_MS)
    expect(isBlocked()).toBe(false)
  })

  it('does not fire the fallback after a normal unblock', () => {
    blockContent()
    unblockContent()
    blockContent()
    vi.advanceTimersByTime(UNBLOCK_FALLBACK_READY_MS)
    // the first run's timer must not unblock the second run early
    expect(isBlocked()).toBe(true)
  })

  it('works when <head> does not exist yet', () => {
    document.head.remove()
    blockContent()
    expect(document.getElementById('deadname-remover-blocker')).not.toBeNull()
    unblockContent()
    expect(isBlocked()).toBe(false)
    document.documentElement.prepend(document.createElement('head'))
  })
})

describe('createSerialQueue', () => {
  it('never runs two tasks at the same time', async () => {
    const enqueue = createSerialQueue(() => undefined)
    let running = 0
    let maxRunning = 0
    const task = async () => {
      running++
      maxRunning = Math.max(maxRunning, running)
      await new Promise(r => setTimeout(r, 5))
      running--
    }
    await Promise.all([enqueue(task), enqueue(task), enqueue(task)])
    expect(maxRunning).toBe(1)
  })

  it('keeps going after a task throws', async () => {
    const errors: unknown[] = []
    const enqueue = createSerialQueue(e => errors.push(e))
    let ran = false
    void enqueue(() => Promise.reject(new Error('boom')))
    await enqueue(() => {
      ran = true
      return Promise.resolve()
    })
    expect(ran).toBe(true)
    expect(errors).toHaveLength(1)
  })
})
