// CMG already provides separate desktop and mobile results with working
// profile, gamertag and tournament links. Keep both sets of rows intact.
function tvEliteWinners() {
  const root = document.querySelector('#past-elite-winners-page')
  const heading = root?.querySelector(':scope > h1')
  const table = root?.querySelector(':scope > table.mdl-data-table')
  if (!heading || !table?.tBodies.length || table.tHead?.rows[0]?.cells.length !== 7) return null

  const back = document.createElement('a')
  back.className = 'tv-elite-back'
  back.href = '/elite'
  back.textContent = 'Elite tournaments'
  heading.before(back)
  const label = !table.matches('[aria-label],[aria-labelledby]') && !table.caption
  if (label) table.setAttribute('aria-label', heading.textContent.trim())
  return {
    root,
    destroy() {
      back.remove()
      if (label) table.removeAttribute('aria-label')
    },
  }
}
