import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

const history = '/cmg-arena/call-of-duty-modern-warfare-4/matches'
const matches = [
  ['In progress', 'W'],
  ['In-Progress', 'W'],
  ['IN_PROGRESS', 'W'],
  ['Completed', 'Won'],
  ['Completed', 'Lost'],
]

test('Arena records count only finished matches even when live rows show a win', async t => {
  const rows = matches
    .map(
      ([status, result], i) => `<tr>
    <td>Reactor</td><td>${status}</td><td>${result}</td>
    <td><a href="/cmg-arena/matches/test-${i}">Room</a></td>
  </tr>`,
    )
    .join('')
  const page = await openFixture(
    t,
    history,
    `<!doctype html>
    <div class="mdl-layout mdl-js-layout mdl-layout--fixed-header shrink-sidebar">
      <header id="header-vue" class="mdl-layout__header"><div class="header-wrapper">
        <div class="mdl-layout__header-row"><div class="header-navigation">
          <a href="/tournaments">Tournaments</a><a href="/ladders">XP</a>
          <a href="/challenges">Cash</a><a href="/leaderboards">Rankings</a>
        </div></div>
      </div></header>
      <div class="skill-play-page">
        <nav class="game-nav"><a href="${history}" aria-current="page">Matches</a></nav>
        <main class="skill-play-matches-content skill-play-ad-content">
          <div class="tall-header"><h1>Matches</h1></div>
          <div class="skill-play-matches-table"><table>
            <thead><tr><th>Map</th><th>Status</th><th>Result</th><th></th></tr></thead>
            <tbody>${rows}</tbody>
          </table></div>
        </main>
      </div>
    </div>`,
  )
  await page.locator('.tv-map-records summary').click()
  const record = page.getByRole('navigation', { name: 'Matches on Reactor' })
  assert.equal(await record.locator('span').textContent(), '50% wins')
  assert.deepEqual(await record.locator('a').allTextContents(), ['W', 'L'])
  assert.deepEqual(await record.locator('a').evaluateAll(links => links.map(a => a.pathname)), [
    '/cmg-arena/matches/test-3',
    '/cmg-arena/matches/test-4',
  ])
})
