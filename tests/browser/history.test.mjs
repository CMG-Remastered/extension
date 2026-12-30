import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'
import { chromium } from 'playwright'
import { openFixture } from './extension.mjs'

const history = '/cmg-arena/call-of-duty-modern-warfare-4/matches'

test('background My Matches tabs defer supplemental reads until visible', async t => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  const member = '11111111-2222-3333-4444-555555555555'
  await page.route('**/*', route =>
    route.fulfill({
      contentType: 'text/html',
      body: `<main data-member-uuid="${member}"></main>`,
    }),
  )
  await page.goto('https://www.checkmategaming.com/my-matches')
  for (const name of ['match-history', 'team-history', 'activity']) {
    await page.addScriptTag({ path: resolve('dist/extension', name + '.js') })
  }
  // Headless Chromium treats every tab as visible. Drive visibility explicitly
  // and record fetch calls synchronously before the loaders await a response.
  const calls = await page.evaluate(() => {
    const requests = []
    window.fetch = async path => {
      requests.push(path)
      throw new Error('Offline')
    }
    Object.defineProperty(document, 'hidden', { value: true, writable: true })
    const destroy = tvActivity(document.querySelector('main'))
    const hidden = requests.slice()
    document.hidden = false
    document.dispatchEvent(new Event('visibilitychange'))
    const visible = requests.slice()
    destroy()
    document.dispatchEvent(new Event('visibilitychange'))
    return { hidden, visible, afterDestroy: requests }
  })
  assert.deepEqual(calls.hidden, [])
  assert.deepEqual(
    calls.visible.sort(),
    [history, `/api/core/teamsForMember/${member}/null/null/null`].sort(),
  )
  assert.deepEqual(calls.afterDestroy.sort(), calls.visible)
})

test('My Matches omits the referring page from Arena and team requests', async t => {
  const page = await openFixture(
    t,
    '/my-matches?private=fixture',
    `<!doctype html>
    <div class="mdl-layout mdl-js-layout mdl-layout--fixed-header shrink-sidebar">
      <header id="header-vue" class="mdl-layout__header"><div class="header-wrapper">
        <div class="mdl-layout__header-row"><div class="header-navigation">
          <a href="/tournaments">Tournaments</a><a href="/ladders">XP</a>
          <a href="/challenges">Cash</a><a href="/leaderboards">Rankings</a>
        </div></div>
      </div></header>
      <main id="my-matches-vue">
        <div class="my-matches-tabs"><a class="my-matches-tab" href="#all">All</a></div>
      </main>
    </div>`,
  )
  const member = '11111111-2222-3333-4444-555555555555'
  const paths = [history, `/api/core/teamsForMember/${member}/null/null/null`]
  const requests = paths.map(path => page.waitForRequest(new URL(path, page.url()).href))
  await page.locator('#my-matches-vue').evaluate((root, id) => {
    root.dataset.memberUuid = id
  }, member)
  for (const request of await Promise.all(requests)) {
    assert.equal((await request.allHeaders()).referer, undefined, request.url())
  }
})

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
