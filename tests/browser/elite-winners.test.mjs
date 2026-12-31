import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

test('Past Elite Winners keeps the matching results and links at each width', async t => {
  const path = '/tournament/cross-platform/call-of-duty-modern-warfare-4/elite-cup-42'
  const title = 'Elite 2v2 Search and Destroy Best of Three'
  const name = 'Winner'.repeat(6)
  const details = label => `<a class="view-link" href="${path}"><button>${label}</button></a>`
  const profile = `<a href="/profile/42/example">${name}</a>`
  const page = await openFixture(
    t,
    '/past-elite-winners',
    `<!doctype html>
    <div class="page-content"><div id="past-elite-winners-page" class="container">
      <h1><span class="dash-over">Past Elite Winners</span></h1>
      <table class="mdl-data-table mdl-js-data-table mdl-table-custom">
        <thead><tr class="hidden-xs hidden-sm">
          <th>PRIZE</th><th>GAME</th><th>COMPETITION</th>
          <th>PLAYER 1</th><th>PLAYER 2</th><th>PLAYER 3</th><th></th>
        </tr></thead>
        <tbody>
          <tr class="hidden-xs hidden-sm"><td class="cmg-price-style">$800.00</td><td>MW4</td>
            <td class="competition-name-cell"><a href="${path}"><span>NA + EU |</span> ${title}</a></td>
            <td class="past-elite-winner-member"><div>${profile}</div></td>
            <td class="past-elite-winner-member">Bravo</td><td></td><td>${details('View Details')}</td>
          </tr>
          <tr class="hidden-md hidden-lg"><td class="past-elite-winners-mobile-row" colspan="100">
            <div class="past-elite-winners-mobile-row-header">
              <div><a href="${path}"><span>$800.00</span> <span>NA + EU |</span> ${title}</a></div>
              <div>${details('View')}</div>
            </div>
            <div class="past-elite-winner-mobile-row">${profile}</div>
            <div class="past-elite-winner-mobile-row">Bravo</div>
          </td></tr>
        </tbody>
      </table>
    </div></div>`,
  )
  const root = page.locator('[data-tv-surface="eliteWinners"]')
  await root.waitFor()
  assert.equal(
    await root.getByRole('link', { name: 'Elite tournaments' }).getAttribute('href'),
    '/elite',
  )
  const table = root.getByRole('table', { name: 'Past Elite Winners' })
  for (const width of [1440, 992, 991, 390]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['dark', 'light']) {
      await page.evaluate(value => {
        document.documentElement.dataset.tvTheme = value
      }, theme)
      const row = table.locator('tbody tr:visible')
      assert.equal(await row.count(), 1)
      assert.equal(await row.locator('td').count(), width < 992 ? 1 : 7)
      assert.equal(await row.locator('.view-link').getAttribute('href'), path)
      assert.equal(
        await row.getByRole('link', { name }).getAttribute('href'),
        '/profile/42/example',
      )
      assert.match(await row.innerText(), /\$800\.00/)
      assert.ok(await root.evaluate(el => el.scrollWidth <= el.clientWidth))
    }
  }
})
