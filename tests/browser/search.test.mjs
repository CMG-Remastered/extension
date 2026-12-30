import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

const navigation = `<div class="mdl-layout mdl-js-layout mdl-layout--fixed-header shrink-sidebar">
  <header id="header-vue" class="mdl-layout__header"><div class="header-wrapper">
    <div class="mdl-layout__header-row"><div class="header-navigation">
      <a href="/tournaments">Tournaments</a><a href="/ladders">XP</a>
      <a href="/challenges">Cash</a><a href="/leaderboards">Rankings</a>
    </div></div>
  </div></header>`

async function interceptLookups(page) {
  const requests = []
  await page.context().route('**/api/core/search/members?*', async route => {
    const request = route.request()
    requests.push(new URL(request.url()).searchParams.get('search_field'))
    return route.fulfill({
      json: [{ name: 'GreenComet', profileUrl: '/profile/234/greencomet' }],
    })
  })
  return requests
}

test('Quick Search keeps navigation and incomplete player names local', async t => {
  const page = await openFixture(t, '/', '<!doctype html>' + navigation + '</div>')
  const requests = await interceptLookups(page)
  const ui = page.frameLocator('dialog[data-team-view-home] iframe')
  await ui.locator('body').waitFor()
  await page.keyboard.press('Control+k')
  const dialog = ui.getByRole('dialog', { name: 'Search CMG' })
  const field = dialog.getByRole('searchbox')
  const submit = dialog.getByRole('button', { name: 'Search CMG players' })
  const result = dialog.locator('[data-tv-player="234"]')
  await field.fill('settings')
  await dialog.getByText('Display settings').waitFor()
  // Wait past the previous 230 ms automatic lookup, both locally and with @.
  await page.waitForTimeout(400)
  await field.fill('GreenC')
  await field.press('Enter')
  await dialog.getByText(/No local matches/).waitFor()
  await dialog.locator('.tv-players-only').click()
  assert.equal(await field.inputValue(), '@GreenC')
  await submit.waitFor()
  await page.waitForTimeout(400)
  assert.deepEqual(requests, [])
  await field.fill('@GreenComet')
  await field.press('Enter')
  await result.waitFor()
  assert.deepEqual(requests, ['GreenComet'])
  await field.fill('@a')
  assert.equal(await submit.count(), 0)
  await field.fill('@' + 'a'.repeat(65))
  assert.equal(await submit.count(), 0)
  await field.fill('@Comet')
  await submit.click()
  await result.waitFor()
  assert.deepEqual(requests, ['GreenComet', 'Comet'])
  await field.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
})

test('Rankings filters locally until Search all CMG players is clicked', async t => {
  const page = await openFixture(
    t,
    '/leaderboards',
    `<!doctype html>${navigation}
    <main id="leaderboards-vue">
      <div class="leaderboards-filter"><select></select><select></select><select></select></div>
      <span class="leaderboards-tab is-active">All Time</span>
      <table class="mdl-table-leaderboards"><tbody><tr>
        <td>1</td><td><a href="/profile/24/luna">Luna</a></td><td>3600</td>
      </tr></tbody></table>
    </main></div>`,
  )
  const requests = await interceptLookups(page)
  const ui = page.frameLocator('dialog[data-tv-mast] iframe')
  await ui.locator('body').waitFor()
  await page.getByPlaceholder('Filter standings').fill('GreenComet')
  const find = page.getByRole('button', { name: 'Search all CMG players' })
  await find.waitFor()
  assert.deepEqual(requests, [])
  await find.click()
  await ui.locator('[data-tv-player="234"]').waitFor()
  assert.deepEqual(requests, ['GreenComet'])
})
