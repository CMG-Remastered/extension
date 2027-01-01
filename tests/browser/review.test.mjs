import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

const path = '/cash-matches/cross-platform/call-of-duty-modern-warfare-4'
const offer = `<!doctype html><main class="live-wager-block">
  <div class="live-wager-row">
    <div class="wager-cost">$5.00</div><div class="wager-team-size">2v2</div>
    <div class="wager-game-mode">NA | CMG Search and Destroy | Best of 3</div>
    <div class="wager-elo-level">All skills</div><div class="wager-support-type">Live Support</div>
    <div class="start-time">Starts in 0:36</div>
    <div class="wager-info"><i mi-name="info"></i><div class="wager-tooltip">
      <span>Snipers: Allowed</span><span>Map veto: Enabled</span>
    </div></div>
    <div class="wager-actions"><button class="match-accept-link">Accept</button></div>
  </div>
</main>`

test('match details fit both themes and keep the live rules, countdown and native action', async t => {
  const page = await openFixture(t, path, offer.replace('$5.00', '$1,000.00'))
  const board = page.frameLocator('dialog[data-team-view-home] iframe')
  const open = board.locator('.match-offer-actions button')
  await board.getByText('Starts in 36 sec', { exact: true }).waitFor()
  const original = await page.locator('.match-accept-link').elementHandle()
  await open.click()
  const review = page.locator('[data-tv-review]:popover-open')
  await review.waitFor()
  // The original row also contains a clipped copy of the countdown.
  const brief = review.locator('[data-tv-brief]')
  await brief.getByText('36 sec', { exact: true }).waitFor()
  assert.equal(await brief.locator('.start span').textContent(), 'Starts in')
  const clock = brief.locator('.start small')
  const estimate = await clock.textContent()
  assert.ok(await clock.isVisible())
  assert.equal(await board.locator('.available small').textContent(), estimate)
  const title = brief.getByRole('heading', { name: 'Search and Destroy', exact: true })
  assert.equal(await title.textContent(), 'Search & Destroy')
  assert.ok(await brief.locator('.format').getByText('Live Support').isVisible())
  assert.equal(await review.getByRole('button', { name: /Back to matches/ }).count(), 0)
  assert.equal(await brief.getByText('Best of 3', { exact: true }).count(), 1)
  assert.ok(await brief.getByText('$1,000.00', { exact: true }).isVisible())
  assert.ok(
    await review.evaluate(el =>
      getComputedStyle(el).getPropertyValue('--tv-match-art').includes('data:image/webp'),
    ),
  )
  await page.locator('.start-time').evaluate(el => (el.textContent = 'Starts in 0:35'))
  await brief.getByText('35 sec', { exact: true }).waitFor()
  await board.getByText('Starts in 35 sec', { exact: true }).waitFor()
  const updated = await board.locator('.available small').textContent()
  assert.equal(await clock.textContent(), updated)

  const accept = review.getByRole('button', { name: /^Accept/ })
  assert.ok(await accept.evaluate((el, original) => el === original, original))
  for (const width of [1440, 768, 701, 700, 390, 320]) {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 844 })
    for (const theme of ['light', 'dark']) {
      await page.evaluate(value => (document.documentElement.dataset.tvTheme = value), theme)
      await page.evaluate(() => document.fonts.ready)
      assert.ok(
        await title.evaluate(
          el => el.offsetHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight)),
        ),
        `The mode title should fit on one line at ${width}px`,
      )
      assert.ok(
        await clock.evaluate(el => {
          const duration = el.previousElementSibling
          const cost = el.closest('.entry').querySelector('.cost')
          return (
            parseFloat(getComputedStyle(el).fontSize) <
              parseFloat(getComputedStyle(duration).fontSize) &&
            el.getBoundingClientRect().left >= duration.getBoundingClientRect().right &&
            [...cost.children].every(
              part => part.offsetHeight <= Math.ceil(parseFloat(getComputedStyle(part).lineHeight)),
            )
          )
        }),
        `The estimate should fit beside the countdown and the fee should stay on one line at ${width}px`,
      )
      for (const text of ['Snipers', 'Allowed', 'Map veto', 'Enabled']) {
        assert.ok(await brief.getByText(text, { exact: true }).isVisible(), text)
      }
      const desktop = width > 700
      for (const name of ['Who can play', 'Gameplay']) {
        assert.equal(await brief.getByRole('heading', { name }).isVisible(), desktop)
      }
      const entry = await brief.locator('.entry').boundingBox()
      const rules = await brief.locator('.rules').boundingBox()
      const action = await accept.boundingBox()
      if (desktop) {
        assert.ok(rules.y + rules.height <= entry.y)
        assert.ok(Math.abs(entry.y + entry.height / 2 - action.y - action.height / 2) < 1)
        assert.equal(
          (await brief.locator('.snipers').boundingBox()).y,
          (await brief.locator('.veto').boundingBox()).y,
          `Common gameplay settings should fit side by side at ${width}px`,
        )
      } else {
        assert.ok(entry.y + entry.height <= rules.y)
        assert.ok(rules.y + rules.height <= action.y)
      }
      assert.ok(
        await review.evaluate(el => {
          const rect = el.getBoundingClientRect()
          return (
            rect.left >= 0 &&
            rect.right <= innerWidth &&
            rect.top >= 0 &&
            rect.bottom <= innerHeight &&
            el.scrollWidth <= el.clientWidth &&
            el.scrollHeight <= el.clientHeight
          )
        }),
        `${width}px ${theme}`,
      )
      await accept.click({ trial: true })
    }
  }
  await review.getByRole('button', { name: 'Close match details' }).click()
  await review.waitFor({ state: 'hidden' })
  await open.click()
  await review.waitFor()
  await clock.hover()
  assert.equal(await clock.textContent(), updated)
  await page.mouse.click(2, 2)
  await review.waitFor({ state: 'hidden' })
  await open.click({ trial: true })
})

test('desktop rules regroup when CMG adds or removes gameplay settings', async t => {
  const page = await openFixture(t, path, offer)
  const board = page.frameLocator('dialog[data-team-view-home] iframe')
  await board.locator('.match-offer-actions button').click()
  const review = page.locator('[data-tv-review]:popover-open')
  const brief = review.locator('[data-tv-brief]')
  const tooltip = review.locator('.wager-tooltip')
  const gameplay = brief.getByRole('heading', { name: 'Gameplay' })
  await gameplay.waitFor()
  await tooltip.evaluate(el => {
    el.innerHTML = '<span>Round limit: 6</span><span>Friendly fire: Disabled</span>'
  })
  await gameplay.waitFor({ state: 'hidden' })
  assert.equal(await brief.getByText('Who can play').isVisible(), false)
  assert.deepEqual(await brief.locator('.additional dd').allTextContents(), ['6', 'Disabled'])
  const platform = await brief.getByText('Platform', { exact: true }).boundingBox()
  const skill = await brief.getByText('Skill level').boundingBox()
  assert.equal(platform.y, skill.y)
  assert.ok(platform.x + platform.width < skill.x)

  await tooltip.evaluate(el => {
    el.insertAdjacentHTML('beforeend', '<span>Snipers: Banned</span><span>Map veto: Enabled</span>')
  })
  await gameplay.waitFor()
  assert.deepEqual(await brief.locator('.gameplay dd').allTextContents(), ['Banned', 'Enabled'])
  assert.deepEqual(await brief.locator('.additional dd').allTextContents(), ['6', 'Disabled'])
  const extra = await brief.locator('.additional').boundingBox()
  const group = await brief.locator('.gameplay').boundingBox()
  assert.ok(extra.y >= group.y + group.height)
  assert.ok(await review.locator('.wager-info').isHidden())
  await tooltip.evaluate(el => el.children[1].remove())
  await brief.getByText('Friendly fire').waitFor({ state: 'detached' })
  assert.equal((await brief.locator('.additional > div').boundingBox()).width, extra.width)
  await page.setViewportSize({ width: 390, height: 844 })
  const limit = await brief.getByText('Round limit').boundingBox()
  const snipers = await brief.getByText('Snipers').boundingBox()
  assert.equal(limit.y, snipers.y)
  assert.ok(limit.x < snipers.x, 'Phones preserve CMG’s rule order from left to right')
})

test('timed XP offers pair free entry with the estimated local start on both surfaces', async t => {
  const page = await openFixture(
    t,
    path.replace('/cash-matches/', '/ladder/'),
    offer.replace('$5.00', 'XP').replace('0:36', '5 min'),
  )
  await page.setViewportSize({ width: 320, height: 640 })
  const board = page.frameLocator('dialog[data-team-view-home] iframe')
  await board.getByText('Starts in 5 min', { exact: true }).waitFor()
  const estimate = await board.locator('.available small').textContent()
  // The initial offer may load on either side of a minute boundary.
  assert.ok(
    await page.evaluate(
      clock =>
        [performance.timeOrigin, Date.now()].some(now => {
          const local = new Date(now + 5 * 60000).toLocaleTimeString(undefined, {
            hour: 'numeric',
            minute: '2-digit',
          })
          return clock === '(' + local + ')'
        }),
      estimate,
    ),
  )
  assert.equal(await board.locator('.match-offer-reward strong').textContent(), 'Free')
  await board.getByRole('button', { name: /View match.*Free XP match/ }).click()
  const brief = page.locator('[data-tv-review]:popover-open [data-tv-brief]')
  await brief.getByText('XP Matches', { exact: true }).waitFor()
  assert.equal(await brief.locator('.cost strong').textContent(), 'Free')
  assert.equal(await brief.locator('.start strong').textContent(), '5 min')
  assert.equal(await brief.locator('.start small').textContent(), estimate)
  for (const [native, shown] of [
    ['12:59:59', '12h 59m 59s'],
    ['12:59', '12m 59s'],
    ['2:05', '2m 5s'],
    ['1:00', '1 min'],
    ['0:00', '0 sec'],
  ]) {
    await page
      .locator('.start-time')
      .evaluate((el, time) => (el.textContent = 'Starts in ' + time), native)
    await brief.getByText(shown, { exact: true }).waitFor()
    await board.getByText('Starts in ' + shown, { exact: true }).waitFor()
    const clock = brief.locator('.start small')
    assert.equal(await clock.isVisible(), native !== '0:00')
    assert.equal(await clock.textContent(), await board.locator('.available small').textContent())
    if (native === '12:59:59') assert.notEqual(await clock.textContent(), estimate)
    assert.ok(
      await brief
        .locator('.start strong')
        .evaluate(el => el.offsetHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight))),
    )
  }
})

test('a scheduled time of day remains a clock on the card and in match details', async t => {
  const page = await openFixture(t, path, offer.replace('Starts in 0:36', '7:30 PM'))
  const board = page.frameLocator('dialog[data-team-view-home] iframe')
  await board.getByText('7:30 PM', { exact: true }).waitFor()
  await board.locator('.match-offer-actions button').click()
  const brief = page.locator('[data-tv-review]:popover-open [data-tv-brief]')
  await brief.getByText('Start time 7:30 PM', { exact: true }).waitFor()
  assert.ok(await brief.locator('.start small').isHidden())
  assert.ok(await board.locator('.available small').isHidden())
})

test('an XP offer keeps long terms readable and disabled acceptance intact', async t => {
  const page = await openFixture(
    t,
    '/ladder/cross-platform/rogue-company',
    offer
      .replace('$5.00', 'XP')
      .replace('Search and Destroy', 'Demolition Championship Series with Overtime')
      .replace('Starts in 0:36', 'Available now')
      .replace('Live Support', 'Tickets')
      .replace('Snipers: Allowed', 'Restrictions: OnlyPlayersRankedGoldOrPlatinumThisSeason')
      .replace(
        'Map veto: Enabled</span>',
        'Map veto: Enabled</span><a href="/ladder/cross-platform/rogue-company/rules">Full rules</a>',
      )
      .replace('<button ', '<button disabled '),
  )
  await page.setViewportSize({ width: 360, height: 740 })
  const board = page.frameLocator('dialog[data-team-view-home] iframe')
  await board.locator('.match-offer-actions button').click()
  const review = page.locator('[data-tv-review]:popover-open')
  const brief = review.locator('[data-tv-brief]')
  await brief.getByText('Available now', { exact: true }).waitFor()
  assert.ok(await brief.getByText('OnlyPlayersRankedGoldOrPlatinumThisSeason').isVisible())
  assert.equal(await brief.locator('.start span').textContent(), 'Status')
  assert.ok(await brief.locator('.start small').isHidden())
  assert.ok(await board.locator('.available small').isHidden())
  assert.equal(await brief.locator('.cost strong').textContent(), 'Free')
  assert.ok(await brief.locator('.format').getByText('Tickets').isVisible())
  assert.ok(await brief.getByRole('link', { name: 'Full rules' }).isVisible())
  assert.equal(await review.getByRole('link', { name: 'Full rules' }).count(), 1)
  assert.ok(await review.getByRole('button', { name: /^Accept/ }).isDisabled())
  assert.ok(await review.evaluate(el => el.scrollWidth <= el.clientWidth))
  const close = review.getByRole('button', { name: 'Close match details' })
  const rules = brief.getByRole('link', { name: 'Full rules' })
  await close.focus()
  await page.keyboard.press('Tab')
  assert.ok(
    await rules.evaluate(el => el.matches(':focus')),
    'Tab reaches rules when Accept is disabled',
  )
  await page.keyboard.press('Shift+Tab')
  assert.ok(await close.evaluate(el => el.matches(':focus')))
  // Extra native actions must remain usable even when a rule is very long.
  await review.locator('.wager-tooltip').evaluate(el => {
    el.insertAdjacentHTML('beforeend', '<button type="button">Details</button>')
  })
  await review.getByRole('button', { name: 'Details' }).waitFor()
  assert.ok(await review.evaluate(el => el.scrollWidth <= el.clientWidth))
  await page.keyboard.press('Escape')
  await review.waitFor({ state: 'hidden' })
})
