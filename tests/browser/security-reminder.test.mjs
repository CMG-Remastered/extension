import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

test('the security reminder keeps CMG’s setup link and dismissal separate', async t => {
  const page = await openFixture(
    t,
    '/team/1234/example',
    `<!doctype html>
    <style>body{margin:0}.content{width:100%}.content-text{display:block;width:100%}</style>
    <div class="no-two-fa-ribbon"><div class="content">
      <a href="#security" class="fa-ribbon-link">
        <span class="fa-ribbon-title"><i class="cmgico">!</i>Secure your account!</span>
        <span class="content-text">You have not setup the two-factor authentication yet.
          enable it to avoid unauthorized access to your cmg account.</span>
      </a>
      <button class="close" aria-label="Dismiss">X</button>
    </div></div>
    <main id="team-profile-page" data-team-id="1234"><h1 class="profile-header-name">Example</h1></main>`,
  )
  const banner = page.locator('.no-two-fa-ribbon')
  await page.locator('[data-tv-surface="team"]').waitFor()
  assert.equal(
    await banner.locator('.content-text').innerText(),
    'Two-factor authentication is off.',
  )
  const close = banner.getByRole('button', { name: 'Dismiss' })
  await close.evaluate(el =>
    el.addEventListener('click', () => el.closest('.no-two-fa-ribbon').remove()),
  )
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 800 })
    const link = await banner.locator('.fa-ribbon-link').boundingBox()
    const button = await close.boundingBox()
    assert.ok(link.x + link.width < button.x)
    assert.ok(button.width >= 40 && button.height >= 40 && button.x + button.width <= width - 8)
    assert.ok(await banner.evaluate(el => el.scrollWidth <= el.clientWidth))
  }
  await banner.locator('.fa-ribbon-link').press('Enter')
  assert.equal(new URL(page.url()).hash, '#security')
  await close.click()
  assert.equal(await banner.count(), 0)
})
