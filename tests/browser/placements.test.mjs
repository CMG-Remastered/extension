import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

test('a late ad stays interactive beside the redesigned home page', async t => {
  const page = await openFixture(
    t,
    '/',
    '<!doctype html><a href="/challenges">Challenges</a><a href="/tournaments">Events</a>',
  )
  const dashboard = page.frameLocator('dialog[data-team-view-home] iframe')
  const hero = dashboard.locator('.competition-desk-index')
  await hero.waitFor()

  // Exercise both the empty slot and its later fill without contacting an ad provider.
  await page.evaluate(() => {
    const slot = document.createElement('div')
    slot.id = 'top-leaderboard'
    document.body.append(slot)
  })
  const slot = page.locator('#top-leaderboard[data-tv-home-slot]')
  await slot.waitFor({ state: 'attached' })
  await slot.evaluate(el => {
    const close = document.createElement('button')
    close.textContent = 'Close sample ad'
    close.style.cssText = 'display:block;width:300px;height:90px;margin:auto'
    close.onclick = () => close.remove()
    el.append(close)
  })
  const space = dashboard.locator('.tv-placement-space:visible')
  await space.scrollIntoViewIfNeeded()
  const close = slot.getByRole('button', { name: 'Close sample ad' })
  await close.click()
  assert.equal(await close.count(), 0)
  await space.waitFor({ state: 'hidden' })
  assert.ok(await hero.isVisible())
})

const game = '/tournament/cross-platform/call-of-duty-modern-warfare-4'
const placement =
  '<div id="top-leaderboard"><button style="height:90px" onclick="this.remove()">Sample placement</button></div>'

test('the tournament directory reserves space for initial and late placements without losing a search', async t => {
  const page = await openFixture(
    t,
    '/tournaments',
    `<!doctype html>${placement}
    <div class="game-card-cover"><span class="game-name">Modern Warfare 4</span>
    <a href="${game}">Cross-Platform</a></div>`,
  )
  const ui = page.frameLocator('dialog[data-team-view-home] iframe')
  const input = ui.getByRole('searchbox')
  await input.fill('Warfare')
  await ui.locator('.tv-game').waitFor()
  const space = ui.locator('.tv-placement-space:visible')
  await space.scrollIntoViewIfNeeded()
  await page.getByText('Sample placement').click()
  await space.waitFor({ state: 'hidden' })
  await page.locator('#top-leaderboard').evaluate(el => el.remove())
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(html => document.body.insertAdjacentHTML('beforeend', html), placement)
  await space.scrollIntoViewIfNeeded()
  await page.getByText('Sample placement').click()
  assert.equal(await input.inputValue(), 'Warfare')
  assert.equal(await ui.locator('.tv-game').count(), 1)
})

test('reviewing a match leaves the original placement and the board interactive', async t => {
  const page = await openFixture(
    t,
    game.replace('/tournament/', '/cash-matches/'),
    `<!doctype html>${placement}
    <main><div class="offer">
      <div>$5.00</div><div>2v2</div><div>NA | CMG Gunfight | Best of 3</div>
      <div>All Skills</div><div>Live Support</div><div>Available now</div>
      <div><button>Info</button></div><div><button class="match-accept-link">Accept</button></div>
    </div></main>`,
  )
  const ui = page.frameLocator('dialog[data-team-view-home] iframe')
  const open = ui.locator('.match-offer-actions button')
  await open.click()
  const review = page.locator('[data-tv-review]:popover-open')
  await review.waitFor()
  await page.keyboard.press('Escape')
  await review.waitFor({ state: 'hidden' })
  await ui.locator('.tv-placement-space:visible').scrollIntoViewIfNeeded()
  await page.getByText('Sample placement').click()
  await open.click()
  await review.waitFor()
})

test('the inline view shields covered links and leaves the docked player reachable', async t => {
  const page = await openFixture(
    t,
    '/tournaments',
    `<!doctype html>
    <main><a id="covered" href="/challenges">Covered listing link</a>
      <div class="game-card-cover"><a href="${game}">Cross-Platform</a></div>
    </main>
    <div style="position:fixed;bottom:6px;left:12px;width:280px;height:120px">
      <button class="pw-tag" onclick="this.parentElement.remove()">Close player</button>
    </div>`,
  )
  const dashboard = page.locator('dialog[data-tv-inline][open]')
  const frame = dashboard.locator('iframe')
  await frame.waitFor()
  assert.ok(
    await page.locator('#covered').evaluate(link => {
      link.focus()
      return !link.matches(':focus')
    }),
  )
  assert.ok(
    await dashboard.evaluate(
      shell => document.elementFromPoint(innerWidth - 20, innerHeight - 20) === shell,
    ),
  )
  const close = page.getByRole('button', { name: 'Close player' })
  await close.focus()
  assert.ok(await close.evaluate(e => e.matches(':focus')))
  await close.click()
  await page.waitForFunction(
    () => document.querySelector('dialog[data-tv-inline] iframe').clientHeight === innerHeight,
  )
})
