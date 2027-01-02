import assert from 'node:assert/strict'
import test from 'node:test'
import { eventPath, eventHtml } from './event-fixture.mjs'
import { openFixture } from './extension.mjs'

test('Bronze shows $0 only while the other payouts account for the full prize pool', async t => {
  const prize = 'tournament-details-tab-single-prize'
  const page = await openFixture(t, eventPath, eventHtml)
  const root = page.locator('[data-tv-surface="event"]')
  const pool = root.locator('.tournament-details-cover-prize > span').first()
  const bronze = root.locator(`.${prize}`).filter({ hasText: '3rd' })
  const zero = bronze.locator('.tv-prize-zero')
  const checkZero = async () => {
    await zero.waitFor()
    assert.equal(await zero.innerText(), '$0')
    assert.equal(await root.locator('.tv-prize-zero').count(), 1)
  }
  await checkZero()
  await pool.evaluate(el => (el.firstChild.data = '$45'))
  await zero.waitFor({ state: 'detached' })
  await pool.evaluate(el => (el.firstChild.data = '$40'))
  await checkZero()

  for (const value of ['Pending', '$5']) {
    await bronze.evaluate(
      (el, { name, value }) => {
        const price = document.createElement('p')
        price.className = name
        price.textContent = value
        el.append(price)
      },
      { name: `${prize}-price`, value },
    )
    await zero.waitFor({ state: 'detached' })
    const price = bronze.locator(`.${prize}-price`)
    assert.equal(await price.innerText(), value)
    await price.evaluate(el => el.remove())
    await checkZero()
  }

  await pool.evaluate(el => (el.textContent = '$32'))
  await zero.waitFor({ state: 'detached' })
  await root
    .locator(`.${prize}-price`)
    .last()
    .evaluate(el => el.remove())
  await zero.waitFor()
  assert.deepEqual(await root.locator('.tv-prize-zero').allTextContents(), ['$0', '$0'])
  await pool.evaluate(el => (el.textContent = 'TBD'))
  await zero.waitFor({ state: 'detached' })
  assert.equal(await root.locator('.tv-prize-zero').count(), 0)
})

test('Claims stay visible and the original legal sections can be read individually or together', async t => {
  const page = await openFixture(
    t,
    eventPath,
    eventHtml.replace(
      'id="tournament-details-prizes-vue"',
      'id="tournament-details-prizes-vue" v-cloak',
    ),
  )
  await page.locator('[data-tv-surface="event"]').waitFor()
  const content = page.locator('.tournament-details-tab-prizes-content')
  const original = await content.textContent()
  const sections = content.locator('details')
  assert.equal(await sections.count(), 0)
  await page.locator('#tournament-details-prizes-vue').evaluate(el => el.removeAttribute('v-cloak'))
  await sections.first().waitFor()
  assert.equal(await sections.count(), 2)
  assert.deepEqual(await content.locator('p.tv-claim-times strong').allTextContents(), [
    'within 12 hours',
    'up to 48 hours',
  ])
  assert.ok(await content.getByText('Players in these states are ineligible.').isVisible())
  assert.equal(await content.locator('ul li:visible').count(), 7)
  const terms = content.locator('a[href="/terms"]')
  assert.ok(!(await terms.isVisible()))
  await sections.first().locator('summary').press('Enter')
  await terms.waitFor()
  await page
    .locator('.tournament-details-cover-prize > span')
    .first()
    .evaluate(el => (el.textContent = '$45'))
  await page.locator('.tv-prize-zero').waitFor({ state: 'detached' })
  assert.ok(await terms.isVisible())
  await content.getByRole('button', { name: 'Expand all' }).click()
  assert.equal(await sections.locator('p:visible').count(), 3)
  assert.equal(await sections.last().locator('strong').innerText(), 'lineup')
  await content.getByRole('button', { name: 'Collapse all' }).press('Space')
  assert.equal(await content.locator('details[open]').count(), 0)
  await page.emulateMedia({ media: 'print' })
  assert.equal(await sections.locator('p:visible').count(), 3)
  await page.emulateMedia({ media: 'screen' })

  const worker =
    page.context().serviceWorkers()[0] ?? (await page.context().waitForEvent('serviceworker'))
  const toggle = () =>
    worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true })
      await chrome.tabs.sendMessage(tab.id, 'toggle')
    })
  await toggle()
  assert.equal(await sections.count(), 0)
  assert.equal(await content.textContent(), original)
  assert.ok(await terms.isVisible())
  await toggle()
  await sections.first().waitFor()
  assert.equal(await sections.count(), 2)
})

test('The featured link stays separate from enrollment, the Info tab and the active draw', async t => {
  const page = await openFixture(t, eventPath, eventHtml)
  await page.locator('.tv-prize-zero').waitFor()
  // Read all edges in one layout pass as the responsive navigation resizes.
  const boxes = (...selectors) =>
    page.evaluate(
      list =>
        list.map(selector => document.querySelector(selector).getBoundingClientRect().toJSON()),
      selectors,
    )
  const poster = '.tournament-details-info > a'
  const footer = '.tournament-details-info-footer'
  const [info, signup, link] = await boxes('#info', footer, poster)
  assert.ok(link.left >= info.right && link.top >= signup.bottom)
  assert.equal(link.width, signup.width)
  assert.equal(await page.locator(poster).getAttribute('href'), '/tournament/another-cup-23')
  await page.setViewportSize({ width: 360, height: 800 })
  const [mobile, featured] = await boxes('#info', poster)
  assert.ok(featured.top >= mobile.bottom, JSON.stringify({ mobile, featured }))
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))

  await page.locator('#info').evaluate(panel => {
    panel.classList.remove('is-active')
    panel.insertAdjacentHTML(
      'afterend',
      '<div id="brackets" class="mdl-tabs__panel is-active"><div class="cmg-tournament-bracket">Round 1</div></div>',
    )
  })
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    const [tabs, draw, controls, art] = await boxes(
      '.tournament-details-page-switcher-list',
      '#brackets',
      footer,
      poster,
    )
    assert.ok(draw.top >= tabs.bottom)
    assert.ok(controls.top >= draw.bottom)
    assert.ok(art.top >= controls.bottom)
  }
})
