function gameModes(item) {
  return [
    item.id === 'mw4' && 'Arena',
    item.sourceLinks.cash.length && 'Cash',
    item.sourceLinks.xp.length && 'XP',
    item.sourceLinks.tournaments.length && 'Tournaments',
  ]
    .filter(Boolean)
    .join(' · ')
}

// Search the same destinations the extension can open. Keep private account
// controls in CMG's document and send only the existing panel commands.
let playerSearchKey = 0
function openSearch(more = false, initialQuery = '') {
  if ($('dialog[open]') || overlay.childElementCount) return
  const dialog = document.createElement('dialog')
  dialog.className = more ? 'tv-search tv-menu' : 'tv-search'
  dialog.setAttribute('aria-labelledby', 'tv-search-heading')
  dialog.innerHTML = `<header><h2 id="tv-search-heading">${more ? 'More' : 'Search CMG'}</h2>
      ${more ? '' : '<button type="button" class="tv-players-only" aria-pressed="false" title="Search players only"><span aria-hidden="true">@</span> Players</button>'}
      <button type="button" aria-label="Close">×</button></header>
    <input id="game-search" type="search" autocomplete="off" aria-label="Search players, games, teams and pages" aria-description="Start with @ to search players only." placeholder="Games, teams, pages or @player">
    <div class="tv-results" aria-label="Search results"></div>`
  const close = dialog.querySelector('[aria-label=Close]')
  const scope = dialog.querySelector('.tv-players-only')
  const input = dialog.querySelector('input')
  const results = dialog.querySelector('.tv-results')
  const entries = []
  const add = (group, label, run, aliases = '', item = null, symbol = '', detail = '') =>
    entries.push({ group, label, run, aliases, item, symbol, detail })
  function page(label, url, aliases = '') {
    add('Pages', label, () => go(url), aliases)
  }
  if (more) {
    if (account.account)
      add('Account', 'My account', () => send({ panel: 'account' }), 'profile', null, 'people')
    if (account.balance)
      add('Account', 'Wallet', () => send({ panel: 'wallet' }), 'balance', null, 'chart')
    if (account.notifications)
      add(
        'Account',
        'Notifications',
        () => send({ panel: 'notifications' }),
        'inbox',
        null,
        'bell',
        account.unread,
      )
    if (account.chat)
      add(
        'Account',
        'Game chat',
        () => send({ panel: 'chat' }),
        'friends messages',
        null,
        'chat',
        account.chats,
      )
    if (account.login) add('Account', 'Sign in', () => go(account.login), 'login', null, 'people')
    if (account.register)
      add('Account', 'Join free', () => go(account.register), 'register', null, 'people')
    add('Games', 'Choose game', openPicker, 'library', null, 'monitor', game.name)
  }
  page('Rankings', '/leaderboards', 'leaderboards')
  page('Arena', '/cmg-arena/call-of-duty-modern-warfare-4', 'party queue mw4')
  add('Pages', 'Matchfinder', () => chooseDestination(game, 'matchfinder'), 'cash xp')
  page('Tournaments', '/tournaments', 'game directory brackets')
  if (account.matches) {
    page('My matches', '/my-matches', 'scheduled tournaments')
    page(
      'Arena history',
      '/cmg-arena/call-of-duty-modern-warfare-4/matches',
      'arena matches mw4 results completed',
    )
  }
  if (account.teams || teams.length) add('Pages', 'My teams', showTeams, 'roster')
  if (account.invites) page('Team invitations', '/team-manage#invites')
  for (const [path, label] of [
    ['account-manage', 'Account settings'],
    ['calling-cards', 'Calling cards'],
    ['challenges', 'Cash matches'],
    ['ladders', 'XP matches'],
    ['free-tournaments', 'Free tournaments'],
    ['elite', 'Elite'],
    ['throwbacks', 'Throwbacks'],
    ['tickets', 'Support tickets'],
    ['faq', 'Help and FAQ'],
    ['articles', 'News'],
    ['contact', 'Contact CMG'],
    ['about', 'About CMG'],
    ['store', 'Store'],
  ]) {
    if (available.has(path)) page(label, '/' + path)
  }
  add(
    'Appearance',
    'Display settings',
    openDisplay,
    'compact density privacy motion reduce hide balances streamer mode',
    null,
    'monitor',
  )
  add(
    'Appearance',
    document.documentElement.dataset.theme === 'light'
      ? 'Switch to dark mode'
      : 'Switch to light mode',
    changeTheme,
    'theme',
  )
  for (const team of teams) add('Teams', team.name, () => go(team.path))
  for (const item of games)
    add('Games', item.name, () => select(item), item.slug + ' ' + item.id, item)
  let all = more,
    timer,
    pending = 0,
    openBest = false,
    exactLocal = false,
    query = ''
  const people = document.createElement('section')
  people.className = 'tv-player-results'
  people.setAttribute('aria-label', 'Players')
  const status = document.createElement('p')
  status.setAttribute('role', 'status')
  function startLookup() {
    clearTimeout(timer)
    timer = null
    send({ playerSearch: { query, key: pending } })
  }
  function stopLookup() {
    clearTimeout(timer)
    if (pending && !timer) send({ playerSearch: { key: pending, query: '' } })
    timer = null
    pending = 0
    openBest = false
  }
  function showPlayers(event) {
    if (event.source !== parent || event.origin !== host || !dialog.open || !pending) return
    const result = event.data?.playerResults
    if (result?.key !== pending || !Array.isArray(result.players)) return
    pending = 0
    if (result.failed) {
      status.textContent = 'Couldn’t load players.'
      const retry = button('Try again', () => {
        input.focus()
        update()
      })
      retry.className = 'tv-search-retry'
      people.append(retry)
    } else if (!result.players.length) {
      status.textContent = 'No players found.'
    } else {
      status.remove()
      for (const member of result.players) {
        if (!/^\/profile\/\d+\/[\w.%~-]+\/?$/.test(member.path)) continue
        const row = button(member.name, () => {
          dialog.close()
          go(member.path)
        })
        row.dataset.tvPlayer = member.id
        const avatar = document.createElement('i')
        avatar.setAttribute('aria-hidden', 'true')
        const parts = member.name.split(/(?<=[a-z])(?=[A-Z])|[\s._-]+/).filter(Boolean)
        const letters =
          parts.length > 1
            ? Array.from(parts[0])[0] + Array.from(parts.at(-1))[0]
            : Array.from(member.name).slice(0, 2).join('')
        avatar.textContent = letters.toUpperCase()
        const id = document.createElement('small')
        id.textContent = 'CMG #' + member.id
        row.querySelector('span').append(id)
        row.prepend(avatar)
        people.append(row)
      }
      // A username can be a substring of a game or destination. Keep an
      // exact player visible without reordering a list in keyboard use.
      if (
        document.activeElement === input &&
        !exactLocal &&
        result.players[0].name.toLowerCase() === query.toLowerCase()
      ) {
        if (results.firstElementChild !== people) results.prepend(people)
        results.scrollTop = 0
      }
    }
    // Use the same first row as a later Enter, after any exact player
    // has moved above partial page matches. Never auto-activate Retry.
    if (openBest && !result.failed && document.activeElement === input)
      results.querySelector('button')?.click()
    openBest = false
  }
  window.addEventListener('message', showPlayers)
  function update() {
    stopLookup()
    const value = input.value.trim()
    const playersOnly = value.startsWith('@')
    scope?.setAttribute('aria-pressed', String(playersOnly))
    query = playersOnly ? value.slice(1).trim() : value
    const words = query.toLowerCase().split(/\s+/)
    const browsing = more && !value
    dialog.classList.toggle('is-browsing', browsing)
    const matches = playersOnly
      ? []
      : entries.filter(
          entry =>
            (!browsing || !entry.item) &&
            words.every(word => (entry.label + ' ' + entry.aliases).toLowerCase().includes(word)),
        )
    const exact = matches.findIndex(entry => entry.label.toLowerCase() === query.toLowerCase())
    exactLocal = exact >= 0
    if (exact > 0) matches.unshift(...matches.splice(exact, 1))
    results.replaceChildren()
    results.scrollTop = 0
    const full = all || !!value
    if (!full) {
      const expand = button('View all search results', () => {
        all = true
        update()
        input.focus()
      })
      expand.className = 'tv-all-results'
      results.append(expand)
    }
    let group
    for (const entry of full ? matches : matches.slice(0, 4)) {
      if (group !== entry.group) {
        group = entry.group
        results.appendChild(document.createElement('h3')).textContent = group
      }
      const row = button(entry.label, () => {
        dialog.close()
        // The game picker also owns #game-search.
        dialog.remove()
        entry.run()
      })
      if (entry.item) {
        row.dataset.game = entry.item.id
        const img = document.createElement('img')
        img.src = artFor(entry.item)
        img.alt = ''
        row.prepend(img)
      }
      if (browsing && entry.symbol) {
        row.dataset.group = entry.group
        row.insertAdjacentHTML('afterbegin', icon(entry.symbol))
        if (entry.label === 'My account' && account.avatar) {
          const avatar = document.createElement('i')
          avatarInto(avatar)
          row.firstElementChild.replaceWith(avatar)
        }
        if (entry.detail)
          row
            .querySelector('span')
            .after(Object.assign(document.createElement('small'), { textContent: entry.detail }))
        if (entry.label === 'Wallet') {
          const amount = document.createElement('small')
          amount.dataset.walletAmount = ''
          amount.textContent = account.balance
          row.querySelector('span').after(amount)
        }
      }
      results.append(row)
    }
    if (query.length >= 2 && query.length <= 64 && !/[\x00-\x1f]/.test(query)) {
      const title = document.createElement('h3')
      title.textContent = 'Players'
      status.textContent = 'Searching players…'
      people.replaceChildren(title, status)
      results.append(people)
      pending = ++playerSearchKey
      timer = setTimeout(startLookup, 230)
    } else if (!matches.length) {
      results.appendChild(document.createElement('p')).textContent =
        query.length > 64
          ? 'Try a shorter player name.'
          : 'Enter at least two characters to find players.'
    }
  }
  function button(label, run) {
    const row = document.createElement('button')
    row.type = 'button'
    row.innerHTML = '<span></span>' + icon('arrow')
    row.querySelector('span').textContent = label
    row.onclick = run
    return row
  }
  input.value = initialQuery
  if (scope)
    scope.onclick = () => {
      const value = input.value.trimStart()
      input.value = value.startsWith('@') ? value.slice(1).trimStart() : '@' + value
      input.focus()
      update()
    }
  input.oninput = update
  input.onblur = () => {
    openBest = false
  }
  close.onclick = () => dialog.close()
  dialog.onclose = () => {
    stopLookup()
    window.removeEventListener('message', showPlayers)
    dialog.remove()
  }
  dialog.onclick = event => {
    const { left, right, top, bottom } = dialog.getBoundingClientRect()
    if (
      event.target === dialog &&
      (event.clientX < left ||
        event.clientX > right ||
        event.clientY < top ||
        event.clientY > bottom)
    )
      dialog.close()
  }
  dialog.onkeydown = event => {
    if (event.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      dialog.close()
      return
    }
    const rows = [input, ...results.querySelectorAll('button')]
    if (event.key === 'Enter' && event.target === input) {
      event.preventDefault()
      if (event.repeat) return
      if (pending && !exactLocal) {
        openBest = true
        if (timer) startLookup()
      } else rows[1]?.click()
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault()
      const index = rows.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1)
      rows[(index + rows.length) % rows.length].focus()
    }
  }
  document.body.append(dialog)
  update()
  dialog.showModal()
  if (more) close.focus({ preventScroll: true })
  else input.focus()
}
