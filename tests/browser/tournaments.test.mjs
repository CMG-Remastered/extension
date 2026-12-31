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

const filtered = directory + '?region=global%2Cna_eu%2Cna'
function seriesCard(id, entry, gameName, regions) {
  return `<article class="tournament-block-wrapper">
    <span class="prize-pool">$50<br><span>PRIZE</span></span>
    <span class="regions">${regions.map(r => '<span>' + r + '</span>').join(' ')}</span>
    <img class="game-logo" alt="${gameName}"><div class="cost">${entry} ENTRY</div>
    <div class="left-block"><div class="tournament-countdown"><span>Starting in</span> <span>41 minutes</span></div>
    <span class="tournament-name">$50 ${entry} ENTRY 2v2 Hardpoint</span></div>
    <a href="${directory}/cup-${id}">View</a></article>`
}

test('free listings distinguish Elite entry, individual regions and games and preserve countdowns', async t => {
  const page = await openFixture(
    t,
    '/free-tournaments',
    `<!doctype html><main id="free-tournaments-page-container">
    ${seriesCard(1, 'FREE', 'MW4', ['US', 'CA', 'EU'])}
    ${seriesCard(2, 'ELITE', 'Warzone', ['US'])}
  </main>`,
  )
  const ui = page.frameLocator('dialog[data-team-view-home] iframe')
  const rows = ui.locator('.tournament-row')
  await rows.nth(1).waitFor()
  assert.equal(
    await rows.first().locator('.tournament-start strong').innerText(),
    'Starting in 41 minutes',
  )
  assert.equal(await rows.first().locator('h2').innerText(), 'Hardpoint')
  const region = ui.locator('#tournament-region')
  await region.selectOption('CA')
  assert.equal(await rows.count(), 1)
  await region.selectOption('US')
  assert.equal(await rows.count(), 2)
  await ui.locator('#tournament-entry').selectOption('Free')
  assert.equal(await rows.count(), 1)
  await ui.locator('#tournament-gameName').selectOption('Warzone')
  assert.equal(await rows.count(), 0)
  await ui.locator('#tournament-entry').selectOption('Elite')
  assert.equal(await rows.locator('.tournament-entry strong').innerText(), 'Elite')
  await page.setViewportSize({ width: 390, height: 844 })
  const filters = ui.getByRole('button', { name: 'Filters (3)' })
  assert.ok(await region.isHidden())
  await filters.click()
  assert.equal(await region.inputValue(), 'US')
  await region.focus()
  await page.keyboard.press('Escape')
  assert.ok(await region.isHidden())
  assert.ok(await filters.evaluate(el => el.matches(':focus')))
  assert.equal(await rows.count(), 1)
})

test('Elite offers the existing past winners destination', async t => {
  const page = await openFixture(
    t,
    '/elite',
    '<!doctype html><main id="elite-page-container"><a href="/past-elite-winners">View past winners</a></main>',
  )
  const ui = page.frameLocator('dialog[data-team-view-home] iframe')
  await ui.getByRole('button', { name: 'Past winners' }).waitFor()
})

const lobby = `<!doctype html><div id="top-leaderboard" style="height:90px"></div>
  ${card(999)}
  <main id="competition-lobby-tournaments-vue">
    <a href="${directory}/leaderboards">Leaderboards</a>
    <div class="tournament-list-filters">
      ${[
        'region-global',
        'region-na-eu',
        'region-na',
        'region-eu',
        'team-size-duo',
        'category-free',
        'skill-level-novice1',
      ]
        .map(id => `<input type="checkbox" id="tournament-${id}">`)
        .join('')}
    </div>
    <div id="events">${card(101, 'NA + EU<br>Entry/player<br>10 Credits<br><span class="starting-soon-timer">Starts in 18M 14S</span>')}</div>
    <div class="pagination-component">
      <select class="pagination-select" onchange="this.dataset.chosen=this.value"><option>10</option><option>25</option><option disabled>50</option></select>
      <span class="pagination-count">1 - 1 of 2</span>
      <span class="pagination-arrows"><i mi-name="chevron_left" class="disabled"></i><i mi-name="chevron_right"></i></span>
    </div>
  </main>`

test('the filtered schedule excludes off-page promotions and keeps CMG pagination available with a placement', async t => {
  const page = await openFixture(t, filtered, lobby)
  const ui = page.frameLocator('dialog[data-team-view-home] iframe')
  const rows = ui.locator('.tournament-row')
  await rows.first().waitFor()
  assert.equal(await rows.count(), 1)
  assert.equal(await rows.locator('.tournament-start strong').innerText(), 'Starts in 18 min')
  assert.equal(await rows.locator('.tournament-entry strong').innerText(), '10 Credits')
  const pages = ui.getByRole('navigation', { name: 'Tournament pages' })
  assert.equal(await pages.getByRole('button', { name: 'Previous' }).isDisabled(), true)
  const size = pages.getByLabel('Rows per page')
  assert.equal(await size.locator('option').count(), 2)
  await size.selectOption('25')
  await page.locator('.pagination-select[data-chosen="25"]').waitFor()
  await page.locator('[mi-name=chevron_right]').evaluate((arrow, html) => {
    arrow.onclick = () => {
      document.querySelector('#events').innerHTML = html
      document.querySelector('.pagination-count').textContent = '2 - 2 of 2'
      arrow.classList.add('disabled')
      arrow.previousElementSibling.classList.remove('disabled')
    }
  }, card(102))
  await pages.getByRole('button', { name: 'Next' }).click()
  await rows.filter({ hasText: 'Cup 102' }).waitFor()
  assert.equal(await pages.getByRole('button', { name: 'Next' }).isDisabled(), true)
  const standings = ui
    .getByRole('button', { name: 'Leaderboards', exact: true })
    .filter({ visible: true })
  const next = page.waitForRequest(
    req => req.isNavigationRequest() && req.url().endsWith('/leaderboards'),
  )
  await standings.first().click()
  assert.equal(new URL((await next).url()).pathname, directory + '/leaderboards')
})

test('disabled filters, unsafe pagination and removed native controls stay unavailable', async t => {
  const page = await openFixture(
    t,
    directory,
    lobby
      .replace('id="tournament-region-eu"', 'id="tournament-region-eu" disabled')
      .replace(
        '<i mi-name="chevron_right"></i>',
        '<form onsubmit="window.submitted=true;return false"><button><i mi-name="chevron_right"></i></button></form>',
      ),
  )
  const ui = page.frameLocator('dialog[data-team-view-home] iframe')
  const filters = ui.locator('.tv-adjust')
  await filters.click()
  assert.ok(await ui.getByRole('checkbox', { name: 'EU', exact: true }).isDisabled())
  assert.ok(await ui.locator('.tv-schedule-pages').isHidden())
  assert.equal(await page.evaluate(() => window.submitted), undefined)
  await page.evaluate(() => {
    const controls = document.querySelector('.tournament-list-filters')
    const standings = document.querySelector('a[href$="/leaderboards"]')
    controls.remove()
    standings.remove()
    window.restore = () => document.querySelector('main').append(controls, standings)
  })
  await ui.locator('#tournament-region').waitFor()
  assert.equal(await filters.count(), 0)
  assert.equal(await ui.locator('.tv-standings').count(), 0)
  await page.evaluate(() => window.restore())
  await filters.waitFor()
  await ui.locator('.tv-standings').waitFor()
  assert.equal(await ui.locator('#tournament-region').count(), 0)
})

test('a shared schedule restores all three regions and applies one combined filter URL', async t => {
  const page = await openFixture(t, filtered, lobby)
  const ui = page.frameLocator('dialog[data-team-view-home] iframe')
  const toggle = ui.getByRole('button', { name: 'Filters (3)', exact: true })
  await toggle.click()
  const form = ui.locator('#schedule-filters')
  for (const name of ['Worldwide', 'NA + EU', 'NA']) {
    assert.ok(await form.getByRole('checkbox', { name, exact: true }).isChecked())
  }
  await form.getByLabel('NA', { exact: true }).uncheck()
  await page.keyboard.press('Escape')
  await toggle.click()
  assert.ok(await form.getByLabel('NA', { exact: true }).isChecked())
  await form.getByLabel('EU', { exact: true }).check()
  await form.getByLabel('Duo').check()
  await form.getByLabel('Free').check()
  await form.getByLabel('Novice 1').check()
  const navigation = page.waitForRequest(
    req => req.isNavigationRequest() && req.url().includes('team=duo'),
  )
  await ui.getByRole('button', { name: 'Apply filters' }).click()
  const target = new URL((await navigation).url())
  assert.equal(target.pathname, directory)
  assert.deepEqual(Object.fromEntries(target.searchParams), {
    region: 'global,na_eu,na,eu',
    team: 'duo',
    category: 'free',
    'skill-level': 'novice1',
  })
})

test('an empty lobby stays empty and offers a way out of the region filter', async t => {
  const page = await openFixture(
    t,
    filtered,
    lobby.replace(/<div id="events">[\s\S]*?<\/main>/, 'No Tournaments Found</main>'),
  )
  const ui = page.frameLocator('dialog[data-team-view-home] iframe')
  await ui.getByText(/No tournaments match/).waitFor()
  assert.equal(await ui.locator('.tournament-row').count(), 0)
  const navigation = page.waitForRequest(
    req => req.isNavigationRequest() && req.url().endsWith(directory),
  )
  await ui.getByRole('button', { name: 'Clear filters' }).click()
  assert.equal(new URL((await navigation).url()).search, '')
})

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
