import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

function game(name, path, platform) {
  return `<article class="game-card-cover">
    <div class="game-name">${name}</div><a href="${path}">${platform}</a>
  </article>`
}

test('tournament platform links keep validated schedule options only', async t => {
  const path = '/tournament/cross-platform/call-of-duty-modern-warfare-4'
  const query = '?region=global%2Cna_eu%2Cna'
  const page = await openFixture(
    t,
    '/tournaments',
    '<!doctype html>' + game('MW4', path + query + '&ignored=1', 'Cross-Platform'),
  )
  const target = page.waitForRequest(req => req.isNavigationRequest() && req.url().includes(path))
  await page.frameLocator('dialog[data-team-view-home] iframe').locator('.tv-game button').click()
  assert.equal(new URL((await target).url()).search, query)
})

test('tournament discovery groups platforms and keeps the selected game reachable', async t => {
  const ps5 = '/tournament/ps5/call-of-duty-black-ops'
  const unknown = 'LongUnbrokenTitleWithNoArtworkInThePackagedGameCatalog'
  const page = await openFixture(
    t,
    '/tournaments',
    `<!doctype html><main>
    ${game('Modern Warfare 4', '/tournament/cross-platform/call-of-duty-modern-warfare-4', 'Cross-Platform')}
    ${game('Black Ops', ps5, 'PS5')}
    ${game('Black Ops', '/tournament/xbox-one/call-of-duty-black-ops', 'Xbox One')}
    ${game(unknown, '/tournament/pc/new-release', 'PC')}
  </main>`,
  )
  const ui = page.frameLocator('dialog[data-team-view-home] iframe')
  const games = ui.locator('.tv-game')
  const ops = games.filter({ hasText: 'Black Ops' })
  await ui.locator('.tv-count').filter({ hasText: '3 games' }).waitFor()
  assert.equal(await games.count(), 3)
  assert.equal(await ops.getByRole('button').count(), 2)
  await ui
    .getByRole('navigation', { name: 'Tournament categories' })
    .getByRole('button', { name: 'Switcharoo' })
    .waitFor()
  const fallback = games.filter({ hasText: unknown })
  await fallback.locator('.tv-cover .icon').waitFor()
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    assert.ok(await fallback.evaluate(node => node.scrollWidth <= node.clientWidth))
  }
  const search = ui.getByRole('searchbox', { name: 'Search games' })
  const platform = ui.getByRole('combobox', { name: 'Platform' })
  await search.fill('cod MW4')
  assert.equal(await games.count(), 1)
  assert.equal(await games.locator('h2').innerText(), 'Modern Warfare 4')
  await platform.selectOption({ label: 'PS5' })
  await ui.getByText('No results for these filters.').waitFor()
  await ui.getByRole('button', { name: 'Clear filters' }).click()
  assert.equal(await games.count(), 3)
  assert.equal(await platform.inputValue(), '')
  assert.equal(await search.inputValue(), '')
  await platform.selectOption({ label: 'PS5' })
  assert.equal(await ops.getByRole('button').count(), 1)
  const destination = new URL(ps5, page.url()).href
  await page
    .context()
    .route(destination, route =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><main></main>' }),
    )
  await Promise.all([
    page.waitForURL(destination),
    ops.getByRole('button', { name: /PS5/ }).press('Enter'),
  ])
})

for (const [path, kind] of [
  ['/challenges', 'cash-matches'],
  ['/ladders', 'ladder'],
]) {
  test(path + ' presents only the corresponding game directory', async t => {
    const link = prefix =>
      game(
        'Modern Warfare 4',
        '/' + prefix + '/cross-platform/call-of-duty-modern-warfare-4',
        'Cross-Platform',
      )
    const page = await openFixture(
      t,
      path,
      '<!doctype html><main>' + link(kind) + link('tournament') + '</main>',
    )
    const ui = page.frameLocator('dialog[data-team-view-home] iframe')
    const buttons = ui.locator('.tv-options button')
    await buttons.first().waitFor()
    assert.equal(await buttons.count(), 1)
    assert.equal(await ui.locator('.tournament-category-strip button').count(), 0)
  })
}
