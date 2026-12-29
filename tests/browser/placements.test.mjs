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
