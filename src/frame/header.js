let account = {},
  panelOpener
function avatarInto(node) {
  // Keep initials or a silhouette visible until a valid photo is ready.
  if (!node.hasChildNodes()) node.innerHTML = icon('account')
  if (!/^data:image\/(?:webp|png);base64,/.test(account.avatar || '')) return
  const image = new Image()
  image.alt = ''
  image.className = 'tv-avatar'
  const source = account.avatar
  image.onload = () => {
    if (account.avatar === source) node.replaceChildren(image)
  }
  image.src = account.avatar
}
function showTheme(theme) {
  if (theme !== 'light' && theme !== 'dark') return
  document.documentElement.dataset.theme = theme
  const button = $('[data-tv-appearance]')
  if (!button) return
  const next = theme === 'dark' ? 'light' : 'dark'
  button.title = 'Switch to ' + next + ' mode'
  button.setAttribute('aria-label', button.title)
  if (button.dataset.tvAppearance !== next || !button.firstElementChild) {
    button.dataset.tvAppearance = next
    button.innerHTML = icon(next)
  }
}
function changeTheme() {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
  showTheme(theme)
  send({ theme })
  if (!displayOptions.reduce && matchMedia('(prefers-reduced-motion:no-preference)').matches) {
    $('[data-tv-appearance] svg')?.animate(
      [
        { rotate: theme === 'light' ? '-55deg' : '55deg', scale: '.72', opacity: 0.55 },
        { rotate: '0deg', scale: '1', opacity: 1 },
      ],
      { duration: 225, easing: 'cubic-bezier(.2,.8,.24,1)' },
    )
  }
}
let arenaParty = null,
  watchParty = false
function refreshHomeParty() {
  const arena = $('.competition-desk .competition-desk-arena-block')
  const visible = !!(
    arena &&
    account.account &&
    game.id === 'mw4' &&
    !nativeView &&
    !onBoard &&
    !onTours
  )
  if (visible !== watchParty) {
    watchParty = visible
    if (!visible) arenaParty = null
    send({ watchParty })
  }
  if (!arena) return
  const summary = arena.querySelector('.competition-desk-route small')
  const existing = arena.querySelector('.tv-home-party')
  const party = account.account && arenaParty
  summary.textContent = party
    ? '4v4 · Party of ' + party.members.length
    : '4v4 · Solo or with friends'
  if (!account.account) return existing?.remove()
  const key = JSON.stringify(party)
  // Keep keyboard focus across unrelated account and notification refreshes.
  if (existing?.dataset.roster === key && existing.portrait === account.avatar) return
  const focused = existing?.querySelector('button') === document.activeElement
  const row = document.createElement('div')
  row.className = 'tv-home-party'
  row.dataset.roster = key
  row.portrait = account.avatar
  if (party) {
    const group = document.createElement('div')
    group.className = 'tv-home-members'
    group.setAttribute('aria-live', 'polite')
    const status = document.createElement('strong')
    status.textContent = {
      searching: 'Searching',
      ready: 'Match ready',
      match: 'Match in progress',
      open: 'In party',
    }[party.phase]
    group.append(status)
    for (const member of party.members) {
      const label = document.createElement('span')
      const avatar = document.createElement('i')
      avatar.setAttribute('aria-hidden', 'true')
      if (member.self) avatarInto(avatar)
      else avatar.textContent = Array.from(member.name)[0].toUpperCase()
      label.append(avatar, member.name)
      if (member.leader) {
        label.title = 'Party leader'
        label.setAttribute('aria-label', member.name + ', party leader')
        avatar.insertAdjacentHTML(
          'afterend',
          '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M3 6.8 8.3 11 12 4l3.7 7L21 6.8 19.3 17H4.7L3 6.8ZM5 19h14v2H5Z"/></svg>',
        )
      }
      group.append(label)
    }
    row.append(group)
  }
  const button = document.createElement('button')
  button.type = 'button'
  if (party && (party.phase !== 'open' || party.members.length === 4)) {
    button.dataset.shortcut = 'queue'
    button.textContent = party.phase === 'searching' ? 'View queue' : 'Open Arena'
    button.insertAdjacentHTML('beforeend', icon('arrow'))
  } else {
    button.dataset.shortcut = 'party'
    button.innerHTML = icon('invite') + 'Invite teammates'
  }
  row.append(button)
  if (existing) existing.replaceWith(row)
  else arena.append(row)
  if (focused) button.focus({ preventScroll: true })
}
function refreshHeader() {
  const actions = $('.top-actions')
  const search = actions.querySelector('[data-action=search]')
  if (search && !search.hasAttribute('data-tv-search')) {
    search.innerHTML = icon('search')
    search.dataset.tvSearch = ''
    const appearance = document.createElement('button')
    appearance.type = 'button'
    appearance.dataset.tvAppearance = ''
    appearance.onclick = changeTheme
    search.before(appearance)
    showTheme(document.documentElement.dataset.theme)
  }
  // Unread and balance updates can arrive between pointerdown and click.
  // Keep each surviving tool (and its focus) in place across those updates.
  const previous = new Map(
    [...actions.querySelectorAll('[data-tv-tool],.tv-invite')].map(el => [
      el.dataset.tvTool || 'invite',
      el,
    ]),
  )
  let after = search
  function tool(label, panel, markup, value) {
    let el = previous.get(panel)
    if (!el) {
      el = document.createElement('button')
      el.type = 'button'
      el.dataset.tvTool = panel
      el.dataset.panel = panel
      el.innerHTML = markup
      if (panel === 'wallet') actions.prepend(el)
      else if (after) after.after(el)
      else actions.append(el)
    }
    previous.delete(panel)
    if (panel !== 'wallet') after = el
    el.setAttribute('aria-label', label)
    el.title = label
    if (value) el.querySelector('strong').textContent = value
    return el
  }
  for (const [key, label] of [
    ['login', 'Sign in'],
    ['register', 'Join free'],
  ]) {
    if (!account[key]) continue
    const action = tool(label, key, label)
    delete action.dataset.panel
    action.dataset.shortcut = key
  }
  if (account.balance) {
    tool(
      displayOptions.hideBalance ? 'Wallet, balance hidden' : 'Wallet, ' + account.balance,
      'wallet',
      '<small>Balance</small><strong></strong>',
      account.balance,
    )
  }
  for (const [key, label, count] of [
    ['notifications', 'Notifications', account.unread],
    ['chat', 'Chat', account.chats],
  ]) {
    if (!account[key]) continue
    const el = tool(label + (count ? ', ' + count + ' unread' : ''), key, icon(key))
    const badge = el.querySelector(':scope > span')
    if (parseInt(count, 10) > 0)
      (badge || el.appendChild(document.createElement('span'))).textContent =
        parseInt(count, 10) > 99 ? '99+' : count
    else badge?.remove()
  }
  // Native pages already show CMG's ribbon. Keep the same notice reachable on the full-page dashboard.
  if (!nativeView && (account.securityNotice ?? available.has('security-alert'))) {
    tool(
      'Account security notice',
      'security',
      '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 4 5v6c0 5 3 8.5 8 11 5-2.5 8-6 8-11V5Z"/><path d="M12 7v5m0 4h.01"/></svg>',
    )
  }
  if (account.account && game.id === 'mw4') {
    const invite = tool('Invite players', 'invite', icon('invite') + 'Invite players')
    delete invite.dataset.tvTool
    delete invite.dataset.panel
    invite.dataset.shortcut = 'party'
    invite.className = 'tv-invite'
  }
  if (account.account) {
    const el = tool('Account', 'account', '')
    const initials = account.initials?.trim() || ''
    if (!el.hasChildNodes() || el.tvAvatar !== account.avatar || el.tvInitials !== initials) {
      el.tvAvatar = account.avatar
      el.tvInitials = initials
      el.replaceChildren()
      if (initials) el.appendChild(document.createElement('strong')).textContent = initials
      avatarInto(el)
    }
  }
  for (const el of previous.values()) el.remove()
  actions.classList.toggle('tv-personal', !!actions.querySelector('[data-tv-tool]'))
  const desk = $('.competition-desk')
  if (!desk) return
  refreshHomeParty()
  const community = $('.dashboard-bottom [data-directory=articles]')
  document.querySelectorAll('.dashboard-bottom [data-tv-social]').forEach(el => el.remove())
  if (community && (account.invites || account.chat)) {
    const extra = document.createDocumentFragment()
    for (const [label, desc, key, symbol, enabled] of [
      ['Team invitations', 'View your invitations', 'invites', 'people', account.invites],
      ['Game chat', 'Friends and messages', 'chat', 'chat', account.chat],
    ]) {
      if (!enabled) continue
      const action = community.cloneNode(true)
      action.dataset.tvSocial = ''
      delete action.dataset.directory
      delete action.dataset.view
      action.dataset[key === 'chat' ? 'panel' : 'shortcut'] = key
      action.querySelector('strong').textContent = label
      action.querySelector('small').textContent = desc
      const svg = action.querySelector('svg')
      if (svg) svg.outerHTML = icon(symbol)
      extra.append(action)
    }
    community.before(extra)
  }
  const personalized = [
    (teams.length || account.teams) && [
      'teams',
      'people',
      teams.length ? 'Teams' : 'Roster',
      teams.length || 'My teams',
      teams.length ? 'Across your games' : 'Manage rosters',
    ],
    account.matches && ['matches', 'cross', 'Competition', 'My matches', 'Schedule and results'],
    account.notifications && [
      'notifications',
      'mail',
      'Inbox',
      account.unread || 'View all',
      'Notifications',
    ],
    account.balance && [
      'wallet',
      'wallet',
      'Wallet',
      account.balance,
      displayOptions.hideBalance ? 'Balance hidden' : 'Available balance',
    ],
  ]
  document.querySelectorAll('.dashboard-shortcut').forEach((el, i) => {
    const item = personalized[i]
    delete el.dataset.shortcut
    delete el.dataset.panel
    if (!item) {
      el.innerHTML = shortcuts[i].innerHTML
      if (i < 2 && !game.sourceLinks[i ? 'xp' : 'cash'].length)
        el.querySelector('small').textContent = 'Browse other games'
      return
    }
    const [key, symbol, label, value, detail] = item
    el.dataset[i < 2 ? 'shortcut' : 'panel'] = key
    el.querySelector('span').innerHTML = icon(symbol) + label + icon('arrow')
    el.querySelector('strong').textContent = value
    el.querySelector('small').textContent = detail
  })
}
// These are empty spacing elements only. CMG renders and owns the ad units
// in the parent page, including when it changes a unit after consent.
let homeSpaces = [],
  homeRevision,
  homeSizeObserver,
  homeOverlayObserver
function measureHomeSpaces() {
  if (!homeSpaces.length) return
  const top = $('.masthead').getBoundingClientRect().bottom
  const nav = $('.mobile-bottom-nav').getBoundingClientRect()
  const bottom =
    overlay.childElementCount || $('dialog[open]') ? 0 : nav.height ? nav.top : innerHeight
  const positions = homeSpaces.map(el => Math.round(el.getBoundingClientRect().top))
  send({ homeSlotLayout: { positions, revision: homeRevision, top, bottom } })
}
function setHomeSpaces({ heights, sequence }) {
  if (!Array.isArray(heights) || !heights.every(n => Number.isFinite(n) && n >= 0)) return
  homeRevision = sequence
  homeSizeObserver?.disconnect()
  homeOverlayObserver?.disconnect()
  window.removeEventListener('scroll', measureHomeSpaces)
  window.removeEventListener('resize', measureHomeSpaces)
  for (const el of homeSpaces) el.remove()
  homeSpaces = []
  if (!heights.length) return
  // Anchor to stable siblings. Filtering and paging replace the rows.
  const listing = onBoard || onTours
  const first = listing ? $('.page-heading') : $('.dashboard-shortcuts')
  const last = listing ? null : $('.dashboard-bottom')
  for (const height of heights) {
    const space = document.createElement('div')
    space.setAttribute('aria-hidden', 'true')
    space.className = 'tv-placement-space'
    space.hidden = height === 0
    space.style.height = height + 'px'
    if (!homeSpaces.length) first.before(space)
    else if (last) last.before(space)
    else $('#workspace').append(space)
    homeSpaces.push(space)
  }
  homeSizeObserver = new ResizeObserver(measureHomeSpaces)
  for (const node of [$('.masthead'), $('#workspace'), first, $('.mobile-bottom-nav')])
    homeSizeObserver.observe(node)
  homeOverlayObserver = new MutationObserver(measureHomeSpaces)
  homeOverlayObserver.observe(overlay, { childList: true })
  homeOverlayObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['open'],
  })
  window.addEventListener('scroll', measureHomeSpaces, { passive: true })
  window.addEventListener('resize', measureHomeSpaces)
  measureHomeSpaces()
}
window.addEventListener('message', event => {
  if (event.origin !== host || event.source !== parent) return
  if (event.data?.homeSlots && !nativeView) setHomeSpaces(event.data.homeSlots)
  if (event.data?.panelClosed && panelOpener?.dataset.panel === event.data.panelClosed) {
    const target = panelOpener.isConnected
      ? panelOpener
      : [...document.querySelectorAll('.top-actions [data-tv-tool]')].find(
          el => el.dataset.panel === event.data.panelClosed,
        )
    panelOpener = null
    if (!document.querySelector('dialog[open]')) target?.focus({ preventScroll: true })
  }
  if (event.data?.theme) showTheme(event.data.theme)
  if (event.data?.display) paintDisplay(event.data.display, event.data.saved)
  if (event.data === 'openDisplay') openDisplay()
  if (event.data?.account) {
    account = event.data.account
    const amount = $('.tv-menu [data-wallet-amount]')
    if (amount) amount.textContent = account.balance || ''
    if (!account.account) arenaParty = null
    refreshHeader()
    if (event.data.initial) send('ready')
  }
  if (Object.hasOwn(event.data || {}, 'arenaParty') && !nativeView && !onBoard && !onTours) {
    arenaParty = watchParty ? event.data.arenaParty : null
    refreshHomeParty()
  }
  if (Array.isArray(event.data?.schedule) && !onTours && !onBoard)
    showHomeSchedule(event.data.schedule)
})

// The dashboard and the native CMG surfaces share this exact header tree.
function selectNavigation() {
  const active =
    nativeView === 'rankings'
      ? 'leaderboard'
      : nativeView === 'teams'
        ? 'teams'
        : nativeView === 'matches' || nativeView === 'room'
          ? 'mobile-matches'
          : [
                'profile',
                'resources',
                'company',
                'contact',
                'cards',
                'settings',
                'wallet',
                'tickets',
                'mailbox',
              ].includes(nativeView)
            ? 'more'
            : nativeView || onBoard || onTours
              ? 'arena'
              : 'home'
  for (const nav of document.querySelectorAll('.global-navigation,.mobile-bottom-nav')) {
    for (const el of nav.querySelectorAll('button')) {
      const view = el.dataset.view || el.dataset.action?.replace('mobile-play', 'arena')
      const symbol = {
        home: 'home',
        arena: 'arena',
        'mobile-matches': 'cross',
        teams: 'people',
        leaderboard: 'chart',
      }[view]
      const glyph = el.querySelector('svg')
      if (symbol && glyph) glyph.outerHTML = icon(symbol)
      const current = view === active || (view === 'more' && active === 'leaderboard')
      el.classList.toggle(
        nav.classList.contains('global-navigation') ? 'active' : 'selected',
        current,
      )
      if (current) el.setAttribute('aria-current', 'page')
      else el.removeAttribute('aria-current')
    }
  }
}
let navWasExpanded = false,
  closedPickerAt = -Infinity
function measureNavigation() {
  const bar = $('.experience-play-nav') || $('.masthead')
  const mobile = $('.mobile-bottom-nav').getBoundingClientRect()
  const top =
    Math.ceil(bar.getBoundingClientRect().bottom) + (bar.matches('.experience-play-nav') ? 12 : 0)
  const bottom = mobile.height ? Math.ceil(innerHeight - mobile.top) : 0
  const expanded = !!(overlay.childElementCount || $('dialog[open]'))
  if (navWasExpanded && !expanded) closedPickerAt = performance.now()
  navWasExpanded = expanded
  send({ layout: { top, bottom, expanded } })
}
function startNavigation() {
  document.documentElement.dataset.tvNavigation = ''
  // Chromium can route the first click after Escape to this frame for one
  // more paint. Only an empty frame hit can belong to the Arena menu.
  if (nativeView === 'arena')
    document.addEventListener('click', event => {
      if (
        navWasExpanded ||
        performance.now() - closedPickerAt > 200 ||
        !event.isTrusted ||
        !event.detail ||
        event.button ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        (event.target !== document.documentElement && event.target !== document.body)
      )
        return
      closedPickerAt = -Infinity
      send({ arenaMenuHit: { x: event.clientX, y: event.clientY } })
    })
  const resize = new ResizeObserver(measureNavigation)
  for (const bar of document.querySelectorAll('.masthead,.mobile-bottom-nav,.experience-play-nav'))
    resize.observe(bar)
  measureNavigation()
  window.addEventListener('resize', measureNavigation)
  const modal = new MutationObserver(measureNavigation)
  modal.observe(overlay, { childList: true })
  modal.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['open'],
  })
  window.addEventListener('message', event => {
    if (event.origin !== host || event.source !== parent) return
    if (event.data === 'measure') measureNavigation()
    if (
      typeof event.data?.findPlayer === 'string' &&
      !$('dialog[open]') &&
      !overlay.childElementCount
    )
      openSearch(false, event.data.findPlayer)
    if (event.data === 'picker' && !$('dialog[open]'))
      overlay.childElementCount ? $('#game-search').focus() : openSearch()
  })
}
