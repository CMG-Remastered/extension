// CMG renders matches and rules on the server, standings after Vue mounts.
function tvArenaSections() {
  const root = document.querySelector(
    '.skill-play-page:has(> .game-nav a[href^="/cmg-arena/call-of-duty-modern-warfare-4"])',
  )
  if (
    !root ||
    root.hasAttribute('v-cloak') ||
    !root.querySelector('.game-nav [aria-current="page"]')
  )
    return null
  const main = root.querySelector(':scope > main.skill-play-ad-content')
  if (
    !main?.querySelector('.tall-header h1') ||
    !main.matches(
      '.skill-play-matches-content,.skill-play-ranking-content,.skill-play-ranks-content,.skill-play-rules-content',
    )
  )
    return null

  const rules = main.matches('.skill-play-rules-content')
  if (rules && location.hash === '#tv-lobby-settings') {
    const matches = [
      ...main.querySelectorAll('.skill-play-rules-section details.skill-play-rule[id] > summary'),
    ].filter(el => tvLobbyTopic(el.textContent))
    const id = matches.length === 1 && matches[0].parentElement.id
    // An ambiguous or renamed topic should still open the full rulebook.
    history.replaceState(
      history.state,
      '',
      location.pathname + location.search + (/^rule-[\w-]+$/.test(id) ? '#' + id : ''),
    )
  }
  const reader = rules ? tvRulesReader(main, 'arena') : null
  const rankings = main.matches('.skill-play-ranking-content') ? tvSeasonBadges(main) : null
  const maps = main.matches('.skill-play-matches-content') ? tvMapRecords(main) : null
  return {
    root,
    destroy() {
      reader?.()
      rankings?.()
      maps?.remove()
    },
  }
}

// This is one server-rendered history page, not a season or career record.
// Read the live table in place so no extra match rooms or pages are fetched.
function tvMapRecords(main) {
  const table = main.querySelector('.skill-play-matches-table table')
  if (!table) return
  let rows
  try {
    rows = tvArenaRows(table)
  } catch {
    return
  }
  const maps = new Map()
  let count = 0
  for (const match of rows) {
    if (
      !tvArenaOutcome(match) ||
      !match.map ||
      /^(?:[-–—]+|n\/a|unknown|tbd|to be decided)$/i.test(match.map)
    )
      continue
    const key = match.map.toLowerCase()
    if (!maps.has(key)) maps.set(key, [])
    maps.get(key).push(match)
    count++
  }
  if (!count) return
  const records = document.createElement('details')
  records.className = 'tv-map-records'
  records.innerHTML =
    '<summary><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16"/></svg>Records by map<small></small></summary>'
  records.querySelector('small').textContent =
    count + (count === 1 ? ' result' : ' results') + ' on this page'
  for (const matches of [...maps.values()].sort((a, b) => b.length - a.length)) {
    const map = matches[0].map
    const row = document.createElement('div')
    row.appendChild(document.createElement('b')).textContent = map
    row.append(tvArenaForm(matches, 'Matches on ' + map))
    records.append(row)
  }
  main.querySelector('.tall-header').after(records)
  return records
}

// The season table loads in batches. Expose CMG's own division names beside
// each emblem without guessing the tier from a rating or a filename.
function tvSeasonBadges(main) {
  const selector = '.skill-play-skill-level .arena-rank-badge__icon'
  function label(img) {
    const badge = img.closest('.arena-rank-badge')
    if (!badge) return
    const name = img.alt?.trim()
    if (name && !badge.textContent.trim()) badge.dataset.tvTier = name
    else delete badge.dataset.tvTier
  }
  function scan(node) {
    if (node.nodeType !== 1) return
    if (node.matches(selector)) label(node)
    else node.querySelectorAll(selector).forEach(label)
  }
  scan(main)
  const updates = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') scan(record.target)
      else record.addedNodes.forEach(scan)
    }
  })
  updates.observe(main, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['alt'],
  })
  return () => {
    updates.disconnect()
    main.querySelectorAll('[data-tv-tier]').forEach(el => delete el.dataset.tvTier)
  }
}
