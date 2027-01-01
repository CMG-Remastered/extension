function showBoard() {
  const xp = available.has('ladder')
  const main = $('#workspace')
  main.innerHTML = `<section class="tv-matches">
    <div class="browse-toolbar">
      <div class="filter-tabs" role="group" aria-label="Team size"></div>
      <label class="tv-find">${icon('search')}<input type="search" aria-label="Search matches" placeholder="Mode, region or entry" maxlength="80"></label>
    </div>
    <div class="tv-no-results" hidden><p role="status">No matches fit these filters.</p><button class="quiet-button">Clear filters</button></div>
    <section class="list-section match-list match-offer-list" aria-label="Available matches"></section>
    <nav class="tv-list-pages" aria-label="Match pages" hidden>
      <button class="quiet-button" data-page="prev">Previous</button><span role="status"></span>
      <button class="quiet-button" data-page="next">Next</button>
    </nav>
  </section>`
  const pages = main.querySelector('.tv-list-pages')
  pages.onclick = event => {
    const button = event.target.closest('[data-page]')
    if (button && !button.disabled) send({ page: button.dataset.page })
  }
  browseHeading(main, 'MATCHFINDER', xp ? '/ladders' : '/challenges')
  const banner = main.querySelector('.browse-banner')
  const family = banner.querySelector('.eyebrow:not(.tv-compact-platform)')
  if (family && platform === 'Cross-Platform') {
    banner.querySelector('.tv-compact-platform').remove()
    family.classList.add('tv-board-family')
  }
  const context = document.createElement('section')
  context.className = 'team-context-bar tv-board-context'
  context.setAttribute('aria-label', 'Matchfinder preferences')
  context.innerHTML = `<div class="ladder-switch" role="group" aria-label="Matchfinder ladder">
    <button data-kind="cash">Cash matches</button><button data-kind="xp">XP matches</button></div>
    <button class="team-context-select" aria-haspopup="dialog">
      <span class="team-badge team-game-art" aria-hidden="true"><img alt=""><span class="team-game-abbr"></span></span>
      <span><small>CHOOSE FORMAT</small><strong></strong><em></em></span><span class="tv-format-compact"></span>${icon('down')}</button>`
  const heading = main.querySelector('.page-heading')
  heading.classList.add('tv-board-heading')
  heading.querySelector('.eyebrow').textContent = game.name + ' · ' + platform
  heading.prepend(banner.querySelector('img').cloneNode())
  banner.after(context)
  const chooser = context.querySelector('.team-context-select')
  chooser.querySelector('img').src = artFor(game)
  chooser.querySelector('.team-game-abbr').textContent =
    game.id === 'mw4'
      ? 'MW4'
      : game.name
          .split(' ')
          .map(word => word[0])
          .join('')
          .slice(0, 5)
          .toUpperCase()
  const mode = xp ? 'xp' : 'cash'
  for (const button of context.querySelectorAll('[data-kind]')) {
    const kind = button.dataset.kind
    button.disabled = !game.sourceLinks[kind].length
    button.setAttribute('aria-pressed', String(kind === mode))
    button.classList.toggle('selected', kind === mode)
    button.onclick = () => {
      if (kind !== mode) chooseDestination(game, kind)
    }
  }
  const action = main.querySelector('.page-heading button')
  const rules = document.createElement('a')
  rules.className = 'tv-board-rules'
  rules.target = '_blank'
  rules.rel = 'noopener'
  rules.innerHTML = icon('shield') + 'Settings &amp; rules'
  // Leave this verified same-site link to the browser, including middle-click.
  rules.onclick = e => e.stopPropagation()
  const originalAction = action.innerHTML
  const changeGame = action.onclick
  function createAction(enabled) {
    if (action.dataset.create === String(enabled)) return
    action.dataset.create = String(enabled)
    action.innerHTML = enabled ? icon('plus') + 'Create match' : originalAction
    action.onclick = enabled ? () => send({ panel: 'create' }) : changeGame
  }
  const list = main.querySelector('.match-offer-list')
  const cardsById = new Map()
  const sizes = main.querySelector('.filter-tabs')
  const key = game.id + ':' + platform + ':' + (xp ? 'xp' : 'cash')
  const search = main.querySelector('.tv-find input')
  const empty = main.querySelector('.tv-no-results')
  let selected = tabChoice(key + '-size') || 'All',
    current = []
  search.value = tabChoice(key + '-query')
  search.oninput = () => {
    tabChoice(key + '-query', search.value)
    filter()
  }
  empty.querySelector('button').onclick = () => {
    selected = 'All'
    tabChoice(key + '-size', '')
    search.value = ''
    search.oninput()
    search.focus()
  }
  const group = size =>
    parseInt(size, 10) === 1 ? 'Solo' : parseInt(size, 10) === 2 ? 'Duo' : 'Squads'
  const labels = ['All', 'Solo', 'Duo', 'Squads']
  const formatNames = { All: 'All formats', Solo: 'Singles', Duo: 'Doubles', Squads: 'Squads' }
  const formatName = size =>
    formatNames[size] || (size === '3v3' ? 'Trios' : formatNames[group(size)])
  // Draw each side from the centre out. The visor and shoulder cutouts stay
  // transparent on both themes. Use the ladder marks for unrestricted sizes.
  function formation(size) {
    const count = Number(/^(\d+)v\1$/i.exec(size)?.[1]) || { Solo: 1, Duo: 2 }[size]
    let side = ''
    if (count && count <= 5) {
      for (let i = count - 1; i >= 0; i--) {
        const step = count === 5 ? 10 : 13
        side +=
          '<g transform="translate(' +
          -i * step +
          ' 0)" opacity="' +
          (1 - i * 0.13) +
          '">' +
          '<path d="M-18 10V8a6 6 0 0 1 12 0l1 1-9 1v2l7-1-.5 3-3 2h-4z"/>' +
          '<path d="M-18 10V8a6 6 0 0 1 6-6l-2 8v2l2 4h-2.5z" fill="#081927" opacity=".28"/>' +
          '<path d="M-16 17l4 3 4-3 5 3 1 5h-20l1-5z" stroke="var(--row)" stroke-width="2" paint-order="stroke"/>' +
          '<path d="M-16 17l4 3v5h-10l1-5z" fill="#081927" opacity=".23"/></g>'
      }
    } else {
      side =
        '<path d="M-39 5h7l-6 17h-7z" opacity=".45"/><path d="M-28 5h7l-6 17h-7z" opacity=".7"/><path d="M-17 5h7l-6 17h-7z"/>'
    }
    return (
      '<svg class="tv-formation" aria-hidden="true" focusable="false" viewBox="-72 0 144 28">' +
      '<g class="tv-formation-side" transform="translate(-8 0)">' +
      side +
      '</g>' +
      '<g class="tv-formation-side" transform="translate(8 0) scale(-1 1)">' +
      side +
      '</g>' +
      '<path d="M4 3l-8 22" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
    )
  }
  function choose(label) {
    selected = label
    tabChoice(key + '-size', label)
    filter()
  }
  for (const label of labels) {
    const button = document.createElement('button')
    button.textContent = label
    button.dataset.filter = label
    if (label === 'Solo' || label === 'Duo')
      button.setAttribute('aria-label', label + (label === 'Solo' ? ' · 1v1' : ' · 2v2'))
    button.onclick = () => choose(label)
    sizes.append(button)
  }
  chooser.onclick = () => {
    const picker = choiceDialog(
      game.name + ' · ' + (xp ? 'XP' : 'Cash') + ' matches',
      'Choose format',
    )
    picker.classList.add('tv-format-picker')
    const art = document.createElement('img')
    art.alt = ''
    art.src = artFor(game)
    picker.querySelector('header').prepend(art)
    const list = document.createElement('div')
    list.className = 'tv-format-options'
    picker.append(list)
    const exact = [...new Set(current.map(row => row.size).filter(Boolean))].sort(
      (a, b) => parseInt(a) - parseInt(b),
    )
    const choices = exact.length ? ['All', ...exact] : [...labels]
    // The board's Squads tab can cover several exact sizes. Don't mark one
    // of them as selected unless it actually represents the whole filter.
    let active = selected
    if (!choices.includes(selected)) {
      const members = exact.filter(size => group(size) === selected)
      if (members.length === 1) active = members[0]
      else
        choices.splice(members.length ? choices.indexOf(members[0]) : choices.length, 0, selected)
    }
    for (const label of choices) {
      const option = document.createElement('button')
      option.className = 'tv-format-option'
      option.setAttribute('aria-pressed', String(label === active))
      option.autofocus = label === active
      option.innerHTML =
        '<strong></strong><span></span>' +
        formation(label) +
        '<i aria-hidden="true">' +
        icon('check') +
        '</i>'
      option.querySelector('strong').textContent =
        label === 'Squads' && exact.length ? 'All squads' : formatNames[label] || label
      option.querySelector('span').textContent = labels.includes(label) ? '' : formatName(label)
      option.onclick = () => {
        picker.close()
        choose(label)
      }
      list.append(option)
    }
    list.onkeydown = event => {
      const options = [...list.children]
      const i = options.indexOf(event.target)
      const next = {
        ArrowDown: (i + 1) % options.length,
        ArrowUp: (i + options.length - 1) % options.length,
        Home: 0,
        End: options.length - 1,
      }[event.key]
      if (!Number.isInteger(next) || event.altKey || event.metaKey || event.ctrlKey) return
      event.preventDefault()
      options[next].focus()
    }
    showChoices(picker, true)
  }
  function filter() {
    const tab = labels.includes(selected) ? selected : group(selected)
    for (const button of sizes.children) {
      const active = button.dataset.filter === tab
      button.setAttribute('aria-pressed', String(active))
      button.classList.toggle('selected', active)
    }
    chooser.querySelector('.tv-format-compact').textContent =
      selected === 'All' ? 'Format' : formatNames[selected] || selected
    chooser.querySelector('strong').textContent =
      formatNames[selected] || selected + ' · ' + formatName(selected)
    chooser.querySelector('em').textContent = [
      game.name,
      xp ? 'XP Matches' : 'Cash Matches',
      formatNames[selected] || selected,
    ].join(' · ')
    const terms = search.value.trim().toLowerCase().split(/\s+/)
    let count = 0
    for (const row of current) {
      const node = cardsById.get(row.id)
      const text = (
        row.region +
        ' ' +
        node.textContent +
        ' ' +
        [row.mode, row.entry, row.skill, row.series, row.start, row.support].join(' ')
      ).toLowerCase()
      const visible =
        (selected === 'All' || row.size === selected || group(row.size) === selected) &&
        terms.every(term => text.includes(term))
      node.style.display = visible ? '' : 'none'
      if (visible) count++
    }
    empty.hidden = !current.length || count > 0
  }
  function card(row) {
    const node = document.createElement('article')
    node.className = 'match-offer ' + (xp ? 'is-xp' : 'is-cash')
    node.innerHTML = `<div class="match-offer-details"><header class="match-offer-heading">
      <div class="match-offer-heading-meta"><span class="match-offer-format"></span><span class="available"><i class="status-dot"></i><span></span> <small title="Estimated start in your local time"></small></span></div>
      <h2></h2></header><p class="match-offer-context"></p>
      <ul class="match-offer-rules" aria-label="Match rules"><li>${icon('shield')}<span></span></li><li>${icon(/^live/i.test(row.support) ? 'chat' : 'help')}<span></span></li></ul></div>
      <footer><div class="match-offer-reward"><span class="match-offer-price-label"></span><strong></strong></div>
      <div class="match-offer-actions"><button class="quiet-button">View match ${icon('arrow')}</button></div></footer>`
    const set = (selector, text) => node.querySelector(selector).append(text)
    set('.match-offer-format', row.size + ' · ' + row.series)
    set('h2', row.mode)
    set(
      '.match-offer-context',
      { WORLDWIDE: 'Worldwide', NA: 'North America', EU: 'Europe' }[row.region] || row.region,
    )
    node.querySelector('.match-offer-context').insertAdjacentHTML('beforeend', ' <span>·</span> ')
    set('.match-offer-context', row.skill)
    set('.match-offer-rules li:first-child span', platform)
    set('.match-offer-rules li:last-child span', row.support)
    set('.match-offer-price-label', xp ? 'XP ladder' : 'Entry')
    set('strong', xp ? 'Free' : row.entry)
    const review = node.querySelector('button')
    review.setAttribute(
      'aria-label',
      ['View match', row.size, row.mode, xp ? 'Free XP match' : row.entry, row.region].join(', '),
    )
    review.onclick = () => send({ review: row.id })
    return node
  }
  window.addEventListener('message', event => {
    if (event.source !== parent || event.origin !== host || !Array.isArray(event.data?.rows)) return
    createAction(!!event.data.canCreate)
    if (/^\/ladder\/[\w-]+\/[\w-]+\/rules\/?$/.test(event.data.rules)) {
      rules.href = host + event.data.rules
      if (!rules.isConnected) action.before(rules)
    } else rules.remove()
    const rows = event.data.rows
    const pager = event.data.pager
    pages.hidden = !pager
    if (pager) {
      pages.querySelector('span').textContent = pager.label || ''
      for (const button of pages.querySelectorAll('button'))
        button.disabled = !pager[button.dataset.page]
    }
    const keep = new Set(rows.map(r => r.id))
    for (const [id, node] of cardsById)
      if (!keep.has(id)) {
        node.remove()
        cardsById.delete(id)
      }
    list.querySelector('[data-empty]')?.remove()
    if (!rows.length)
      list.innerHTML = '<div data-empty><h2 role="status">No matches to show</h2></div>'
    rows.forEach((row, i) => {
      if (!cardsById.has(row.id)) cardsById.set(row.id, card(row))
      const node = cardsById.get(row.id)
      const stamp = node.querySelector('.available')
      if (stamp.dataset.start !== row.start) {
        stamp.dataset.start = row.start
        stamp.querySelector('span').textContent = row.countdown
          ? 'Starts in ' + row.countdown.label
          : row.start
        stamp.querySelector('small').textContent = row.countdown?.local
          ? '(' + row.countdown.local + ')'
          : ''
      }
      if (list.children[i] !== node) list.insertBefore(node, list.children[i] || null)
    })
    current = rows
    if (
      rows.length &&
      selected !== 'All' &&
      !rows.some(row => row.size === selected || group(row.size) === selected)
    ) {
      selected = 'All'
      tabChoice(key + '-size', '')
    }
    filter()
  })
}
