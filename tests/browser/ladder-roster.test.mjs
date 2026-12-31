import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

// A wide banner with a bright centre and distinct ends makes cropping and
// stacked dark overlays visible without downloading CMG artwork.
function banner(width, height) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="white"/>
    <rect width="1%" height="100%" fill="red"/>
    <rect x="99%" width="1%" height="100%" fill="blue"/>
  </svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

function player(name, image = '') {
  return `<tr class="roster-row" ${image ? `style='background-image:${image}'` : ''}>
    <td><div class="username-row"><div><div class="circle"></div></div>
      <div><a href="/profile/123/example">${name}</a><div>Rank 1,203</div></div></div></td>
    <td><div class="gamertag-row"><span class="member-gamertag">${name}#1234567</span></div></td>
    <td><div class="elo-skill-level-block"><div class="elo-skill-level" style="background-color: rgb(248,204,110)">Expert</div></div></td>
    <td>187 - 98</td><td>$421.10</td>
    <td><div class="trophy-stats-container"><span>3</span></div></td>
    <td><div class="trophy-stats-container"><span>12</span></div></td>
    <td><div class="networks-icons"><a href="#social">Social</a></div></td>
  </tr>`
}

const match = `<!doctype html>
  <main class="match-details-page" id="match-details-page">
    <div class="match-info-container">
      <div class="match-info-header"><span class="competition-name">Squads</span></div>
      <div class="match-details-blocks-container"></div>
    </div>
    <div class="teams-info-container"><div class="hidden-sm hidden-xs">
      <table class="team-table">
        <thead><tr><th>User</th><th>Gamertag</th><th>Skill level</th><th>Win/Loss</th>
          <th>Earnings</th><th>Elite Trophies</th><th>Gold Trophies</th><th>Social</th></tr></thead>
        <tbody>
          ${player('Echo', `linear-gradient(#0009, #0009), ${banner(1255, 72)}`)}
          ${player('Delta', banner(2400, 170))}
          ${player('NorthWestWithALongDisplayName', banner(1255, 72))}
          ${player('Foxtrot')}
        </tbody>
      </table>
    </div></div>
  </main>`

test('ladder match roster keeps the full calling card visible in both themes', async t => {
  const page = await openFixture(t, '/matches-ladder-123-match-view-456', match)
  const roster = page.locator('[data-tv-surface="ladderMatch"] .team-table')
  await roster.waitFor()
  await page.evaluate(() => document.fonts.ready)
  const first = roster.locator('.roster-row').first()
  for (const width of [1440, 900]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['dark', 'light']) {
      await page.evaluate(value => {
        document.documentElement.dataset.tvTheme = value
      }, theme)
      const { aligned, sizes, tagsFit } = await roster.evaluate(table => {
        const [header, ...rows] = table.rows
        return {
          aligned: rows.every(row =>
            [...row.cells].every((cell, i) => cell.offsetLeft === header.cells[i].offsetLeft),
          ),
          sizes: rows.map(row => getComputedStyle(row).backgroundSize),
          tagsFit: rows.every(row => {
            const text = document.createRange()
            text.selectNodeContents(row.querySelector('.member-gamertag'))
            return text.getBoundingClientRect().right <= row.cells[1].getBoundingClientRect().right
          }),
        }
      })
      assert.ok(aligned, `Column shift at ${width}px in ${theme} mode`)
      assert.deepEqual(sizes.slice(0, 3), ['0px 0px, contain', 'contain', 'contain'])
      assert.ok(!sizes[3].includes('contain'))
      assert.ok(tagsFit, 'A long gamertag must stay in its column')

      // Check the composited image too. A second shade on a cell or an
      // extra background layer on the row can darken otherwise correct CSS.
      const png = await first.screenshot()
      const { left, right, shade, gap } = await page.evaluate(async data => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + data
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(image, 0, 0)
        const pixel = x => ctx.getImageData(image.width * x, image.height / 2, 1, 1).data
        return {
          left: pixel(0.005)[0],
          right: pixel(0.995)[2],
          shade: pixel(0.17)[1],
          gap: pixel(0.38)[1],
        }
      }, png.toString('base64'))
      assert.ok(left > 120 && right > 120, 'Both coloured ends of the banner should be visible')
      assert.ok(shade < 110, 'Player details need a dark backing')
      assert.ok(gap > (width === 1440 ? 180 : 65), 'Card is too dark between tag and tier')
    }
  }
})
