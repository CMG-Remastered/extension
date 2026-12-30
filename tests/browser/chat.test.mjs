import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'
import { chromium } from 'playwright'
import { openFixture } from './extension.mjs'

test('the header mirrors the chat button and ignores friend request counters', async t => {
  const page = await openFixture(
    t,
    '/',
    `<!doctype html><a href="/challenges">Challenges</a><a href="/tournaments">Events</a>
    <div id="chat-component">
      <button class="chat-panel-open-button"></button>
      <div class="chat-panel">
        <div class="chat-accordion-menu second-level">Sent <div class="unseen-chats-number">1</div></div>
      </div>
    </div>`,
  )
  const header = page.frameLocator('dialog[data-team-view-home] iframe')
  const chat = header.locator('[data-tv-tool="chat"]')
  const badge = chat.locator(':scope > span')
  await chat.waitFor()
  assert.equal(await badge.count(), 0)
  assert.equal(await chat.getAttribute('aria-label'), 'Chat')

  const button = page.locator('.chat-panel-open-button')
  await button.evaluate(el => {
    const count = document.createElement('div')
    count.className = 'unseen-chats-number'
    count.textContent = '2'
    el.append(count)
  })
  await badge.waitFor()
  assert.equal(await badge.innerText(), '2')
  assert.equal(await chat.getAttribute('aria-label'), 'Chat, 2 unread')

  await button.locator('.unseen-chats-number').evaluate(el => el.remove())
  await badge.waitFor({ state: 'detached' })
  assert.equal(await chat.getAttribute('aria-label'), 'Chat')
  assert.equal(await page.locator('.chat-panel .unseen-chats-number').textContent(), '1')
})

test('chat fetches team stats only on request and leaves unrelated links alone', async t => {
  const browser = await chromium.launch({ headless: true })
  t.after(() => browser.close())
  const page = await browser.newPage({ serviceWorkers: 'block' })
  page.setDefaultTimeout(5000)
  const origin = 'https://www.checkmategaming.com'
  const team = origin + '/team/1234567890123456/sample-comets'
  const links = [team, 'https://example.test/team/123/mock', origin + '/account-manage']
  const messages = links
    .map(url => `<div class="chat-message-content"><a href="${url}">${url}</a></div>`)
    .join('')
  const chat = `<!doctype html>
    <div id="chat-component" data-tv-panel="chat" popover>
      <div class="chat-window">
        <div class="chat-window-header"></div>
        <div class="chat-window-messages">
          <div class="chat-window-messages-wrapper">${messages}</div>
        </div>
      </div>
    </div>`
  const profile = `<div id="team-profile-page" data-team-id="1234567890123456">
    <div class="profile-header-name">Sample Comets</div>
    <div class="stat-contents"><span class="stat-header">Career Record</span><h3>7W - 3L</h3></div>
  </div>`
  const requests = []
  await page.context().route('**/*', route => {
    const request = route.request()
    if (request.isNavigationRequest() && request.url() === origin + '/home') {
      return route.fulfill({ contentType: 'text/html', body: chat })
    }
    requests.push(request.url())
    if (request.url() === team) return route.fulfill({ contentType: 'text/html', body: profile })
    return route.abort()
  })
  await page.goto(origin + '/home')
  await page.addScriptTag({
    path: resolve('dist/extension', 'mount.js'),
  })
  await page.evaluate(() => {
    document.querySelector('#chat-component').showPopover()
    window.preview = tvChatLinks()
    window.preview.sync()
  })

  await page.getByRole('button', { name: 'Shared links' }).click()
  const toggle = page.getByRole('switch', { name: 'Auto-preview CMG links' })
  assert.equal(await toggle.getAttribute('aria-checked'), 'false')
  await toggle.press('Escape')
  const details = page.locator('.tv-chat-details')
  assert.equal(await details.getAttribute('aria-expanded'), 'false')
  assert.deepEqual(requests, [])

  await details.click()
  const record = page.locator('.tv-chat-record strong')
  await record.waitFor()
  assert.equal(await record.innerText(), '7W - 3L')
  assert.equal(await details.getAttribute('aria-expanded'), 'true')
  await details.click()
  assert.equal(await record.isVisible(), false)

  await page.evaluate(() => window.preview.stop())
  assert.equal(await page.locator('.tv-chat-preview, .tv-chat-auto, .tv-chat-library').count(), 0)
  assert.deepEqual(await page.locator('a').evaluateAll(nodes => nodes.map(a => a.href)), links)
  assert.deepEqual(requests, [team])
})
