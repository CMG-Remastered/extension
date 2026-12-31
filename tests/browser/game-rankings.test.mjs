import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

const listing = '/tournament/cross-platform/call-of-duty-modern-warfare-4'
const path = listing + '/leaderboards'
const query = '?region=global%2Cna_eu%2Cna'
function row(i) {
  const name = i === 2 ? 'VeryLongUnbrokenCompetitionTeamName' : 'Team ' + i
  return `<div class="row align-center leaderboards-row">
    <div class="col-xs-2"><div class="row"><div class="standing-block">
      <span class="rank">${i}</span>
    </div></div></div>
    <div class="col-xs-10"><div class="row">
      <div class="scores-block"><a href="/team/${i}/test"><span class="name">${name}</span></a><br>
        XP <span class="value">${4000 - i}</span></div>
      <div class="scores-block"><div class="scores-block-spacer"></div>
        W/L <span class="value">212 / 64</span></div>
      <div class="scores-block hidden-xs"><a href="/team/${i}/test"><button class="leaderboards-button">View</button></a></div>
    </div></div>
  </div>`
}
function board(type) {
  return `<div class="tournament-leaderboards-item"><div class="leaderboards-box">
    <div class="leaderboards-box-header"><div class="game-name">Modern Warfare 4</div>
      <div class="leaderboards-type">${type} Leaderboards</div></div>
    <div class="tournaments-leaderboards-wrapper"><div class="leaderboards-spinner-container"></div>
      ${Array.from({ length: 15 }, (_, i) => row(i + 1)).join('')}</div>
  </div></div>`
}
const fixture = `<!doctype html><style>@media(max-width:767px){.hidden-xs{display:none!important}}</style>
  <div id="tournament-leaderboards-vue" class="container"><div class="row">
    <div><a class="leaderboards-back-button" href="${listing}">Back to Tournaments</a></div>
    <div><div class="tournament-leaderboards-items-container">
      ${['Solo', 'Duo', 'Squad'].map(board).join('')}</div></div>
  </div></div>`

test('game rankings retain native team links, scrollable formats and the referring region selection', async t => {
  const page = await openFixture(t, path, fixture)
  const origin = new URL(page.url()).origin
  const back = page.locator('[data-tv-surface="gameRankings"] .leaderboards-back-button')
  await back.waitFor()
  assert.equal(await back.getAttribute('href'), listing)
  await page.goto(origin + path, { referer: origin + listing + query + '&ignored=1' })
  await back.waitFor()
  assert.equal(await back.getAttribute('href'), listing + query)
  const solo = page.getByRole('region', { name: 'Solo Leaderboards' })
  assert.equal(await solo.locator('a').first().getAttribute('href'), '/team/1/test')
  const regions = page.locator('[data-tv-surface="gameRankings"] [role=region]')
  assert.equal(await regions.count(), 3)
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 850 })
    const boxes = await regions.evaluateAll(nodes =>
      nodes.map(el => ({
        top: el.offsetTop,
        fits: el.scrollWidth <= el.clientWidth && el.scrollHeight > el.clientHeight,
      })),
    )
    assert.ok(boxes.every(b => b.fits))
    assert.equal(boxes[0].top === boxes[1].top, width === 1440)
  }
  await page.goto(origin + path, { referer: origin + listing + '?region=na%2Cunknown' })
  await back.waitFor()
  assert.equal(await back.getAttribute('href'), listing)
})
