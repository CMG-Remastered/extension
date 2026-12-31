function tvTournamentReturn(path) {
  if (!document.referrer) return path
  const from = new URL(document.referrer)
  if (from.origin !== location.origin || from.pathname.replace(/\/$/, '') !== path) return path
  const selections = from.searchParams.getAll('region')
  if (selections.length !== 1) return path
  const region = selections[0]
  const codes = region.split(',')
  if (
    new Set(codes).size !== codes.length ||
    codes.some(code => !['global', 'na_eu', 'na', 'eu', 'latam'].includes(code))
  )
    return path
  return path + '?' + new URLSearchParams({ region })
}

// Each tournament format has its own scroll position and CMG loads more
// teams inside that list. Keep the original scrolling nodes and team links.
function tvGameRankings() {
  const root = document.querySelector('#tournament-leaderboards-vue:not([v-cloak])')
  const back = root?.querySelector('a.leaderboards-back-button[href]')
  const listing = location.pathname.replace(/\/leaderboards\/?$/, '')
  if (back?.origin !== location.origin || back.pathname.replace(/\/$/, '') !== listing) return null
  const grid = root.querySelector('.tournament-leaderboards-items-container')
  const boxes = [...(grid?.querySelectorAll('.leaderboards-box') || [])]
  const name = grid?.querySelector('.game-name')?.textContent.trim()
  if (!name || !boxes.length || grid.querySelector('[v-for]')) return null
  const formats = boxes.map(box => ({
    title: box.querySelector('.leaderboards-type')?.textContent.trim(),
    list: box.querySelector('.tournaments-leaderboards-wrapper'),
  }))
  if (formats.some(({ title, list }) => !title || !list)) return null
  const original = back.getAttribute('href')
  const target = tvTournamentReturn(listing)
  if (target !== listing && !back.search && !back.hash) back.href = target
  const heading = document.createElement('h1')
  heading.className = 'tv-game-rankings'
  heading.textContent = name
  grid.before(heading)
  const added = []
  for (const { title, list } of formats) {
    for (const [attr, value] of [
      ['role', 'region'],
      ['aria-label', title],
      ['tabindex', '0'],
    ]) {
      if (list.hasAttribute(attr)) continue
      list.setAttribute(attr, value)
      added.push([list, attr])
    }
  }
  const updated = back.getAttribute('href')
  return {
    root,
    destroy() {
      heading.remove()
      if (updated !== original && back.getAttribute('href') === updated)
        back.setAttribute('href', original)
      for (const [list, attr] of added) list.removeAttribute(attr)
    },
  }
}

// CMG owns the filters, period tabs, player links and order of the results.
function tvRankings() {
  const root = document.querySelector('#leaderboards-vue')
  const filters = root?.querySelectorAll('.leaderboards-filter select')
  const table = root?.querySelector('.mdl-table-leaderboards')
  if (
    filters?.length !== 3 ||
    [...filters].some(el => el.hasAttribute('v-model')) ||
    !table ||
    !root.querySelector('.leaderboards-tab')
  )
    return null

  const labels = ['Rank by', 'Platform', 'Game']
  const added = []
  filters.forEach((select, index) => {
    if (!select.hasAttribute('aria-label') && !select.hasAttribute('aria-labelledby')) {
      select.setAttribute('aria-label', labels[index])
      added.push(select)
    }
  })

  const heading = document.createElement('div')
  heading.className = 'tv-ranking-intro'
  heading.innerHTML = '<h1>RANKINGS<span>.</span></h1>'
  const search = document.createElement('label')
  search.className = 'tv-ranking-search'
  search.innerHTML = `<svg aria-hidden="true" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
    <input type="search" placeholder="Filter standings" aria-label="Search loaded players" autocomplete="off">`
  const toggle = document.createElement('label')
  toggle.className = 'tv-ranking-toggle'
  toggle.innerHTML = '<input type="checkbox"> Show all stats'
  const status = document.createElement('p')
  status.className = 'tv-ranking-status'
  status.setAttribute('role', 'status')
  const find = document.createElement('button')
  find.type = 'button'
  find.className = 'tv-ranking-find'
  find.textContent = 'Search all CMG players'
  root.prepend(heading, search, toggle, status)

  const query = search.querySelector('input')
  const expanded = toggle.querySelector('input')
  const currentText = el => el.selectedOptions[0]?.textContent.trim()
  function avatarState(img) {
    if (!img?.matches('.leaderboards-member-avatar')) return
    img.toggleAttribute('data-tv-fallback', !img.naturalWidth)
  }
  const avatarChanged = event => avatarState(event.target)
  for (const event of ['load', 'error']) table.addEventListener(event, avatarChanged, true)

  function syncPersonalScores() {
    for (const value of root.querySelectorAll(
      '.my-rank-block td:first-child > span:first-child,.my-rank-block .rank-value',
    )) {
      const text = value.textContent.trim()
      if (!value.children.length && /^[$]?\d{4,}(?:\.\d+)?$/.test(text)) {
        value.dataset.tvFormatted = text.replace(/\B(?=(\d{3})+(?:\.|$))/g, ',')
      } else delete value.dataset.tvFormatted
    }
  }
  function sync() {
    syncPersonalScores()
    const period = root.querySelector('.leaderboards-tab.is-active')?.textContent.trim()
    const details = [currentText(filters[2]), currentText(filters[1]), period]
      .filter(Boolean)
      .join(' / ')
    const term = query.value.trim().toLowerCase()
    const leaders = []
    let visible = 0
    for (const row of root.querySelectorAll('.mdl-table-leaderboards tbody tr')) {
      const player = row.cells[1]
      row.removeAttribute('data-tv-place')
      const link = player?.querySelector('a')
      if (!link) continue
      // A server-rendered Vue placeholder is not a ranking.
      const pending = link.textContent.includes('<%')
      row.toggleAttribute('data-tv-pending', pending)
      if (pending) continue
      const rank = row.querySelector('.member-rank-mobile')
      rank?.toggleAttribute('data-tv-pad', /^[1-9]$/.test(rank.textContent.trim()))
      player.dataset.tvInitial = Array.from(link.textContent.trim())[0] || ''
      player.dataset.tvStanding = details
      avatarState(player.querySelector('.leaderboards-member-avatar'))
      const match = link.textContent.trim().toLowerCase().includes(term)
      row.toggleAttribute('data-tv-unmatched', !match)
      if (match) visible++
      const place = rank?.textContent.trim()
      const score = row.querySelector('td.mark-filter') || row.cells[2]
      // Format the displayed metric without changing CMG's raw text for Vue or screen readers.
      for (const old of row.querySelectorAll('[data-tv-score]'))
        if (old !== score) old.removeAttribute('data-tv-score')
      if (score) {
        const value = score.textContent.trim()
        if (!score.children.length && /^[$]?\d{4,}(?:\.\d+)?$/.test(value)) {
          score.dataset.tvScore = value.replace(/\B(?=(\d{3})+(?:\.|$))/g, ',')
        } else score.removeAttribute('data-tv-score')
      }
      if (/^[123]$/.test(place)) {
        if (score?.textContent.trim() && !score.textContent.includes('<%')) {
          const column = table.tHead?.rows[0]?.cells[score.cellIndex]
          const label = (column?.querySelector('span') || column)?.textContent.trim()
          score.dataset.tvMetric = label || currentText(filters[0]) || ''
          leaders.push({ row, place })
        }
      }
    }
    // Never promote the first rows of a search, a tie, or a partial response.
    // The native rows stay in the table, with their links and badges intact.
    if (!term && leaders.length === 3 && new Set(leaders.map(item => item.place)).size === 3) {
      for (const { row, place } of leaders) row.dataset.tvPlace = place
    }
    if (term && !visible) {
      if (!status.contains(find)) status.replaceChildren('No matches in these standings.', find)
    } else if (status.childNodes.length) status.replaceChildren()
  }
  const personal = new MutationObserver(syncPersonalScores)
  personal.observe(root, { childList: true, subtree: true, characterData: true })
  const observer = new MutationObserver(sync)
  observer.observe(table.parentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributeFilter: ['class'],
  })
  for (const tab of root.querySelectorAll('.leaderboards-tab'))
    observer.observe(tab, { attributes: true, attributeFilter: ['class'] })
  for (const select of filters) select.addEventListener('change', sync)
  query.oninput = sync
  expanded.onchange = () => root.toggleAttribute('data-tv-all-stats', expanded.checked)
  sync()
  return {
    root,
    destroy() {
      observer.disconnect()
      personal.disconnect()
      for (const event of ['load', 'error']) table.removeEventListener(event, avatarChanged, true)
      for (const select of filters) select.removeEventListener('change', sync)
      for (const select of added) select.removeAttribute('aria-label')
      for (const el of [heading, search, toggle, status]) el.remove()
      root.removeAttribute('data-tv-all-stats')
      for (const el of root.querySelectorAll('[data-tv-unmatched]'))
        el.removeAttribute('data-tv-unmatched')
      for (const attr of [
        'data-tv-formatted',
        'data-tv-standing',
        'data-tv-initial',
        'data-tv-pad',
        'data-tv-pending',
        'data-tv-place',
        'data-tv-metric',
        'data-tv-score',
        'data-tv-fallback',
      ]) {
        for (const el of root.querySelectorAll('[' + attr + ']')) el.removeAttribute(attr)
      }
    },
  }
}
