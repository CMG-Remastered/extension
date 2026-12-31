import assert from 'node:assert/strict'
import test from 'node:test'
import { eventHtml, eventPath } from './event-fixture.mjs'
import { openFixture } from './extension.mjs'

const team = (id, name, mine = false) => `
  <div class="cmg-tournament-bracket-team-wrapper">
    <span class="bracket-team-name-wrapper">
      <a href="/team/${id}"><span class="bracket-team-name${mine ? ' bracket-team-name-current' : ''}">${name}</span></a>
    </span>
  </div>`

const draw = name => `
  <div id="brackets" class="mdl-tabs__panel is-active">
    <div class="tournament-details-tab-bracket-buttons">
      <div class="mdl-button" id="button-compact">Compact</div>
    </div>
    <div class="tournament-details-tab-bracket">
      <div class="cmg-tournament-bracket is-expand">
        <div class="cmg-tournament-bracket-round">
          <div class="cmg-tournament-bracket-match-wrapper">
            ${team(1, name, true)}${team(2, name + ' Academy')}
          </div>
        </div>
      </div>
    </div>
  </div>`

test('Late and replaced draws keep one toolbar and Compact preserves the exact My team selection', async t => {
  const page = await openFixture(t, eventPath, eventHtml)
  await page.locator('.tv-prize-zero').waitFor()
  await page.locator('#info').evaluate((panel, html) => {
    panel.classList.remove('is-active')
    panel.insertAdjacentHTML('afterend', html)
  }, draw('Fox'))

  const tools = page.locator('#brackets .tv-draw-tools')
  const found = page.locator('#brackets [data-tv-found] a')
  const mine = tools.getByRole('button', { name: 'My team' })
  await mine.click()
  assert.equal(await tools.count(), 1)
  assert.deepEqual(await found.allTextContents(), ['Fox'])

  const compact = page.locator('#button-compact')
  await compact.evaluate(button => {
    button.onclick = () => {
      document.querySelector('.cmg-tournament-bracket').classList.remove('is-expand')
      button.classList.add('bracket-color-button')
    }
  })
  await compact.click()
  // Wait for the extension to process the native mode change.
  await page.locator('#button-compact[aria-pressed="true"]').waitFor()
  assert.deepEqual(await found.allTextContents(), ['Fox'])
  assert.ok(await tools.getByRole('button', { name: 'Team path' }).isVisible())
  await tools.getByRole('searchbox').fill('Fo')
  assert.deepEqual(await found.allTextContents(), ['Fox', 'Fox Academy'])

  await page.locator('#brackets').evaluate((panel, html) => (panel.outerHTML = html), draw('Owl'))
  await mine.click()
  assert.equal(await tools.count(), 1)
  assert.deepEqual(await found.allTextContents(), ['Owl'])
})
