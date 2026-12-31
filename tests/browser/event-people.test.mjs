import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'
import { eventPath } from './event-fixture.mjs'
import { peopleHtml } from './event-people-fixture.mjs'

async function open(t) {
  const page = await openFixture(t, eventPath, peopleHtml)
  await page.locator('html[data-tv-navigation] [data-tv-surface=event]').waitFor()
  return page
}

async function display(page, theme, width) {
  await page.setViewportSize({ width, height: 680 })
  await page.evaluate(theme => {
    localStorage.setItem('team-view:theme', theme)
    window.dispatchEvent(new StorageEvent('storage', { key: 'team-view:theme' }))
    document.documentElement.dataset.tvTheme = theme
  }, theme)
}

async function fits(locator) {
  for (const el of await locator.all()) {
    assert.ok(
      await el.evaluate(node => node.clientWidth > 0 && node.scrollWidth <= node.clientWidth + 1),
      'Overflow in ' + (await el.getAttribute('class')),
    )
  }
}
const color = el => el.evaluate(e => getComputedStyle(e).color)

test('event schedule and skill help stay readable and keyboard accessible at both widths', async t => {
  const page = await open(t)
  const trigger = page.getByRole('button', { name: 'Explain skill levels' })
  const panel = page.getByRole('dialog', { name: 'Skill Level' })
  const fact = page.locator('.skill-level-title')
  for (const theme of ['light', 'dark'])
    for (const width of [1380, 320]) {
      await display(page, theme, width)
      assert.equal(
        await color(page.locator('.tournament-details-date-text')),
        await color(page.locator('.time-info').last().locator('>div').last()),
      )
      assert.equal(await color(page.locator('.pull-right span')), await color(fact))
      const [label, button] = await Promise.all([fact.boundingBox(), trigger.boundingBox()])
      assert.ok(Math.abs(label.y + label.height / 2 - button.y - button.height / 2) < 2)
      await trigger.press('Enter')
      await panel.waitFor()
      assert.ok(
        await panel.evaluate(
          el => el.matches(':popover-open') && el.contains(document.activeElement),
        ),
      )
      await fits(panel)
      const rect = await panel.boundingBox()
      assert.ok(
        rect.x >= 0 && rect.x + rect.width <= width && rect.y >= 0 && rect.y + rect.height <= 680,
      )
      const levels = panel.locator('.elo-skill-level')
      assert.deepEqual(await levels.allTextContents(), ['Novice', 'Amateur', 'Expert'])
      for (const tier of await levels.all())
        assert.ok(
          await tier.evaluate(
            el => el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1,
          ),
        )
      if (width === 320) await panel.getByRole('button', { name: 'Close' }).press('Space')
      else await page.keyboard.press('Escape')
      await page.locator('.explainer-container').waitFor({ state: 'detached' })
      assert.ok(await trigger.evaluate(el => el === document.activeElement))
    }
  await trigger.click()
  await panel.waitFor()
  await page.mouse.click(3, 3)
  await page.locator('.explainer-container').waitFor({ state: 'detached' })

  // Tier-restricted events use a different element from "All Skills".
  await fact.evaluate(label => {
    const tier = document.createElement('div')
    tier.className = 'elo-level'
    label.parentElement.replaceWith(tier)
    tier.append(label)
    tier.insertAdjacentHTML(
      'beforeend',
      `<div class="elo-levels-container">
      <div class="elo-skill-level-block"><span class="elo-skill-level" style="background:#fe9d67">Novice</span>
        <div class="elo-skill-sub-level one"><span class="level-dash"></span></div></div>
      <div class="elo-skill-level-block"><span class="elo-skill-level" style="background:silver">Amateur</span></div></div>`,
    )
  })
  await display(page, 'light', 320)
  await fits(page.locator('.elo-levels-container'))
  assert.ok((await fact.boundingBox()).height < 24)
  assert.notEqual(
    await page.locator('.level-dash').evaluate(el => getComputedStyle(el).backgroundColor),
    'rgb(255, 255, 255)',
  )
})

test('staff pagination follows rendered rows, prevents overruns, and keeps both selectors usable', async t => {
  const page = await open(t)
  const counts = page.locator('#admins .pagination-count')
  const sizes = page.locator('#admins select')
  const next = page.getByRole('button', { name: 'Next page' })
  const prev = page.getByRole('button', { name: 'Previous page' })
  for (const [theme, width] of [
    ['light', 1380],
    ['dark', 320],
  ]) {
    await display(page, theme, width)
    await fits(page.locator('#admins,#admins .pagination-component'))
    assert.deepEqual(await counts.allTextContents(), ['1–10 of 13', '1–10 of 13'])
    assert.deepEqual(await sizes.evaluateAll(els => els.map(el => el.value)), ['10', '10'])
    assert.ok(await sizes.first().isVisible())
    const count = await counts.first().boundingBox()
    const arrows = await page.locator('#admins .pagination-arrows').first().boundingBox()
    assert.ok(count.x + count.width <= arrows.x)
    await next.first().press('Enter')
    assert.deepEqual(await counts.allTextContents(), ['11–13 of 13', '11–13 of 13'])
    assert.ok(await next.last().isDisabled())
    await next.last().evaluate(el => el.click())
    assert.equal(await page.locator('#admins tbody tr').count(), 3)
    await prev.last().click()
    assert.ok(await prev.first().isDisabled())
    assert.equal(await page.locator('#admins tbody tr').count(), 10)
    await page.getByRole('button', { name: 'Gamertags' }).first().click()
    await page.locator('#admins dialog[open]').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('#admins dialog[open]').waitFor({ state: 'detached' })
  }
  await sizes.last().selectOption('25')
  assert.deepEqual(await counts.allTextContents(), ['1–13 of 13', '1–13 of 13'])
  assert.equal(await sizes.first().inputValue(), '25')
  assert.ok(await next.first().isDisabled())
  // A future native fix should take priority.
  await page.locator('#admins').evaluate(el => {
    for (const label of el.querySelectorAll('.pagination-count')) label.textContent = '1 - 25 of 37'
  })
  assert.deepEqual(await counts.allTextContents(), ['1 - 25 of 37', '1 - 25 of 37'])
  assert.ok(await next.first().isEnabled())
})

test('people tabs reflow in both themes without losing native actions or player data', async t => {
  const page = await open(t)
  for (const [theme, width] of [
    ['light', 320],
    ['dark', 1380],
    ['light', 940],
    ['dark', 390],
  ]) {
    await display(page, theme, width)
    await fits(page.locator('.tournament-details-page-switcher-list'))
    await page.locator('[href="#teams"]').click()
    const roster = page.locator('.expand-container')
    await roster.press('Space')
    assert.equal(await roster.getAttribute('aria-expanded'), 'true')
    assert.equal(await page.locator('.member-name a').getAttribute('href'), '/profile/42')
    await fits(page.locator('#teams'))
    await roster.click()
    assert.equal(await page.locator('#teams .expanded-row').count(), 0)
    await page.locator('[href="#free-agents"]').click()
    if (await page.locator('#free-agents .no-data').count()) {
      assert.ok(await page.locator('#free-agents thead').isHidden())
      await fits(page.locator('#free-agents,#free-agents .tournament-teams-block'))
      await page.getByRole('button', { name: 'Register as Free Agent' }).click()
    }
    await fits(page.locator('#free-agents,#free-agents .tournament-teams-block'))
    assert.ok(await page.getByRole('button', { name: 'Contact' }).isVisible())
    assert.equal(
      await page.locator('#free-agents td').nth(3).getAttribute('data-tv-column'),
      'Winnings',
    )
    await page.locator('[href="#admins"]').click()
    await fits(page.locator('#admins'))
    const table = page.locator('#admins tbody tr').first()
    assert.equal(
      await table.evaluate(el => getComputedStyle(el).backgroundColor),
      'rgba(0, 0, 0, 0)',
    )
    assert.equal(
      await color(page.locator('#admins .name').first()),
      await color(page.locator('#admins table')),
    )
  }
})
