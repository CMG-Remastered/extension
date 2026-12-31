import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

const members = `
  <div class="no-two-fa-ribbon">Secure your account!</div>
  <div class="cmg-drawer">
    <div class="sidebar-loaded sidebar-user-section-container"></div>
    <div class="sidebar-user-cash"><div class="sidebar-user-cash-item"><div>$1,234,567.89</div></div></div>
    <div class="user-block-username"><span class="username">Sample</span></div>
  </div>
  <div id="header-vue"><div class="header-notifications-container">
    <button class="header-notifications"></button><span class="count-notifications">1234</span>
  </div></div>
  <div id="chat-component">
    <button class="chat-panel-open-button"><span class="unseen-chats-number">32</span></button>
    <div class="chat-panel"></div>
  </div>`
const guests = `<div id="header-vue"><div class="header-actions-not-logged">
  <a href="/login">Login</a><a href="/register">Create account</a>
</div></div>`

for (const [name, markup] of Object.entries({ members, guests })) {
  test(`masthead actions stay distinct and accessible for ${name}`, async t => {
    const page = await openFixture(
      t,
      '/',
      '<!doctype html><a href="/tournaments">Tournaments</a><a href="/challenges">Cash</a><a href="/ladders">XP</a><a href="/leaderboards">Rankings</a><a href="/articles">News</a><a href="/faq">FAQ</a><a href="/cmg-arena">Arena</a>' +
        markup,
    )
    const frame = page.frameLocator('dialog[data-team-view-home] iframe')
    const actions = frame.locator('.top-actions')
    const target = actions.locator(name === 'members' ? '.tv-invite' : '[data-tv-tool="login"]')
    await page.setViewportSize({ width: 1600, height: 800 })
    await target.waitFor()
    await actions.evaluate(async () => {
      await document.fonts.ready
    })
    if (name === 'members') {
      assert.equal(
        await actions.locator('[data-tv-tool="wallet"] strong').innerText(),
        '$1,234,567.89',
      )
      assert.equal(await actions.locator('[data-tv-tool="notifications"] span').innerText(), '99+')
    }
    for (const theme of ['light', 'dark']) {
      await actions.evaluate((el, value) => (document.documentElement.dataset.theme = value), theme)
      await page.setViewportSize({ width: 1600, height: 800 })
      await page.mouse.move(10, 200)
      await target.blur()
      const background = () =>
        target.evaluate(async el => {
          await new Promise(resolve => requestAnimationFrame(resolve))
          await Promise.allSettled(el.getAnimations().map(animation => animation.finished))
          return getComputedStyle(el).backgroundColor
        })
      const before = await background()
      await target.hover()
      assert.notEqual(await background(), before)
      await page.mouse.move(10, 200)
      await target.focus()
      await page.keyboard.press('Tab')
      await page.keyboard.press('Shift+Tab')
      assert.ok(
        await target.evaluate(
          el => el.matches(':focus-visible') && parseFloat(getComputedStyle(el).outlineWidth) >= 2,
        ),
      )
      for (const width of [1600, 1380, 1241, 951, 901, 621, 390, 320]) {
        await page.setViewportSize({ width, height: 800 })
        const issues = await actions.evaluate(async (el, width) => {
          await new Promise(resolve => requestAnimationFrame(resolve))
          const errors = []
          const game = document.querySelector('#current-game')
          if (
            width === 320 &&
            (!game.querySelector('.game-art-tile').offsetWidth || !game.getAttribute('aria-label'))
          )
            errors.push('missing compact game picker')
          const nav = document.querySelector('.global-navigation')
          if (nav.scrollWidth > nav.clientWidth + 1) errors.push('clipped navigation')
          let right = (
            nav.offsetWidth ? nav : document.querySelector('#current-game')
          ).getBoundingClientRect().right
          for (const button of el.children) {
            if (!button.offsetWidth) continue
            const box = button.getBoundingClientRect()
            const badge = button.querySelector('span')?.getBoundingClientRect()
            if (
              box.left < right + 1 ||
              box.right > width ||
              box.width < 32 ||
              box.height < 32 ||
              badge?.top < 0
            )
              errors.push(button.outerHTML.slice(0, 100))
            right = Math.max(box.right, badge?.right || 0)
          }
          return errors
        }, width)
        assert.deepEqual(issues, [], theme + ' ' + width + ' ' + issues.join(','))
      }
    }
  })
}
