import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

const trophies = ['elite', 'gold', 'silver', 'bronze']
  .map(
    tier => `<div class="trophy-stats-container">
      <img src="/images/${tier}-trophy.svg" alt="${tier}"><span>12</span>
    </div>`,
  )
  .join('')

function player(name, equipped) {
  const profile = `<a href="/profile/${name}">${name}</a>`
  const stats =
    visibility => `<div class="roster-member-stats ${visibility} ${equipped ? 'calling-card-info-host' : ''}"
    ${equipped ? `style="background-image:linear-gradient(#0009,#0009),url(/resource/calling-cards/${visibility}.png)"` : ''}>
    <div class="roster-member-wins"><div class="member-stat-value">23 - 11</div></div>
    <div class="roster-member-winnings"><div class="member-stat-value">$18.00</div></div>
    <div class="roster-member-trophies"><div class="member-trophies">${trophies}</div></div>
    <div class="roster-member-recent-matches"><span class="elo-skill-level">Expert</span></div>
  </div>`
  return `<div class="roster-item">
    <div class="roster-member-header hidden-xs">
      <div class="left-part"><div><img class="circle" alt=""></div><div class="roster-info"><span>${profile}</span><span>Rank 1,234</span></div></div>
      <div class="right-part"><div class="gamertag-row"><span class="member-gamertag">${name}</span></div></div>
    </div>
    <div class="roster-member-header-mobile visible-xs">
      <div class="row-container"><div><div>${profile}</div>
        <div class="member-gamertag"><img src="/images/platforms/crossplatform.png" alt="">${name}</div>
      </div></div>
    </div>
    ${stats('hidden-xs')}${stats('visible-xs')}
  </div>`
}

test('mixed roster fits the whole card at each width and skips late card controls', async t => {
  const page = await openFixture(
    t,
    '/team/1234/example',
    `<!doctype html>
    <style>
      * { box-sizing: border-box }
      .roster-member-header, .roster-member-header-mobile { display: flex; min-height: 64px }
      .calling-card-info-host { position: relative }
      .calling-card-info { position: absolute; right: 4px; top: 4px }
      .rank-data > div { color: white }
      @media (min-width: 768px) { .visible-xs { display: none !important } }
      @media (max-width: 767px) { .hidden-xs { display: none !important } }
    </style>
    <main id="team-profile-page" data-team-id="1234">
      <h1 class="profile-header-name">Example</h1>
      <div class="user-rank-mobile"><div class="rank-data"><div><span>Rank</span> 33rd</div><div>1966 XP</div></div></div>
      <div class="roster-matches"><div class="roster-col">
        ${player('Delta', true)}${player('Echo', false)}${player('Foxtrot', true)}
      </div></div>
    </main>`,
  )
  const roster = page.locator('[data-tv-surface="team"] .roster-col')
  await roster.waitFor()
  const rows = roster.locator('.roster-item')
  const first = rows.first()
  await first.locator('.roster-member-stats').evaluateAll(blocks => {
    for (const block of blocks) {
      block.insertAdjacentHTML(
        'beforeend',
        `<i class="calling-card-info" tabindex="0"></i>
        <span class="mdl-tooltip calling-card-info-tooltip is-active">Sample card</span>`,
      )
    }
  })
  for (const width of [1440, 1024, 800, 768, 767, 360]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['dark', 'light']) {
      await page.evaluate(value => {
        document.documentElement.dataset.tvTheme = value
      }, theme)
      // The header can reflow after a viewport change. Read both halves of
      // the row in one layout so their coordinates share the same origin.
      const { boxes, nameBox, statBox } = await rows.evaluateAll(items => {
        function visibleBox(selector) {
          const visible = [...items[0].querySelectorAll(selector)].filter(
            el => el.getClientRects().length,
          )
          if (visible.length !== 1) throw new Error(`Expected one visible ${selector}`)
          return visible[0].getBoundingClientRect().toJSON()
        }
        return {
          boxes: items.map(item => item.getBoundingClientRect().toJSON()),
          nameBox: visibleBox('.roster-member-header, .roster-member-header-mobile'),
          statBox: visibleBox('.roster-member-stats'),
        }
      })
      assert.equal(boxes.length, 3)
      assert.ok(boxes[1].top > boxes[0].bottom && boxes[2].top > boxes[1].bottom)
      const stats = rows.locator('.roster-member-stats:visible')
      if (width >= 1024) {
        assert.ok(Math.abs(nameBox.y - statBox.y) < 1)
        assert.ok(nameBox.x + nameBox.width <= statBox.x + 1)
      } else {
        assert.ok(
          nameBox.bottom <= statBox.top + 1,
          `${width}px ${theme} roster overlap: name ends at ${nameBox.bottom}, stats start at ${statBox.top}`,
        )
      }
      const art = await stats.first().evaluate(el => {
        const style = getComputedStyle(el, '::before')
        return {
          image: style.backgroundImage,
          size: style.backgroundSize,
          mask: style.maskImage,
          width: parseFloat(style.width),
          rowWidth: el.parentElement.clientWidth,
        }
      })
      assert.ok(art.image.includes(width < 768 ? 'visible-xs.png' : 'hidden-xs.png'))
      assert.equal(art.size.split(', ').at(-1), 'contain')
      assert.equal(art.mask, 'none')
      assert.ok(Math.abs(art.width - art.rowWidth) < 1)
      const columns = await stats.evaluateAll(blocks =>
        blocks.map(el => ({
          art: getComputedStyle(el, '::before').backgroundImage.includes(
            '/resource/calling-cards/',
          ),
          awards: [...el.querySelectorAll('.trophy-stats-container')].map(
            node => node.getBoundingClientRect().x,
          ),
        })),
      )
      assert.deepEqual(
        columns.map(col => col.art),
        [true, false, true],
      )
      assert.equal(columns[0].awards.length, 4)
      assert.deepEqual(columns[0].awards, columns[1].awards)
      if (width === 360 && theme === 'light') {
        const logos = await rows
          .locator('.member-gamertag img:visible')
          .evaluateAll(images => images.map(image => getComputedStyle(image).filter))
        assert.deepEqual(logos, ['none', 'brightness(0.25)', 'none'])
        const rank = await page
          .locator('.rank-data > div')
          .evaluateAll(entries => entries.map(el => getComputedStyle(el).color))
        assert.ok(rank.every(color => color !== 'rgb(255, 255, 255)'))
      }
      assert.equal(
        await roster
          .locator('.calling-card-info:visible, .calling-card-info-tooltip:visible')
          .count(),
        0,
      )
      await first.getByRole('link', { name: 'Delta' }).focus()
      await page.keyboard.press('Tab')
      assert.ok(
        await roster
          .getByRole('link', { name: 'Echo' })
          .evaluate(el => document.activeElement === el),
      )
    }
  }
  // An equipped desktop banner doesn't guarantee a matching phone image.
  await first.locator('.roster-member-stats.visible-xs').evaluate(el => el.removeAttribute('style'))
  const mobile = rows.locator('.roster-member-header-mobile')
  const backgrounds = await mobile.evaluateAll(els =>
    els.map(el => getComputedStyle(el).backgroundColor),
  )
  assert.equal(backgrounds[0], backgrounds[1])
  assert.notEqual(backgrounds[0], backgrounds[2])
})
