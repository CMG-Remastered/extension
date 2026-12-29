import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

const board = '/cash-matches/cross-platform/call-of-duty-modern-warfare-4'
const offers = ['2v2', '3v3', '4v4']
  .map(
    size => `
  <div class="offer">
    <div>$5.00</div><div>${size}</div><div>NA | CMG Gunfight | Best of 3</div>
    <div>All Skills</div><div>Live Support</div><div>Available now</div>
    <div><button>Info</button></div><div><button class="match-accept-link">Accept</button></div>
  </div>`,
  )
  .join('')

test('Choose format preserves Squads on Escape and filters offers by exact size on selection', async t => {
  const page = await openFixture(t, board, `<!doctype html><main>${offers}</main>`)
  const ui = page.frameLocator('dialog[data-team-view-home] iframe')
  const trigger = ui.locator('.team-context-select')
  const picker = ui.getByRole('dialog', { name: 'Choose format' })
  const selected = picker.getByRole('button', { pressed: true })
  const visible = ui.locator('.match-offer:visible')
  await visible.nth(2).waitFor()
  await ui.getByRole('button', { name: 'Squads', exact: true }).click()
  assert.equal(await visible.count(), 2)

  await trigger.click()
  assert.equal(await selected.innerText(), 'All squads')
  await page.keyboard.press('ArrowDown')
  assert.ok(await picker.getByRole('button', { name: /3v3/ }).evaluate(el => el.matches(':focus')))
  await page.keyboard.press('Escape')
  await picker.waitFor({ state: 'hidden' })
  assert.ok(await trigger.evaluate(el => el.matches(':focus')))
  assert.equal(await visible.count(), 2)

  await trigger.click()
  await picker.getByRole('button', { name: /4v4/ }).click()
  await picker.waitFor({ state: 'hidden' })
  assert.equal(await visible.count(), 1)
  assert.match(await visible.locator('.match-offer-format').textContent(), /^4v4/)
  await trigger.click()
  assert.match(await selected.innerText(), /4v4/)
  await page.keyboard.press('Home')
  await page.keyboard.press('Enter')
  assert.equal(await visible.count(), 3)
})
