import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

const directory = '/tournament/cross-platform/call-of-duty-modern-warfare-4'
function card(id, details = '') {
  return `<article class="tournament-box">
    <div class="tournament-name">Cup ${id} 2v2 Hardpoint</div>
    ${details}<a href="${directory}/cup-${id}">View</a>
  </article>`
}

test('entry fees stay separate from prizes and duplicate cards retain details in either order', async t => {
  const details = 'Entry<br>$5<br>Prize<br>$40<br>Dec 21, 9:00 PM EST<br>'
  const page = await openFixture(
    t,
    directory,
    `<!doctype html><main>
    ${card(101, 'Entry<br>$5<br>')}
    ${card(102)}${card(102, details)}
    ${card(103, details)}${card(103)}
  </main>`,
  )
  const ui = page.frameLocator('dialog[data-team-view-home] iframe')
  const rows = ui.locator('.tournament-row')
  await rows.nth(2).waitFor()
  assert.equal(await rows.count(), 3)
  const cup = id => rows.filter({ hasText: `Cup ${id}` })
  assert.match(await cup(101).locator('.tournament-entry').innerText(), /\$5/)
  assert.equal(await cup(101).locator('.tournament-prize').count(), 0)
  for (const id of [102, 103]) {
    assert.match(await cup(id).locator('.tournament-entry').innerText(), /\$5/)
    assert.equal(await cup(id).locator('.tournament-prize strong').innerText(), '$40')
    assert.equal(
      await cup(id).locator('.tournament-start strong').innerText(),
      'Dec 21, 9:00 PM EST',
    )
  }
})
