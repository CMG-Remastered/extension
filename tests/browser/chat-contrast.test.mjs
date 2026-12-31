import test from 'node:test'
import assert from 'node:assert/strict'
import { openFixture } from './extension.mjs'
import { eventHtml, eventPath } from './event-fixture.mjs'

// Model CMG's dark defaults, including the descendant spans it colors independently.
const chat = `<style>
  .chat-component-container a, .chat-component-container a:visited,
  .chat-component-container .chat-window .chat-window-header span { color: white }
  .chat-component-container a:hover, .chat-component-container a:visited:hover,
  .chat-component-container .chat-accordion .chat-preview-name:hover { color: #b3b3b3 }
  .chat-component-container .chat-preview-friend, .chat-component-container .chat-lobby-list-item { background: #252525 }
  .chat-component-container .chat-preview-friend, .chat-component-container .chat-preview-match { transition: background-color 150ms }
  .chat-component-container .chat-preview-friend .chat-preview-details { color: #b3b3b3 }
  .chat-component-container .chat-preview-message .relative-last-message-time { color: #ff2f57 }
  .chat-window {display:flex;flex-direction:column}
  .chat-message-details {display:flex}
</style>
<div class="chat-component-container" id="chat-component">
  <button class="chat-panel-open-button">Chat</button>
  <div class="chat-panel is-opened"><div class="chat-panel-content"><div class="chat-accordion">
    <div class="chat-accordion-menu is-opened">Players</div>
    <div class="chat-accordion-content">
      <div class="chat-lobby-list-item">Team finder</div>
      <div class="chat-preview-friend"><div class="chat-preview-info">
        <a href="/profile/42" class="chat-preview-name">Player</a>
        <div class="chat-preview-details">Available</div>
      </div></div>
      <div class="chat-preview-match"><div class="chat-preview-info">
        <a class="chat-preview-name">Playoffs</a>
        <div class="chat-preview-message"><span class="relative-last-message-time">2 min ago</span></div>
        <a href="/my-matches" class="match-details-link">Match details</a>
      </div></div>
    </div>
  </div></div></div>
</div>`
const thread = `<div class="chat-window">
  <div class="chat-window-header"><div class="chat-window-preview">
    <span class="preview-date"><span>Today</span></span>
  </div></div>
  <div class="chat-window-messages"><div class="chat-window-messages-wrapper">
    <div class="chat-message-details"><a href="/profile/42">Player</a><span>10:30 AM</span></div>
    <div class="chat-message"><div class="chat-message-content">
      <a href="https://example.test/">External link</a>
      <a href="/profile/42/sample">/profile/42/sample</a>
    </div></div>
    <div class="info-container"><div class="info-text"><a href="/faq">Rules</a></div></div>
  </div></div>
</div>`

function luminance(rgb) {
  return rgb.slice(0, 3).reduce((total, c, i) => {
    const x = c / 255
    return (
      total +
      [0.2126, 0.7152, 0.0722][i] * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
    )
  }, 0)
}

test('Chat text stays legible on hover and keyboard focus in both themes', async t => {
  const page = await openFixture(t, eventPath, eventHtml + chat)
  const panel = page.locator('#chat-component:popover-open')
  await panel.waitFor()
  const failures = []
  async function check(selector, interactive = false, child) {
    const target = panel.locator(selector)
    const text = child ? target.locator(child) : target
    for (const [theme, width] of [
      ['light', 390],
      ['dark', 1280],
    ]) {
      await page.setViewportSize({ width, height: 840 })
      await page.evaluate(theme => (document.documentElement.dataset.tvTheme = theme), theme)
      for (const state of interactive ? ['normal', 'hover', 'focus'] : ['normal']) {
        if (state === 'normal') {
          await page.mouse.move(0, 0)
          await page.evaluate(() => document.activeElement.blur())
        }
        if (state === 'hover') await target.hover()
        if (state === 'focus') {
          await page.mouse.move(0, 0)
          await page.keyboard.press('Tab')
          await target.focus()
          assert.ok(await target.evaluate(el => el.matches(':focus-visible')))
        }
        const [ink, background] = await text.evaluate(el => {
          const rgb = s => s.match(/[\d.]+/g).map(Number)
          const ink = rgb(getComputedStyle(el).color)
          while (el) {
            const bg = rgb(getComputedStyle(el).backgroundColor)
            if (bg.length === 3) return [ink, bg]
            el = el.parentElement
          }
          throw new Error('No opaque surface')
        })
        const a = luminance(ink),
          b = luminance(background)
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
        const lightSurface = b > 0.5
        if (lightSurface !== (theme === 'light') || ratio < 4.5)
          failures.push([selector, state, theme, ink, background, ratio.toFixed(2)])
      }
    }
  }
  await check('.chat-lobby-list-item', true)
  await check('.chat-preview-friend .chat-preview-name', true)
  await check('.chat-preview-details')
  await check('.relative-last-message-time')
  await check('.match-details-link', true)
  await panel.evaluate((el, html) => el.insertAdjacentHTML('afterbegin', html), thread)
  await check('.preview-date span')
  await check('.chat-message-details a', true)
  await check('.chat-message-details span')
  await check('.chat-message-content a[href^="https://example"]', true)
  await check('.tv-chat-preview a[data-tv-chat-link]', true, '.tv-chat-name')
  await check('.info-text a', true)
  assert.deepEqual(failures, [])
})
