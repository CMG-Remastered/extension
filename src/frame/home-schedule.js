let homeSchedule, homeFallback
function showHomeSchedule(rows) {
  const bottom = document.querySelector('.dashboard-bottom')
  if (!bottom) return
  const buttons = []
  for (const row of Array.isArray(rows) ? rows : []) {
    const slug = row?.path?.match?.(/^\/tournament\/[\w-]+\/([\w-]+)\/[\w-]+-\d+$/)?.[1]
    if (!slug || slug !== row.gameSlug || !row.title || !row.start) continue
    const item = games.find(game => game.slug === slug)
    if (!item) continue
    const button = document.createElement('button')
    button.className = 'dashboard-event'
    button.innerHTML =
      '<img alt=""><div><small></small><strong></strong><span></span></div><span class="dashboard-event-prize"></span>' +
      icon('chevron')
    button.querySelector('img').src = artFor(item)
    button.querySelector('small').textContent = item.name
    button.querySelector('strong').textContent = row.title
    button.querySelector('div span').textContent = row.start
    if (row.prize) {
      const prize = button.querySelector('.dashboard-event-prize')
      prize.textContent = row.prize
      prize.appendChild(document.createElement('small')).textContent = 'Prize'
    }
    button.onclick = () => go(row.path)
    buttons.push(button)
    if (buttons.length === 2) break
  }
  if (!buttons.length) {
    if (homeSchedule) {
      if (homeFallback) homeSchedule.replaceWith(homeFallback)
      else homeSchedule.remove()
      homeSchedule = null
    }
    return
  }
  if (!homeSchedule) {
    homeFallback = bottom.querySelector('.dashboard-events')
    homeSchedule = document.createElement('section')
    homeSchedule.className = 'dashboard-events'
    homeSchedule.innerHTML =
      '<header><h2>Tournaments</h2><button class="text-button" data-view="tournaments">All tournaments ' +
      icon('arrow') +
      '</button></header>'
    if (homeFallback) homeFallback.replaceWith(homeSchedule)
    else bottom.prepend(homeSchedule)
  }
  homeSchedule.replaceChildren(homeSchedule.querySelector('header'), ...buttons)
}
