import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

const profile = '/profile/23/comet'
const pageHTML = `<!doctype html>
  <a href="/tournaments">Events</a><a href="/challenges">Cash</a>
  <style>.wager-mode-switcher input {display:none}</style>
  <div class="cmg-drawer" aria-hidden="true">
    <div class="sidebar-loaded sidebar-user-section-container">
      <div class="sidebar-header user-block">
        <div class="user-block-username"><span class="username"><a href="${profile}">Comet</a></span></div>
        <div class="wager-mode"><i id="challenger-mode-info"></i>
          <div class="wager-mode-switcher"><span>Cash Matches</span>
            <label class="mdl-switch is-upgraded"><input type="checkbox" class="mdl-switch__input"></label>
          </div>
        </div>
      </div>
      <nav class="cmg-navigation">
        <a class="mdl-navigation__link sidebar-profile-link" href="${profile}"><span>Profile</span></a>
        <a class="mdl-navigation__link" href="/my-matches">Matches</a>
        <a class="mdl-navigation__link" href="/team-manage">Teams</a>
        <a class="mdl-navigation__link" href="/bank">Bank</a>
        <a class="mdl-navigation__link" href="/logout"><i mi-name="subdirectory_arrow_left"></i>Sign out</a>
      </nav>
      <div class="language-switcher-mobile language-switcher-user-menu"><div class="mdl-button">English</div></div>
    </div>
  </div>`

async function fixture(t, content = '') {
  const page = await openFixture(t, '/', pageHTML + content)
  const frame = page.frameLocator('dialog[data-team-view-home] iframe')
  const drawer = page.locator('.cmg-drawer:popover-open')
  const card = drawer.locator('.tv-member-card')
  await page.context().route('**/resource/calling-cards/owned.png', route =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1255" height="72"><rect width="1255" height="72" fill="navy"/></svg>',
    }),
  )
  async function open() {
    await frame.locator('[data-tv-tool="account"]').click()
    await drawer.waitFor()
  }
  return { page, drawer, open, card }
}

test('account menu keeps the profile, native switch and close control separate', async t => {
  const { page, drawer, open, card } = await fixture(
    t,
    `
    <table><tbody>
      <tr class="roster-row" style="background-image:url(/resource/calling-cards/opponent.png)">
        <td class="username-row"><a href="/profile/230/comet">Comet</a></td>
      </tr>
      <tr class="roster-row" style="background-image:linear-gradient(black,black),url(/resource/calling-cards/owned.png)">
        <td class="username-row"><a href="/profile/23/old-name">Old name</a></td>
      </tr>
    </tbody></table>`,
  )
  await open()
  await card.waitFor()
  assert.equal(
    await card.evaluate(el => new URL(el.src).pathname),
    '/resource/calling-cards/owned.png',
  )
  const name = drawer.locator('.username a')
  const toggle = drawer.getByRole('checkbox', { name: 'Cash Matches' })
  const close = drawer.getByRole('button', { name: 'Close panel' })
  assert.equal(await drawer.locator('.sidebar-profile-link').isVisible(), false)
  assert.equal(await name.getAttribute('href'), profile)
  await name.focus()
  await page.keyboard.press('Tab')
  assert.ok(await toggle.evaluate(el => el === document.activeElement))
  await page.keyboard.press('Space')
  assert.ok(await toggle.isChecked())
  await toggle.click()
  assert.ok(!(await toggle.isChecked()))
  await name.evaluate(el => (el.textContent = 'CometWithAnUnusuallyLongUnbrokenPlayerName'))
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 680 })
    const user = await name.boundingBox()
    const mode = await toggle.boundingBox()
    const x = await close.boundingBox()
    assert.ok(x.y + x.height <= user.y)
    assert.ok(user.x + user.width <= mode.x || user.y + user.height <= mode.y)
    assert.ok(await drawer.evaluate(el => el.scrollWidth <= el.clientWidth))
  }
  await close.click()
  await drawer.waitFor({ state: 'detached' })
  assert.equal(
    await page.locator('.tv-member-card,[data-tv-duplicate-profile],[data-tv-profile]').count(),
    0,
  )
  assert.equal(await page.locator('.wager-mode input').getAttribute('aria-label'), null)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.locator('table').evaluate(el => el.remove())
  await open()
  await card.waitFor()
  await name.evaluate(el => (el.href = '/profile/24/other'))
  await card.waitFor({ state: 'detached' })
  assert.equal(await drawer.locator('.sidebar-profile-link').isVisible(), true)
})

test('calling card selection and removal update the same tab without using external artwork', async t => {
  const { page, drawer, open, card } = await fixture(
    t,
    `
    <div id="calling-cards-vue"><div class="calling-card-block-unlocked">
      <label class="calling-card-selected-checkbox"><input type="checkbox" checked></label>
      <div class="calling-card-cover" style="background-image:url(/resource/calling-cards/owned.png)"></div>
    </div></div>`,
  )
  await open()
  await card.waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.calling-card-selected-checkbox input').evaluate(el => (el.checked = false))
  await open()
  assert.equal(await card.count(), 0)
  assert.ok(await drawer.locator('.username a').getAttribute('data-tv-profile'))
  await page.keyboard.press('Escape')
  await page.locator('#calling-cards-vue').evaluate(el => el.remove())
  await open()
  assert.equal(await card.count(), 0)
  await page.keyboard.press('Escape')
  for (const asset of ['https://example.org/resource/calling-cards/other.png', '/account-manage']) {
    await page.evaluate(url => sessionStorage.setItem('team-view:member-card', '23:' + url), asset)
    await open()
    assert.equal(await page.evaluate(() => sessionStorage.getItem('team-view:member-card')), null)
    await page.keyboard.press('Escape')
  }
})

test('the roster can supply a card before the menu opens, and a missing image keeps the fallback', async t => {
  const { page, drawer, open, card } = await fixture(
    t,
    `
    <div class="roster-item">
      <div class="roster-member-header"><a href="${profile}">Comet</a></div>
      <div class="roster-member-stats hidden-xs" style="background-image:url('/resource/calling-cards/missing.png')"></div>
    </div>`,
  )
  await page
    .frameLocator('dialog[data-team-view-home] iframe')
    .locator('[data-tv-tool="account"]')
    .waitFor()
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide'))
    document.querySelector('.roster-item').remove()
  })
  const failure = page.waitForEvent('requestfailed', request =>
    request.url().endsWith('/missing.png'),
  )
  await open()
  await failure
  assert.equal(await card.count(), 0)
  const name = drawer.locator('.user-block-username')
  assert.ok(
    await name.evaluate(el => getComputedStyle(el, '::after').maskImage.includes('data:image/svg')),
  )
  assert.equal(await drawer.locator('.tv-member-avatar').count(), 0)
})
