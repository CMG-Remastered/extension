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
    <input id="game-search" type="search" autocomplete="off" spellcheck="false" aria-label="Search players, games, teams and pages" aria-description="Use @ and press Enter to search for a player on CMG." placeholder="Games, teams, pages or @player">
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
    ['switcharoo', 'Switcharoo'],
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
    pending = 0
  const people = document.createElement('section')
  people.className = 'tv-player-results'
  people.setAttribute('aria-label', 'Players')
  const status = document.createElement('p')
  status.setAttribute('role', 'status')
  function startLookup() {
    const value = input.value.trim()
    const query = value.slice(1).trim()
    if (!value.startsWith('@') || pending || !validName(query)) return
    input.focus()
    status.textContent = 'Searching players…'
    people.replaceChildren(status)
    pending = ++playerSearchKey
    send({ playerSearch: { query, key: pending } })
  }
  function validName(query) {
    return query.length >= 2 && query.length <= 64 && !/[\x00-\x1f]/.test(query)
  }
  function stopLookup() {
    if (pending) send({ playerSearch: { key: pending, query: '' } })
    pending = 0
  }
  function showPlayers(event) {
    if (event.source !== parent || event.origin !== host || !dialog.open || !pending) return
    const result = event.data?.playerResults
    if (result?.key !== pending || !Array.isArray(result.players)) return
    pending = 0
    if (result.failed) {
      status.textContent = 'Couldn’t load players.'
      const retry = button('Try again', startLookup)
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
    }
  }
  window.addEventListener('message', showPlayers)
  function update() {
    stopLookup()
    const value = input.value.trim()
    const playersOnly = value.startsWith('@')
    scope?.setAttribute('aria-pressed', String(playersOnly))
    const browsing = more && !value
    dialog.classList.toggle('is-browsing', browsing)
    results.replaceChildren()
    results.scrollTop = 0
    if (playersOnly) {
      const name = value.slice(1).trim()
      if (validName(name)) {
        people.replaceChildren(button('Search CMG players', startLookup))
      } else {
        status.textContent =
          name.length > 64 ? 'Use up to 64 characters.' : 'Enter at least two characters after @.'
        people.replaceChildren(status)
      }
      results.append(people)
      return
    }
    const words = value.toLowerCase().split(/\s+/)
    const matches = entries.filter(
      entry =>
        (!browsing || !entry.item) &&
        words.every(word => (entry.label + ' ' + entry.aliases).toLowerCase().includes(word)),
    )
    const exact = matches.findIndex(entry => entry.label.toLowerCase() === value.toLowerCase())
    if (exact > 0) matches.unshift(...matches.splice(exact, 1))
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
    if (!matches.length) {
      status.textContent = 'No local matches. Start with @ to find a player.'
      results.append(status)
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
  // Only the explicit “Search all CMG players” action from Rankings
  // arrives with a submitted name. Typing alone never starts a lookup.
  input.value = initialQuery ? '@' + initialQuery.replace(/^@/, '') : ''
  if (scope)
    scope.onclick = () => {
      const value = input.value.trimStart()
      input.value = value.startsWith('@') ? value.slice(1).trimStart() : '@' + value
      input.focus()
      update()
    }
  input.oninput = update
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
      rows[1]?.click()
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault()
      const index = rows.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1)
      rows[(index + rows.length) % rows.length].focus()
    }
  }
  document.body.append(dialog)
  update()
  dialog.showModal()
  if (initialQuery) startLookup()
  if (more) close.focus({ preventScroll: true })
  else input.focus()
}
