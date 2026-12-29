// CMG renders the same featured tournaments in desktop and mobile sliders.
function tvHomeEvents() {
  const rows = new Map()
  const text = node => node?.textContent.trim().replace(/\s+/g, ' ') || ''
  for (const slide of document.querySelectorAll('.tournament-slide-rows-wrapper')) {
    const link = slide.querySelector('.tournament-slide-info a[href]')
    if (link?.origin !== location.origin || link.search || link.hash) continue
    const path = link.pathname.replace(/\/$/, '')
    const gameSlug = path.match(/^\/tournament\/[\w-]+\/([\w-]+)\/[\w-]+-\d+$/)?.[1]
    if (!gameSlug || rows.has(path)) continue
    const title = text(slide.querySelector('.tournament-slider-name'))
    const date = slide.querySelector('.tournament-slider-date')
    let start = text(date)
    // Before Vue renders the member's timezone, the public markup has Unix seconds.
    const seconds = date?.querySelector('current-member-time')?.getAttribute(':unix-timestamp')
    if (!start && /^\d{10}$/.test(seconds)) {
      start = new Date(Number(seconds) * 1000).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short',
      })
    }
    if (!title || !start) continue
    const prize =
      text(slide.querySelector('.tournament-slide-row > span')).match(
        /^(\$[\d,.]+)\s*prize$/i,
      )?.[1] || ''
    rows.set(path, { path, title, gameSlug, start, prize })
  }
  return [...rows.values()]
}
