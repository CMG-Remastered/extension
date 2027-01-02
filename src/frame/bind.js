const $ = s => document.querySelector(s)
const available = new Set(location.hash.slice(1).split(','))
const overlay = $('#overlay-root')
const cards = [...$('#cards').content.querySelectorAll('[data-game]')]
for (const element of document.querySelectorAll('[data-directory]')) {
  if (!available.has(element.dataset.directory)) element.remove()
}
for (const section of document.querySelectorAll('.dashboard-bottom section')) {
  if (!section.querySelector('[data-directory]')) section.remove()
}
const shortcutIcons = { cash: 'cross', xp: 'shield', tournaments: 'trophy', leaderboard: 'chart' }
for (const shortcut of document.querySelectorAll('.dashboard-shortcut')) {
  shortcut
    .querySelector('span')
    .insertAdjacentHTML('afterbegin', icon(shortcutIcons[shortcut.dataset.view]))
}
const initial = $('.competition-desk').cloneNode(true)
const host = new URL(document.referrer || 'https://www.checkmategaming.com').origin
const send = command => window.parent.postMessage(command, host)
let game = games[0]
tvFooter($('.cmg-footer'), host)
const onBoard = available.has('ladder') || available.has('wager')
const directory = ['directory', 'cash-games', 'xp-games'].find(flag => available.has(flag))
const params = new URLSearchParams(location.hash.slice(1).replaceAll(',', '&'))
const collection = params.get('collection')
const onTours = available.has('events') || Boolean(directory || collection)
const nativeView = params.get('native')
const arenaView = ['arena', 'room', 'arenaGames', 'arenaSection'].includes(nativeView)
const listingGame = arenaView ? games[0] : games.find(item => item.id === params.get('game'))
const platform = params.get('platform') || ''
const catalogKind =
  directory === 'cash-games' ? 'cash' : directory === 'xp-games' ? 'xp' : 'tournaments'
const artFor = item => (item === games[0] ? initial.querySelector('img').src : item.art)
function remember(item) {
  tabChoice('home-game', item.id)
  const recent = [
    item.id,
    ...tabChoice('recent-games')
      .split(',')
      .filter(id => id && id !== item.id),
  ]
  tabChoice('recent-games', recent.slice(0, 5).join(','))
}
function updateIdentity(item) {
  game = item
  $('#current-game strong').textContent = game.name
  const tag = $('#current-game .game-art-tile span')
  if (tag)
    tag.textContent = game.name
      .split(/\s+/)
      .map(word => word[0])
      .join('')
      .slice(0, 4)
      .toUpperCase()
  $('#current-game img').src = artFor(game)
  $('#current-game').setAttribute('aria-label', 'Choose game: ' + game.name)
  $('.tv-footer-game strong').textContent = game.name
}
function choiceDialog(label, title) {
  const picker = document.createElement('dialog')
  picker.className = 'modal experience-dialog tv-platform'
  picker.setAttribute('aria-labelledby', 'choice-title')
  picker.innerHTML = '<header><span class="eyebrow"></span><h2 id="choice-title"></h2></header>'
  picker.querySelector('.eyebrow').textContent = label
  picker.querySelector('h2').textContent = title
  picker.onclose = () => picker.remove()
  return picker
}
function showChoices(picker, closeInHeader = false) {
  const cancel = document.createElement('button')
  if (closeInHeader) {
    cancel.className = 'tv-choice-close'
    cancel.setAttribute('aria-label', 'Cancel')
    cancel.innerHTML = icon('close')
    picker.querySelector('header').append(cancel)
  } else {
    cancel.className = 'text-button'
    cancel.textContent = 'Cancel'
    picker.append(cancel)
  }
  cancel.onclick = () => picker.close()
  document.body.append(picker)
  picker.showModal()
}
let teams = [],
  teamMenu = false
window.addEventListener('message', event => {
  if (event.origin !== host || event.source !== parent || !Object.hasOwn(event.data || {}, 'teams'))
    return
  const visible = Array.isArray(event.data.teams)
  teams = visible
    ? event.data.teams.filter(team => /^\/team\/\d+(?:\/[\w-]+)?\/?$/.test(team.path))
    : []
  teamMenu = visible
  $('dialog.tv-teams')?.close()
  refreshHeader()
})
function showTeams() {
  if (!teams.length) return teamMenu && !account.teams ? send('teams') : go('/team-manage')
  const picker = choiceDialog('Choose a team', 'My teams')
  picker.classList.add('tv-teams')
  for (const team of teams) {
    const option = document.createElement('button')
    option.className = 'quiet-button'
    option.innerHTML = '<strong></strong>' + icon('arrow')
    option.querySelector('strong').textContent = team.name
    option.onclick = () => go(team.path)
    picker.append(option)
  }
  const manage = document.createElement('button')
  manage.className = 'text-button'
  manage.textContent = 'Manage teams →'
  manage.onclick = () => go('/team-manage')
  picker.append(manage)
  showChoices(picker)
}
function chooseDestination(item, kind, preferCurrent = true) {
  const links = item.sourceLinks
  let choices = kind === 'matchfinder' ? [...links.cash, ...links.xp] : links[kind]
  if (!choices?.length)
    return go(
      {
        cash: '/challenges',
        xp: '/ladders',
        tournaments: '/tournaments',
        matchfinder: '/challenges',
      }[kind],
    )
  if (preferCurrent && item === listingGame && platform) {
    const same = choices.filter(c => c.platform === platform)
    if (same.length) choices = same
  }
  if (choices.length === 1) return go(choices[0].url)
  const picker = choiceDialog(
    kind === 'matchfinder' ? 'Choose mode and platform' : 'Choose platform',
    item.name,
  )
  for (const choice of choices) {
    const option = document.createElement('button')
    option.className = 'quiet-button'
    const mode = links.cash.includes(choice)
      ? 'Cash'
      : links.xp.includes(choice)
        ? 'XP'
        : 'Tournaments'
    option.innerHTML = '<strong></strong><span></span>' + icon('arrow')
    option.querySelector('strong').textContent = mode
    option.querySelector('span').textContent = choice.platform
    option.onclick = () => {
      picker.close()
      go(choice.url)
    }
    picker.append(option)
  }
  showChoices(picker)
}
// Only the extension frame uses these preferences. Browsing still works when
// the browser blocks storage in embedded pages.
function tabChoice(key, value) {
  try {
    const name = 'team-view:' + key
    if (value === undefined) return sessionStorage.getItem(name) || ''
    if (value) sessionStorage.setItem(name, value)
    else sessionStorage.removeItem(name)
  } catch {
    return ''
  }
}
function go(route) {
  const allowed = new URL(route, host)
  if (allowed.pathname === '/wager/cross-platform/call-of-duty-modern-warfare-4') {
    allowed.pathname = '/cash-matches/cross-platform/call-of-duty-modern-warfare-4'
  }
  if (
    allowed.origin === 'https://www.checkmategaming.com' ||
    allowed.origin === 'https://checkmategaming.com'
  ) {
    const anchor = document.createElement('a')
    anchor.href = allowed.href
    anchor.target = '_top'
    anchor.click()
  }
}
function closePicker() {
  overlay.replaceChildren()
  overlay.onkeydown = null
  overlay.onclick = null
  $('#app').inert = false
  $('#current-game').setAttribute('aria-expanded', 'false')
  $('#current-game').focus()
}
function select(next) {
  if (nativeView) {
    if (['event', 'gameRankings'].includes(nativeView) && next.sourceLinks.tournaments.length)
      return chooseDestination(next, 'tournaments', false)
    remember(next)
    return go('/')
  }
  if (onTours || onBoard) {
    const kind = onBoard ? (available.has('ladder') ? 'xp' : 'cash') : catalogKind
    if (next.sourceLinks[kind].length) return chooseDestination(next, kind, false)
    return chooseDestination(
      next,
      next.sourceLinks.cash.length || next.sourceLinks.xp.length ? 'matchfinder' : 'tournaments',
      false,
    )
  }
  remember(next)
  updateIdentity(next)
  const desk = initial.cloneNode(true)
  desk.querySelector('img').src = artFor(game)
  desk.querySelector('h1').textContent = game.name
  const { cash, xp, tournaments } = game.sourceLinks
  const recent = desk.querySelector('.tv-recent')
  recent.remove()
  if (game.id !== 'mw4') {
    desk.querySelector('.competition-desk-arena-block').remove()
  }
  const history = tabChoice('recent-games')
    .split(',')
    .map(id => games.find(g => g.id === id))
    .filter(g => g && g !== game)
  if (history.length) {
    recent.setAttribute('aria-label', 'Recently viewed games')
    recent.innerHTML = '<span>Recently viewed</span>'
    for (const item of history.slice(0, 3)) {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.recent = item.id
      button.title = item.name
      const img = new Image()
      img.src = artFor(item)
      img.alt = ''
      button.append(img, item.name)
      recent.append(button)
    }
  } else recent.remove()
  for (const kind of ['cash', 'xp']) {
    const shortcut = $('.dashboard-shortcut[data-view=' + kind + ']')
    shortcut.querySelector('small').textContent = game.sourceLinks[kind].length
      ? kind === 'cash'
        ? 'Head-to-head matches'
        : 'Play for ladder points'
      : 'Browse other games'
  }
  const match = desk.querySelector('[data-home-match]')
  if (!cash?.length && !xp?.length) match.remove()
  else {
    const label = cash?.length && xp?.length ? 'Cash + XP' : cash?.length ? 'Cash' : 'XP'
    match.querySelector('strong').textContent = label
    match.setAttribute('aria-label', 'Matchfinder: ' + label)
  }
  if (!tournaments?.length) desk.querySelector('[data-view="tournaments"]').remove()
  desk.querySelector('.competition-desk-route')?.classList.add('is-primary')
  $('.experience-dashboard > .tv-recent')?.remove()
  $('.competition-desk').replaceWith(desk)
  if (history.length) $('.dashboard-shortcuts').after(recent)
  refreshHeader()
}
function openPicker() {
  overlay.replaceChildren($('#picker').content.cloneNode(true))
  $('#current-game').setAttribute('aria-expanded', 'true')
  $('#app').inert = true
  let family = 'all'
  const picker = $('.game-picker')
  picker.querySelector('.game-picker-foot span').textContent = games.length + ' games'
  const search = $('#game-search')
  const results = $('#game-results')
  const navigation = picker.querySelector('.family-navigation')
  const all = document.createElement('button')
  all.className = 'family-choice'
  all.dataset.family = 'all'
  all.innerHTML = '<span><strong>All games</strong></span><em></em>'
  all.querySelector('em').textContent = games.length
  navigation.prepend(all)
  const byId = new Map(games.map(entry => [entry.id, entry]))
  const titles = cards
    .map(card => {
      const entry = byId.get(card.dataset.game)
      if (!entry) return null
      const name = card.querySelector('strong').textContent
      const keys = [entry.name, entry.slug, entry.id.startsWith('catalog-') ? '' : entry.id, name]
      if (entry.familyId === 'call-of-duty') keys.push('cod ' + name)
      const selected = entry.id === game.id
      card.classList.toggle('is-current', selected)
      card.setAttribute('aria-pressed', String(selected))
      const formats = gameModes(entry)
      card.querySelector('small').textContent = formats
      card.setAttribute('aria-description', formats)
      card.querySelector(':scope > svg')?.remove()
      if (selected) card.insertAdjacentHTML('beforeend', icon('check'))
      return {
        card,
        entry,
        selected,
        title: keys.join(' ').toLowerCase(),
        aliases: keys.filter(Boolean).map(s => s.toLowerCase().replace(/[^a-z0-9]/g, '')),
      }
    })
    .filter(Boolean)
    .sort((a, b) => Number(b.selected) - Number(a.selected))
  $('#family-pane-count').setAttribute('aria-live', 'polite')
  function update() {
    const query = search.value.trim().toLowerCase()
    picker.classList.toggle('is-searching', !!query)
    picker.classList.toggle('is-family-open', !!family)
    for (const button of overlay.querySelectorAll('[data-family]')) {
      const selected = !query && button.dataset.family === family
      button.classList.toggle('selected', selected)
      button.setAttribute('aria-pressed', String(selected))
      if (selected) $('#family-pane-title').textContent = button.querySelector('strong').textContent
    }
    const compact = query.replace(/[^a-z0-9]/g, '')
    const shown = titles.filter(({ entry, title, aliases }) =>
      query
        ? title.includes(query) || (compact && aliases.some(s => s.includes(compact)))
        : family === 'all' || entry.familyId === family,
    )
    if (query) $('#family-pane-title').textContent = 'Search results'
    $('#family-pane-count').textContent = shown.length + (shown.length === 1 ? ' title' : ' titles')
    // Let the browser defer offscreen artwork, but prioritize the visible
    // rows even when a search brings a late title to the front.
    for (const { card } of shown.slice(0, 18)) {
      const cover = card.querySelector('img')
      if (cover && cover.loading !== 'eager') {
        cover.decoding = 'sync'
        cover.loading = 'eager'
      }
    }
    results.replaceChildren(...shown.map(item => item.card))
    picker.querySelector('.family-pane').scrollTop = 0
    if (!shown.length) {
      const empty = document.createElement('div')
      empty.className = 'picker-empty'
      empty.innerHTML = `<svg aria-hidden="true" focusable="false" width="88" height="76" viewBox="0 0 88 76"
          fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round">
        <g transform="rotate(-12 26 38)" opacity=".52">
          <path d="M8 12h28l8 8v43H8Z" fill="currentColor" fill-opacity=".1"/>
          <path d="M8 52 32 28M8 43l18-18"/>
        </g>
        <path d="M24 6h31l9 9v44H24Z" fill="var(--tv-panel)"/>
        <path d="M25 44 55 14l8 8v36H25Z" fill="currentColor" fill-opacity=".09" stroke="none"/>
        <path d="M32 35 46 21h7L39 35Zm0-10 4-4h6L32 31Z" fill="currentColor" stroke="none"/>
        <g stroke="var(--tv-accent)">
          <path d="m69 57 13 13" stroke-width="6" stroke-linecap="round"/>
          <circle cx="58" cy="46" r="16" fill="var(--tv-panel)" stroke-width="3.5"/>
          <circle cx="58" cy="46" r="14" fill="var(--tv-accent)" fill-opacity=".13" stroke="none"/>
          <path d="M49 45a9 9 0 0 1 8-8" stroke-linecap="round"/>
          <path d="m76 3 2.5 7 6.5 2.5-6.5 2.5-2.5 7-2.5-7-6.5-2.5 6.5-2.5Z" fill="var(--tv-accent)" stroke="none"/>
        </g>
      </svg><strong>No matching games</strong><button type="button" data-reset>Clear search</button>`
      results.append(empty)
    }
  }
  search.oninput = update
  overlay.onkeydown = event => {
    if (
      event.key === '/' &&
      event.target !== search &&
      !event.isComposing &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey
    ) {
      event.preventDefault()
      search.focus()
      return
    }
    if (
      event.isComposing ||
      !['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(event.key)
    )
      return
    const options = [search, ...overlay.querySelectorAll('#game-results button')]
    const index = options.indexOf(event.target)
    if (index < 0) return
    if (event.key === 'Enter') {
      if (index === 0 && search.value.trim() && options[1]?.dataset.game) {
        event.preventDefault()
        options[1].click()
      }
      return
    }
    const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight'
    if (!index && horizontal) return
    event.preventDefault()
    const columns = getComputedStyle(results).gridTemplateColumns.split(' ').length
    const step = horizontal ? 1 : columns
    const last = options.length - 1
    const target = !index
      ? event.key === 'ArrowDown'
        ? 1
        : last
      : index + (/Down|Right/.test(event.key) ? step : -step)
    options[Math.min(last, Math.max(0, target))].focus()
  }
  overlay.onclick = event => {
    const button = event.target.closest('button')
    if (event.target.matches('.modal-backdrop')) return closePicker()
    if (!button) return
    if (button.matches('.modal-close')) closePicker()
    else if (button.hasAttribute('data-reset')) {
      search.value = ''
      update()
      search.focus()
    } else if (button.dataset.game) {
      closePicker()
      select(games.find(g => g.id === button.dataset.game))
    } else {
      family = button.dataset.family || null
      search.value = ''
      update()
    }
  }
  update()
  if (matchMedia('(pointer:coarse)').matches) picker.focus({ preventScroll: true })
  else search.focus({ preventScroll: true })
}
document.addEventListener('keydown', event => {
  if (
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === 'k' &&
    !document.querySelector('dialog[open]')
  ) {
    event.preventDefault()
    if (!overlay.childElementCount) openSearch()
    else $('#game-search')?.focus()
    return
  }
  if (event.key === 'Tab' && overlay.childElementCount && !$('dialog[open]')) {
    const items = [...overlay.querySelectorAll('button:enabled,input:enabled,a[href]')].filter(
      el => el.getClientRects().length,
    )
    const edge = event.shiftKey ? items[0] : items.at(-1)
    if (items.length && (event.target === edge || !overlay.contains(event.target))) {
      event.preventDefault()
      const destination = event.shiftKey ? items.at(-1) : items[0]
      destination.focus()
    }
  }
  if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
    event.preventDefault()
    if (overlay.childElementCount) closePicker()
  }
})
$('#app').addEventListener('click', event => {
  const button = event.target.closest('a,button')
  if (!button || (button.closest('.tv-footer') && !button.dataset.view)) return
  event.preventDefault()
  if (['login', 'register'].includes(button.dataset.shortcut) && account[button.dataset.shortcut])
    return go(account[button.dataset.shortcut])
  if (button.dataset.shortcut === 'invites' && account.invites) return go('/team-manage#invites')
  if (button.dataset.panel) {
    panelOpener = button
    return send({ panel: button.dataset.panel })
  }
  if (button.dataset.shortcut === 'teams') return teams?.length ? showTeams() : go('/team-manage')
  if (button.dataset.shortcut === 'matches') return go('/my-matches')
  if (button.dataset.shortcut === 'queue') return go('/cmg-arena/call-of-duty-modern-warfare-4')
  if (button.dataset.shortcut === 'party')
    return nativeView === 'arena'
      ? send('invite')
      : go('/cmg-arena/call-of-duty-modern-warfare-4#party')
  if (button.dataset.directory) return go('/' + button.dataset.directory)
  if (button.hasAttribute('data-experience-top')) return window.scrollTo(0, 0)
  if (button.dataset.recent) return select(games.find(g => g.id === button.dataset.recent))
  if (button.dataset.action === 'search' || button.dataset.view === 'more')
    return openSearch(button.dataset.view === 'more')
  if (button.id === 'current-game' || button.dataset.view === 'pick') return openPicker()
  const view = button.dataset.view || button.dataset.action || button.dataset.homeMatch
  if (view === 'teams') return showTeams()
  if (view === 'home') return nativeView || onBoard || onTours ? go('/') : window.scrollTo(0, 0)
  const target = button.dataset.homeDestination
  if (target === 'arena' || view === 'arena' || view === 'mobile-play') {
    if (game.id === 'mw4') return go('/cmg-arena/call-of-duty-modern-warfare-4')
    return chooseDestination(
      game,
      game.sourceLinks.cash.length || game.sourceLinks.xp.length ? 'matchfinder' : 'tournaments',
    )
  }
  if ((directory || collection) && button.closest('.competition-switch')) return go('/' + view)
  if (view === 'matchfinder' && !target) {
    if (onBoard) return window.scrollTo(0, 0)
    if (directory) return go('/challenges')
    return chooseDestination(game, 'matchfinder')
  }
  if (view === 'mobile-matches') {
    if (account.matches || nativeView === 'matches') return go('/my-matches')
    if (onBoard) return window.scrollTo(0, 0)
    if (directory || (!game.sourceLinks.cash.length && !game.sourceLinks.xp.length))
      return go('/challenges')
    return chooseDestination(game, game.sourceLinks.cash.length ? 'cash' : 'xp')
  }
  if (view === 'tournaments' && button.closest('.dashboard-events header,.dashboard-shortcut'))
    return go('/tournaments')
  const kind = target || view
  if (['tournaments', 'matchfinder', 'cash', 'xp'].includes(kind))
    return chooseDestination(game, kind)
  const routes = { leaderboard: 'leaderboards' }
  if (routes[view]) go('/' + routes[view])
})
const shortcuts = [...document.querySelectorAll('.dashboard-shortcut')].map(el =>
  el.cloneNode(true),
)
if (directory || collection || nativeView)
  updateIdentity(games.find(item => item.id === tabChoice('home-game')) || game)
if (listingGame) {
  remember(listingGame)
  updateIdentity(listingGame)
}
if (nativeView) {
  $('#workspace').replaceChildren()
  $('.cmg-footer').hidden = true
  if (arenaView && nativeView !== 'room') competitionSwitch('arena')
  startNavigation()
} else if (onBoard) {
  showBoard()
  competitionSwitch('matchfinder')
} else if (onTours) showTournaments()
else select(games.find(item => item.id === tabChoice('home-game')) || game)
refreshHeader()
selectNavigation()
send(available.has('account-controls') ? 'prepare' : 'ready')
