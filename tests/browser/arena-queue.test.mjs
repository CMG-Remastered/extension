import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

test('Arena keeps the one-match switch by Join Queue and aligns both alert switches', async t => {
  const page = await openFixture(
    t,
    '/cmg-arena/call-of-duty-modern-warfare-4',
    `<!doctype html>
    <style>
      * { box-sizing: border-box }
    </style>
    <div id="skill-play-game-vue" class="skill-play-page">
      <main class="page-shell">
        <section class="main-column">
          <section class="panel roster-panel"><h2>Your team</h2></section>
          <section class="panel queue-panel paused">
            <div class="queue-panel__body">
              <div class="queue-panel__title">Ready to find a match</div>
              <button id="skill-play-join-queue" class="button--green">Join Queue</button>
            </div>
          </section>
        </section>
      </main>
    </div>`,
  )
  const column = page.locator('.main-column')
  const auto = page.getByRole('switch', { name: 'Auto-accept' })
  const mute = page.getByRole('switch', { name: 'Mute ready sound' })
  const tab = page.getByRole('switch', { name: 'Tab title alert' })
  await auto.waitFor()
  for (const width of [320, 350, 375, 480, 640, 650, 960]) {
    const measured = await column.evaluate((el, w) => {
      el.style.setProperty('width', w + 'px', 'important')
      el.style.setProperty('max-width', 'none', 'important')
      return el.clientWidth
    }, width)
    assert.equal(measured, width)
    const [toggle, join, sound, title] = await column
      .locator('[role="switch"], #skill-play-join-queue')
      .evaluateAll(items =>
        items.map(el => {
          const box = el.getBoundingClientRect()
          const knob = el.querySelector('i')?.getBoundingClientRect()
          return { ...box.toJSON(), inset: knob && box.right - knob.right }
        }),
      )
    assert.ok(toggle.height >= 44 && sound.height >= 44 && title.height >= 44)
    assert.ok(width <= 640 ? toggle.bottom <= join.top : toggle.right <= join.left)
    assert.ok(sound.top >= join.bottom)
    assert.ok(width <= 390 ? sound.bottom <= title.top : sound.right <= title.left)
    assert.ok(sound.inset <= 14 && title.inset <= 14)
    assert.ok(Math.abs(sound.inset - title.inset) < 1)
  }
  const hint = page.getByRole('tooltip')
  await tab.hover()
  await hint.waitFor()
  assert.match(await hint.textContent(), /“Match ready”.*tab’s title/)
  assert.equal(await tab.getAttribute('aria-describedby'), await hint.getAttribute('id'))
  await page.keyboard.press('Escape')
  await hint.waitFor({ state: 'hidden' })
  assert.equal(await tab.getAttribute('aria-checked'), 'false')
  await auto.focus()
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'skill-play-join-queue')
  for (const alert of [mute, tab]) {
    await page.keyboard.press('Tab')
    assert.ok(await alert.evaluate(el => document.activeElement === el))
    await hint.waitFor()
    assert.equal(await alert.getAttribute('aria-describedby'), await hint.getAttribute('id'))
    await page.keyboard.press('Space')
    assert.equal(await alert.getAttribute('aria-checked'), 'true')
  }
  assert.equal(await auto.getAttribute('aria-checked'), 'false')
})
