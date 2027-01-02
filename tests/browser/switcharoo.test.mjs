import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

test('Switcharoo keeps native filters and late event links in both themes', async t => {
  const page = await openFixture(
    t,
    '/switcharoo/?region=na',
    `<!doctype html><div class="page-content">
    <div id="switcharoo-tournaments-page-container" class="container-fluid free-tournaments-page" v-cloak>
      <h1 class="header-color"><span class="dash-over">SWITCHAROO</span> TOURNAMENTS</h1>
      <span class="header-hint">Sign Up. Get Paired. Win Together.</span>
      <div class="row content-row"><div class="col-xs-12 col-lg-9 col-lg-pull-3">
        <div class="row"><div class="col-xs-12 mdl-custom-select-dropdown">
          <select class="mdl-select-custom"><option>All Regions</option><option value="na">NA</option></select>
          <select class="mdl-select-custom"><option>All Team Sizes</option></select>
          <select class="mdl-select-custom" aria-label="Choose a game"><option>All Games</option></select>
        </div></div>
        <div class="row" id="events"></div>
      </div></div>
    </div></div>`,
  )
  await page.evaluate(() => {
    document.querySelector('select').onchange = event => {
      document.querySelector('#events').textContent = 'Loading events for ' + event.target.value
    }
    document.querySelector('[v-cloak]').removeAttribute('v-cloak')
  })
  const root = page.locator('[data-tv-surface="switcharoo"]')
  const empty = root.getByText('No Switcharoo events to show.')
  await empty.waitFor()
  assert.equal(
    await root.getByRole('link', { name: 'All tournaments' }).getAttribute('href'),
    '/tournaments',
  )
  assert.equal(await root.getByRole('combobox', { name: 'Choose a game' }).count(), 1)
  await root.getByRole('combobox', { name: 'Region', exact: true }).selectOption('na')
  assert.equal(await root.locator('#events').innerText(), 'Loading events for na')
  assert.equal(await empty.isVisible(), false)
  const path = '/tournament/cross-platform/call-of-duty-modern-warfare-4/solo-cup-123'
  await root.locator('#events').evaluate((row, href) => {
    row.innerHTML = '<div class="tournament-block-wrapper"><a class="tournament-name"></a></div>'
    const link = row.querySelector('a')
    link.href = href
    link.textContent = 'Switcharoo 2v2 • ' + 'A'.repeat(50)
  }, path)
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['dark', 'light']) {
      await page.evaluate(value => {
        document.documentElement.dataset.tvTheme = value
      }, theme)
      const boxes = await root
        .locator('select')
        .evaluateAll(elements => elements.map(el => el.getBoundingClientRect().toJSON()))
      assert.ok(boxes.every(box => box.height >= 44 && box.left >= 0 && box.right <= width))
      for (const [i, box] of boxes.entries()) {
        if (i)
          assert.ok(width === 390 ? box.top >= boxes[i - 1].bottom : box.left >= boxes[i - 1].right)
      }
      assert.equal(await root.locator('#events a').getAttribute('href'), path)
      assert.ok(await root.evaluate(el => el.scrollWidth <= el.clientWidth))
    }
  }
})
