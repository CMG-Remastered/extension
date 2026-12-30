import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

test('Arena keeps invite slots aligned, including the empty second row', async t => {
  const open = '<div class="player"><div class="player__avatar"></div><span>Open slot</span></div>'
  const page = await openFixture(
    t,
    '/cmg-arena/call-of-duty-modern-warfare-4',
    `<!doctype html>
    <style>
      * { box-sizing: border-box }
      .roster-panel { width: var(--width) !important; max-width: none !important }
    </style>
    <div id="skill-play-game-vue" class="skill-play-page">
      <main class="page-shell">
        <section class="main-column">
          <section class="panel roster-panel">
            <div class="roster-side roster-side--team">
              <div class="roster-heading"><h2>Your team</h2></div>
              <div class="players">
                <div class="player"><div class="player__avatar"></div><a href="#player">Example</a>
                  <span class="player__leader" aria-label="Party leader">★</span>
                </div>
                ${open.repeat(3)}
              </div>
            </div>
          </section>
          <form class="panel invite-panel"><input id="skill-play-username"></form>
          <section class="panel queue-panel"></section>
        </section>
      </main>
    </div>`,
  )
  const panel = page.locator('.roster-panel')
  const invite = panel.locator('.tv-slot-invite')
  await invite.last().waitFor()
  for (const width of [720, 660, 600, 599, 320]) {
    await panel.evaluate((el, w) => el.style.setProperty('--width', w + 'px'), width)
    const seats = await panel.locator('.players > .player').evaluateAll(players =>
      players.map(player => {
        const rect = player.getBoundingClientRect()
        const icon =
          player.querySelector('.tv-slot-invite svg') || player.querySelector('.player__avatar')
        const label = player.querySelector('.tv-slot-invite > span, a').getBoundingClientRect()
        return {
          ...rect.toJSON(),
          iconTop: icon.getBoundingClientRect().top - rect.top,
          labelTop: label.top - rect.top,
          bottomSpace: rect.bottom - label.bottom,
        }
      }),
    )
    assert.equal(seats.length, 4)
    assert.ok(seats[1].left - seats[0].right >= 7)
    if (width < 600) {
      assert.equal(seats[2].left, seats[0].left)
      assert.ok(seats[2].top - seats[0].bottom >= 7)
    } else assert.equal(seats[3].top, seats[0].top)
    for (const seat of seats) {
      assert.ok(Math.abs(seat.height - seats[0].height) < 1)
      assert.ok(Math.abs(seat.iconTop - seats[0].iconTop) < 2)
      assert.ok(Math.abs(seat.labelTop - seats[0].labelTop) < 2)
      assert.ok(seat.bottomSpace >= 10)
    }
  }
  const leader = panel.locator('.player:has(.player__leader)')
  for (const width of [320, 660, 930, 931, 1040]) {
    await panel.evaluate((el, w) => el.style.setProperty('--width', w + 'px'), width)
    const role = await leader.evaluate(el => {
      const style = getComputedStyle(el, '::after')
      return [style.justifySelf, style.paddingLeft]
    })
    assert.deepEqual(role, width > 930 ? ['start', '21px'] : ['center', '0px'], width + 'px')
  }
  await invite.last().click()
  assert.ok(
    await page.locator('#skill-play-username').evaluate(el => el === document.activeElement),
  )
})
