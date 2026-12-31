function competitionSwitch(active) {
  const { cash, xp, tournaments } = game.sourceLinks
  const items =
    directory || collection
      ? [
          ['challenges', 'Cash matches', 'Head-to-head matches', 'cross'],
          ['ladders', 'XP matches', 'Ladder points', 'shield'],
          ['tournaments', 'Tournaments', 'Scheduled brackets', 'trophy'],
        ]
      : [
          ['arena', 'Arena', 'Free 4v4', 'arena'],
          ['matchfinder', 'Matchfinder', 'Head-to-head', 'cross'],
          ['tournaments', 'Tournaments', 'Scheduled brackets', 'trophy'],
        ].filter(([id]) =>
          id === 'arena'
            ? game.id === 'mw4'
            : id === 'matchfinder'
              ? cash.length || xp.length
              : tournaments.length,
        )
  if (items.length < 2) return
  const nav = document.createElement('nav')
  nav.className = 'competition-switch' + (items.length === 2 ? ' tv-pair' : '')
  nav.setAttribute('aria-label', 'Competition type')
  nav.innerHTML = items
    .map(
      ([id, name, detail, symbol]) =>
        `<button data-view="${id}" class="competition-choice ${id === active ? 'selected' : ''}" aria-label="${name}" ${id === active ? 'aria-current="page"' : ''}>${icon(symbol)}<span><strong>${name}</strong><small>${detail}</small></span>${id === active ? '<span class="competition-selected"></span>' : ''}</button>`,
    )
    .join('')
  const wrap = document.createElement('div')
  wrap.className = 'experience-play-nav'
  wrap.append(nav)
  $('#workspace').prepend(wrap)
}
function browseHeading(main, title, index, events = false) {
  const heading = document.createElement('div')
  heading.className = 'page-heading'
  heading.innerHTML = '<div><span class="eyebrow"></span><h1 id="workspace-title"></h1></div>'
  const h1 = heading.querySelector('h1')
  h1.textContent = title
  h1.appendChild(document.createElement('span')).className = 'title-dot'
  h1.lastChild.textContent = '.'
  const eyebrow = heading.querySelector('.eyebrow')
  eyebrow.textContent = collection
    ? 'TOURNAMENTS / ALL GAMES'
    : directory
      ? 'Choose a game'
      : game.name.toUpperCase() + ' / ' + (events ? 'SCHEDULED BRACKETS' : 'HEAD-TO-HEAD')
  main.prepend(heading)
  if (directory || collection) return
  const change = document.createElement('button')
  change.className = 'quiet-button'
  change.innerHTML = 'All games ' + icon('arrow')
  change.onclick = () => go(index)
  heading.append(change)
  const banner = document.createElement('section')
  banner.className = 'browse-banner'
  banner.innerHTML =
    '<img alt=""><div><span class="eyebrow"></span><h2></h2><p></p></div><span class="browse-game-tag"></span>'
  banner.querySelector('img').src = artFor(game)
  banner.querySelector('h2').textContent = game.name
  const family = banner.querySelector('.eyebrow')
  if (game.familyId === 'call-of-duty') family.textContent = 'Call of Duty'
  else family.remove()
  if (events) banner.querySelector('p').remove()
  else banner.querySelector('p').textContent = 'Choose your rules. Find your opponent.'
  banner.querySelector('.browse-game-tag').textContent = platform
  // The published design hides the right-hand tag on phones. Keep the
  // selected platform legible above the game name at that breakpoint.
  const mobile = document.createElement('span')
  mobile.className = 'tv-compact-platform eyebrow'
  mobile.textContent = platform
  banner.querySelector('h2').before(mobile)
  heading.after(banner)
}
// Normalize once per schedule update. Keep the original for search and
// hover. A time, prize or restriction moves only when we can represent it.
function describeTournament(row) {
  const size = row.size?.toLowerCase()
  const info = { ...row, size, format: [], conditions: [] }
  let title = row.title.trim().replace(/\s+/g, ' ')
  if ((title.match(/\bplay in our\b/gi) || []).length > 1) return { ...info, headline: title }
  title = title
    .replace(/^play in our\s+/i, '')
    .replace(/\s+join now[!.]*$/i, '')
    .trim()
  const clock =
    /\s+(?:@|at)\s*(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap]m)(?:\s+([ECMP][DS]T|[ECMP]T|UTC|GMT|BST|CEST|CET))?[!.]*$/i.exec(
      title,
    )
  if (clock && !/\b\d{1,2}:\d\d|\b\d{1,2}\s*[ap]m\b/i.test(title.slice(0, clock.index))) {
    info.start ||=
      Number(clock[1]) +
      ':' +
      (clock[2] || '00') +
      ' ' +
      clock[3].toUpperCase() +
      (clock[4] ? ' ' + clock[4].toUpperCase() : '')
    title = title.slice(0, clock.index)
  }
  const offer = /^(\$\d[\d,]*(?:\.\d{2})?)\s+guaranteed\b/i.exec(title)
  if (offer && !info.prize) info.prize = offer[1]
  for (const value of [info.prize, info.entry, row.region, size]) {
    if (!value) continue
    const escaped = value.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&')
    title = title.replace(new RegExp('(^|\\s)' + escaped + '(?=\\s|$)', 'i'), ' ').trim()
  }
  if (info.prize && /^guaranteed\s+/i.test(title)) {
    info.guaranteed = true
    title = title.replace(/^guaranteed\s+/i, '')
  }
  title = title
    .replace(/(?:^|\s)\*([^*]+)\*(?=\s|$)/g, (_, words) => {
      // Preserve unfamiliar qualifications, including game codes and caps.
      info.conditions.push(
        words
          .trim()
          .replace(/^no paid golds in\b/i, 'No paid golds in')
          .replace(/^(NOVICE|AMATEUR|EXPERT)( AMATEUR)?$/, s =>
            s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()),
          ),
      )
      return ' '
    })
    .trim()
  if (/^console only\s+/i.test(title)) {
    info.format.push('Console only')
    title = title.replace(/^console only\s+/i, '')
  }
  const series = /\s+(?:best\s+of\s+|bo\s*)(\d+)[!.]*$/i.exec(title)
  if (series) {
    info.format.push('Best of ' + series[1])
    title = title.slice(0, series.index)
  }
  info.headline =
    title
      .replace(/\b(?:SND|S&D|SEARCH (?:AND|&) DESTROY)\b/gi, 'Search & Destroy')
      .replace(/\s+/g, ' ')
      .trim() || row.title
  return info
}
function directoryGame(row) {
  const [, , system, slug] = row.url.split('/')
  const entry = games.find(g => g.slug === slug)
  const name = entry?.name || row.title
  const label =
    entry?.sourceLinks[catalogKind].find(
      link => new URL(link.url).pathname.split('/')[2] === system,
    )?.platform ||
    row.platform ||
    system
  const alias = entry?.familyId === 'call-of-duty' ? 'cod' : ''
  const terms = [name, row.title, slug, label, entry?.id, alias]
    .join(' ')
    .toLowerCase()
    .replaceAll('-', ' ')
  return { slug, name, label, entry, terms, url: row.url }
}
function showTournaments() {
  const title =
    { free: 'FREE TOURNAMENTS', elite: 'ELITE TOURNAMENTS', throwbacks: 'THROWBACKS' }[
      collection
    ] || { cash: 'CASH MATCHES', xp: 'XP MATCHES', tournaments: 'TOURNAMENTS' }[catalogKind]
  const main = $('#workspace')
  main.innerHTML = `<section class="tournament-discovery"><nav class="tournament-category-strip" aria-label="Tournament categories"></nav>
      <div class="tournament-filter-toolbar"><span class="tournament-filter-label">Filter ${directory ? 'games' : 'events'}</span>
      <label>${directory ? '' : '<span class="tv-event-search-label">Search events</span>'}<input aria-label="${directory ? 'Search games' : 'Search tournaments'}" type="search" placeholder="${directory ? 'Search games' : 'Search events'}"></label>
      ${directory ? '' : '<label>Team size<select id="tournament-size"></select></label><label>Region<select id="tournament-region"></select></label>'}</div>
    </section><div class="tournament-list"></div>`
  main.classList.add('tv-events')
  browseHeading(main, title, '/tournaments', true)
  competitionSwitch({ cash: 'challenges', xp: 'ladders', tournaments: 'tournaments' }[catalogKind])
  const search = main.querySelector('input')
  const list = main.querySelector('.tournament-list')
  const cats = main.querySelector('.tournament-category-strip')
  const scope = collection || directory || 'events:' + game.id + ':' + platform
  const preference = (key, value) => tabChoice(scope + ':' + key, value)
  let systems
  if (directory) {
    main.classList.add('tv-directory')
    list.className = 'tv-games'
    systems = document.createElement('select')
    systems.setAttribute('aria-label', 'Platform')
    systems.onchange = () => {
      preference('platform', systems.value)
      render()
    }
    search.insertAdjacentHTML('beforebegin', icon('search'))
    const count = document.createElement('span')
    count.className = 'tv-count'
    count.setAttribute('role', 'status')
    main.querySelector('.tournament-filter-label').remove()
    search.parentElement.after(systems, count)
  }
  search.maxLength = 80
  search.value = preference('query')
  let rows = [],
    category = 'All events'
  const categories = {
    'All events': () => true,
    'Free entry': r =>
      r.entry ? /^free(?: entry)?$/i.test(r.entry) : /\bfree entry\b/i.test(r.title),
    Elite: r => /\belite\b/i.test(r.title),
    Throwbacks: r => /throwback/i.test(r.title),
    Switcharoo: r => /switcharoo/i.test(r.title),
  }
  if (!directory && !collection && Object.hasOwn(categories, preference('category')))
    category = preference('category')
  const reset = document.createElement('button')
  reset.className = 'text-button'
  reset.textContent = 'Clear filters'
  reset.onclick = () => {
    category = 'All events'
    search.value = ''
    preference('query', '')
    if (directory) {
      systems.value = ''
      preference('platform', '')
    }
    if (!directory) {
      preference('category', '')
      for (const select of main.querySelectorAll('select')) {
        select.value = ''
        preference(select.id, '')
      }
    }
    render()
    search.focus()
  }
  const toolbar = main.querySelector('.tournament-filter-toolbar')
  const resultCount = document.createElement('span')
  if (directory) toolbar.append(reset)
  else {
    resultCount.setAttribute('role', 'status')
    toolbar.querySelector('.tournament-filter-label').replaceChildren(resultCount, reset)
  }
  const outside = [
    ['directory', 'All games', 'tournaments'],
    ['free', 'Free entry', 'free-tournaments'],
    ['elite', 'Elite', 'elite'],
    ['switcharoo', 'Switcharoo', 'switcharoo'],
    ['throwbacks', 'Throwbacks', 'throwbacks'],
  ]
  if (collection || directory === 'directory')
    for (const [id, title, route] of outside) {
      const btn = document.createElement('button')
      btn.textContent = title
      const selected = (collection || directory) === id
      btn.setAttribute('aria-current', selected ? 'page' : 'false')
      if (!selected) btn.onclick = () => go('/' + route)
      cats.append(btn)
    }
  if (!directory && !collection)
    for (const label of Object.keys(categories)) {
      const button = document.createElement('button')
      button.textContent = label
      button.onclick = () => {
        category = label
        preference('category', label)
        render()
      }
      cats.append(button)
    }
  function render() {
    for (const el of cats.children)
      el.setAttribute(
        'aria-pressed',
        String(el.getAttribute('aria-current') === 'page' || el.textContent === category),
      )
    const query = search.value.toLowerCase().trim()
    reset.hidden =
      !query &&
      category === 'All events' &&
      ![...main.querySelectorAll('select')].some(select => select.value)
    reset.style.display = reset.hidden ? 'none' : 'inline-flex'
    list.replaceChildren()
    if (directory) {
      const groups = new Map()
      const words = query.split(/[\s-]+/)
      for (const { slug, name, label, entry, terms, url } of rows) {
        if (systems.value && label !== systems.value) continue
        if (!words.every(word => terms.includes(word))) continue
        let card = groups.get(slug)
        if (!card) {
          card = document.createElement('article')
          card.className = 'tournament-row tv-game'
          card.innerHTML =
            '<div class="tv-cover" aria-hidden="true"></div><h2></h2><div class="tv-options"></div>'
          const cover = card.firstChild
          const fallback = () => {
            cover.innerHTML = icon('monitor')
          }
          if (entry) {
            const img = new Image()
            img.alt = ''
            img.loading = 'lazy'
            img.onerror = fallback
            img.src = artFor(entry)
            cover.append(img)
          } else fallback()
          card.querySelector('h2').textContent = name
          groups.set(slug, card)
          list.append(card)
        }
        const button = document.createElement('button')
        button.innerHTML = '<span></span>' + icon('arrow')
        button.querySelector('span').textContent = label
        button.setAttribute('aria-label', name + ' – ' + label)
        button.onclick = () => go(url)
        card.lastChild.append(button)
      }
      main.querySelector('.tv-count').textContent =
        groups.size + (groups.size === 1 ? ' game' : ' games')
    } else
      for (const row of rows) {
        const item = collection ? games.find(g => g.slug === row.url.split('/')[3]) : game
        const terms = [
          row.title,
          row.headline,
          ...row.format,
          row.size,
          row.region,
          row.entry,
          row.prize,
          row.start,
          row.gameName,
          row.platform,
          item?.name,
        ]
        if (!categories[category](row) || !terms.join(' ').toLowerCase().includes(query)) continue
        if (
          ['size', 'region'].some(
            k => $('#tournament-' + k).value && $('#tournament-' + k).value !== row[k],
          )
        )
          continue
        const node = document.createElement('article')
        node.className = 'tournament-row'
        node.innerHTML = `<div class="tournament-art"><img alt="" loading="lazy"></div><div class="tournament-info"><h2></h2><span class="eyebrow"></span></div><div class="tournament-time"></div><div class="tournament-actions"><button class="tournament-details-cta"><span>View tournament</span><span class="tournament-cta-arrow">${icon('arrow')}</span></button></div>`
        if (item) node.querySelector('img').src = artFor(item)
        else node.querySelector('.tournament-art').remove()
        const metadata = [
          collection ? item?.name || row.gameName : '',
          row.platform,
          row.region,
          row.size,
          ...row.format,
        ].filter(Boolean)
        const heading = node.querySelector('h2')
        heading.title = row.title
        heading.textContent = row.headline
        node.querySelector('.eyebrow').textContent = [...new Set(metadata)].join(' · ')
        if (row.conditions.length) {
          const conditions = document.createElement('span')
          conditions.className = 'tournament-conditions'
          conditions.textContent = row.conditions.join(' · ')
          node.querySelector('.tournament-info').append(conditions)
        }
        if (row.status) {
          const line = document.createElement('div')
          line.className = 'tournament-status-line'
          const tag = line.appendChild(document.createElement('span'))
          tag.className = 'tournament-status'
          tag.dataset.status = /^registration open$/i.test(row.status)
            ? 'registration'
            : /^in progress$/i.test(row.status)
              ? 'live'
              : /^check/i.test(row.status)
                ? 'check-in'
                : 'closed'
          tag.textContent = row.status.slice(0, 1).toUpperCase() + row.status.slice(1).toLowerCase()
          node.querySelector('.tournament-info').prepend(line)
        }
        const when = node.querySelector('.tournament-time')
        const perPlayer = row.perPlayer || /\/\s*player$/i.test(row.entry)
        const entry = row.entry?.replace(/\s*\/\s*player$/i, '').replace(/^free entry$/i, 'Free')
        const facts = {
          ...row,
          entry,
          teams: row.enrolled ? [row.enrolled, row.capacity].filter(Boolean).join(' / ') : '',
        }
        for (const [field, label] of [
          ['start', 'Start time'],
          ['teams', 'Teams signed up'],
          ['entry', perPlayer ? 'Entry / player' : 'Entry'],
          ['prize', row.guaranteed ? 'Guaranteed prize' : 'Prize pool'],
        ]) {
          if (!facts[field]) continue
          const fact = document.createElement('div')
          fact.className = 'tournament-' + field
          fact.appendChild(document.createElement('span')).textContent = label
          fact.appendChild(document.createElement('strong')).textContent = facts[field]
          when.append(fact)
        }
        if (!when.childElementCount) when.remove()
        const details = node.querySelector('button')
        details.setAttribute(
          'aria-label',
          ['View tournament', row.size, row.headline, row.start].filter(Boolean).join(', '),
        )
        details.onclick = () => go(row.url)
        list.append(node)
      }
    const shown = list.childElementCount
    if (!directory) resultCount.textContent = shown + (shown === 1 ? ' event' : ' events')
    if (!shown) {
      const message = document.createElement('p')
      message.textContent = rows.length ? 'No results for these filters.' : 'No listings available.'
      list.append(message)
    }
  }
  search.oninput = () => {
    preference('query', search.value)
    render()
  }
  window.addEventListener('message', event => {
    if (event.origin !== host || event.source !== parent || !Array.isArray(event.data?.rows)) return
    const path = directory
      ? {
          cash: /^\/(wager|cash-matches)\/[\w-]+\/[\w-]+\/?$/,
          xp: /^\/ladder\/[\w-]+\/[\w-]+\/?$/,
          tournaments: /^\/tournament\/[\w-]+\/[\w-]+\/?$/,
        }[catalogKind]
      : /^\/tournament\/[\w-]+\/[\w-]+\/[\w-]+-\d+\/?$/
    rows = event.data.rows.filter(r => typeof r.title === 'string' && path.test(r.url))
    if (directory) {
      rows = rows.map(directoryGame)
      const options = [...new Set(rows.map(row => row.label))].sort()
      const saved = preference('platform')
      systems.replaceChildren(
        new Option('All platforms', ''),
        ...options.map(v => new Option(v, v)),
      )
      if (options.includes(saved)) systems.value = saved
      else if (rows.length) preference('platform', '')
    }
    // CMG mixes 2V2 and 2v2 within a single schedule. Both need to match
    // the same option, including when restoring a previously saved filter.
    if (!directory) rows = rows.map(describeTournament)
    if (!directory)
      for (const key of ['size', 'region']) {
        const select = $('#tournament-' + key)
        const saved = preference(select.id)
        const value = key === 'size' ? saved?.toLowerCase() : saved
        const options = [...new Set(rows.map(r => r[key]).filter(Boolean))].sort()
        select.replaceChildren(
          new Option(key === 'size' ? 'All sizes' : 'All regions', ''),
          ...options.map(v => new Option(v, v)),
        )
        if (options.includes(value)) select.value = value
        else if (rows.length) preference(select.id, '')
        select.onchange = () => {
          preference(select.id, select.value)
          render()
        }
      }
    render()
  })
}
