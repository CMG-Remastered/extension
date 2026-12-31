// Read only the labels needed by the dashboard. Keep the account, messaging
// and invitation controls in CMG's document, attached to their Vue components.
function tvAccountControls() {
  // CMG also marks its signed-out Get Started panel as sidebar-loaded.
  const drawer = document.querySelector(
    '.cmg-drawer:not([v-cloak]):not(:has(.sidebar-loaded-unauthorized,.sign-in-block,.get-started-block)):has(.sidebar-user-cash,.sidebar-loaded.sidebar-user-section-container)',
  )
  const bell = document.querySelector(
    '#header-vue .header-notifications-container:has(.header-notifications)',
  )
  const chat = document.querySelector(
    '#chat-component:has(.chat-panel-open-button):has(.chat-panel)',
  )
  return { drawer, bell, chat }
}
// Use a small in-memory copy of CMG's already loaded, same-origin avatar.
// No extra image requests or external URLs are granted to the frame.
const tvAvatarCache = new WeakMap()
function tvMemberAvatar() {
  const img = document.querySelector('#header-vue .header-user-avatar.show-avatar img')
  if (!img?.complete || !img.naturalWidth || !img.currentSrc) return ''
  const cached = tvAvatarCache.get(img)
  if (cached?.src === img.currentSrc) return cached.data
  let data = ''
  try {
    const url = new URL(img.currentSrc)
    if (url.origin !== location.origin || url.protocol !== 'https:') return ''
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 96
    const size = Math.min(img.naturalWidth, img.naturalHeight)
    canvas
      .getContext('2d')
      .drawImage(
        img,
        (img.naturalWidth - size) / 2,
        (img.naturalHeight - size) / 2,
        size,
        size,
        0,
        0,
        96,
        96,
      )
    data = canvas.toDataURL('image/webp', 0.92)
  } catch {}
  tvAvatarCache.set(img, { src: img.currentSrc, data })
  return data
}
function tvSecurityNotice() {
  const notice = document.querySelector('.no-two-fa-ribbon')
  return !!notice?.getClientRects().length && /secure your account/i.test(notice.innerText)
}

// CMG only exposes the equipped artwork on the picker and roster rows.
// Remember one verified asset in this tab, never another player's row.
function tvMemberCard(drawer) {
  const memberId = link =>
    link?.origin === location.origin
      ? /^\/(?:[a-z]{2}\/)?profile\/(\d+)(?:\/|$)/.exec(link.pathname)?.[1]
      : null
  const id = memberId(
    drawer?.querySelector('.user-block-username .username a[href], .sidebar-profile-link[href]'),
  )
  if (!id) return ''
  const key = 'team-view:member-card'
  const valid = /^\/resource\/calling-cards\/[\w-]+\.(?:png|webp|gif|jpe?g)$/i
  const art = value => {
    const url = /url\(\s*["']?([^"')]+)["']?\s*\)/i.exec(value)?.[1]
    const path = url?.startsWith(location.origin + '/') ? url.slice(location.origin.length) : url
    return valid.test(path) ? path : ''
  }
  let cached = ''
  try {
    const saved = sessionStorage.getItem(key)
    if (saved?.startsWith(id + ':')) cached = saved.slice(id.length + 1)
  } catch {}
  let path = valid.test(cached) ? cached : ''
  const picker = document.getElementById('calling-cards-vue')
  if (picker) {
    // A filtered tab might not include the current selection.
    for (const input of picker.querySelectorAll(
      '.calling-card-block-unlocked .calling-card-selected-checkbox input:enabled',
    )) {
      const cover = input
        .closest('.calling-card-block-unlocked')
        .querySelector('.calling-card-cover')
      const src = art(cover?.style.backgroundImage)
      if (input.checked) {
        path = src
        break
      }
      if (src === path) path = ''
    }
  } else {
    for (const link of document.querySelectorAll(
      '.roster-item .roster-member-header a[href], tr.roster-row .username-row a[href], .skill-play-match-user a.skill-play-match-username[href]',
    )) {
      if (memberId(link) !== id) continue
      const row = link.closest('.roster-item, tr')
      if (!row) continue
      const stats = row.matches('.roster-item')
        ? row.querySelector('.roster-member-stats.hidden-xs')
        : row
      if (!stats) continue
      path = art(
        stats.style.getPropertyValue('--skill-play-calling-card-desktop') ||
          stats.style.backgroundImage,
      )
      break
    }
  }
  if (path !== cached) {
    try {
      if (path) sessionStorage.setItem(key, id + ':' + path)
      else sessionStorage.removeItem(key)
    } catch {}
  }
  return path
}

function tvRememberMemberCard() {
  if (
    !document.querySelector(
      '#calling-cards-vue, .roster-item, tr.roster-row, .skill-play-match-user',
    )
  )
    return
  tvMemberCard(tvAccountControls().drawer)
}

function tvAccountSnapshot() {
  const { drawer, bell, chat } = tvAccountControls()
  const text = node => node?.textContent.trim() || ''
  const count = node => (/^\d{1,5}\+?$/.test(text(node)) ? text(node) : '')
  const amount = text(drawer?.querySelector('.sidebar-user-cash-item:first-child > :first-child'))
  const member =
    text(drawer?.querySelector('.user-block-username .username')) ||
    text(document.querySelector('#header-vue .header-user-avatar.show-avatar span'))
  const guest = {}
  if (!drawer) {
    for (const link of document.querySelectorAll(
      '#header-vue .header-actions-not-logged:not([v-if]) a[href],.cmg-drawer .sidebar-loaded:not(.sidebar-loaded-authorized) .sign-in-block a[href]',
    )) {
      if (link.origin !== location.origin || link.closest('[v-cloak]') || link.search || link.hash)
        continue
      const route = /^\/(?:[a-z]{2}\/)?(login|register)\/?$/.exec(link.pathname)
      if (route) guest[route[1]] = link.pathname
    }
  }
  const paths = new Set()
  for (const link of drawer?.querySelectorAll('a[href]') || []) {
    if (link.origin === location.origin && !link.search && !link.hash) paths.add(link.pathname)
  }
  return {
    account: !!drawer,
    securityNotice: tvSecurityNotice(),
    avatar: drawer ? tvMemberAvatar() : '',
    login: guest.login || '',
    register: guest.register || '',
    invites: !!drawer?.querySelector('a[href="/team-manage#invites"]'),
    initials:
      drawer && !member.includes('<%') ? [...member].slice(0, 2).join('').toUpperCase() : '',
    balance: /^\$\s*\d[\d,]*(?:\.\d{1,2})?$/.test(amount)
      ? document.documentElement.hasAttribute('data-tv-hide-balance')
        ? '••••'
        : amount
      : '',
    matches: [...paths].some(path =>
      /^\/my-matches(?:\/(?:all|tournaments|wagers|ladders|arena))?\/?$/.test(path),
    ),
    teams: paths.has('/team-manage'),
    notifications: !!bell,
    unread: count(bell?.querySelector('.count-notifications')),
    chat: !!chat,
    // The Sent and Received friend request sections reuse the badge class.
    chats: count(chat?.querySelector('.chat-panel-open-button .unseen-chats-number')),
  }
}

// Keep CMG's anchors and their event handlers. Only the artwork is temporary.
const tvDrawerGlyphs = [
  [
    '.sidebar-profile-link,[href^="/profile/"]',
    'M15.75 8a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 1 1 7.5 0ZM4.5 20c.5-3.6 3.6-5.5 7.5-5.5s7 1.9 7.5 5.5',
  ],
  [
    '[href="/my-matches"]',
    'M3 3l4 1 11 11-3 3L4 7zM13 20l7-7m-3.5 3.5 4 4M14.5 6.5 17 4l4-1-1 4-2.5 2.5M10 14l-3 3m-3-4 7 7m-3.5-3.5-4 4',
  ],
  [
    '[href="/team-manage"]',
    'M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM2.5 19.5v-1c0-2.6 2.8-4.5 6.5-4.5s6.5 1.9 6.5 4.5v1M16 5a3.2 3.2 0 0 1 0 6.3m2 3.2c2 .8 3.5 2.1 3.5 4.5',
  ],
  [
    '[href="/team-manage#invites"]',
    'M13 5H4Q2.5 5 2.5 7v11q0 1.5 2 1.5H19q2 0 2-2V12M3 7l8.5 6 4.5-3M19 3v6m-3-3h6',
  ],
  [
    '[href*="overlay"],:has(.sidebar-image-icon-stream-overlay)',
    'M19 4H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2ZM12 10h6v4h-6zM9 20h6',
  ],
  [
    '[href*="calling-cards"],:has(.sidebar-image-icon-calling-cards)',
    'M3 8h18v12H3zM6 4h12M3 17l5-5 4 4 2-2 6 6M16.5 11.5h.1',
  ],
  [
    '[href*="cheat"],[href*="report"],:has([mi-name="remove_circle"])',
    'M12 2.5 20 6v5q0 6-8 10.5Q4 17 4 11V6zM12 8v4m0 3.4v.1',
  ],
  ['[href*="/tickets"]', 'M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6zM14 5v2m0 4v2m0 4v2'],
  [
    '[href*="claim"],[href*="prize"],:has([mi-name="money"])',
    'M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v2c0 3 2 5 5 5m9-7h4v2c0 3-2 5-5 5m-4 2v6m-4 1h8',
  ],
  ['[href="/bank"]', 'M3 9l9-6 9 6H3Zm3 3v5m6-5v5m6-5v5M3 20h18'],
  [
    '[href*="purchased"],[href*="orders"],:has([mi-name="shopping_basket"])',
    'M5 7h14l1.5 14h-17zM9 10V6a3 3 0 0 1 6 0v4',
  ],
  [
    '[href="/account-manage"]',
    'M3 7h4m6 0h8M3 17h8m6 0h4M13 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm4 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  ],
  [
    '[href*="logout"],[href*="log-out"],:has([mi-name="exit_to_app"],[mi-name="subdirectory_arrow_left"])',
    'M12 4H5v16h7m-2-8h11m-5-5 5 5-5 5',
  ],
]
function tvDrawerIcon(target, d) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('class', 'tv-drawer-icon')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('viewBox', '0 0 24 24')
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', d)
  svg.append(path)
  target.prepend(svg)
  return svg
}

// A manual popover lifts the existing component without reparenting its
// fields or reconstructing its links. No message supplies a selector or URL.
function tvCreateControl() {
  const area = document.querySelector('.matchfinder-actions .create-match-matchfinder')
  const control = area?.querySelector(
    'a.create-match-button[href],button.create-match-button,button.matchfinder-action-button',
  )
  return control?.getClientRects().length && !control.matches(':disabled,[aria-disabled=true]')
    ? area
    : null
}
function tvOpenPanel(shell, kind, release, openDisplay) {
  const navigation = shell.hasAttribute('data-tv-mast')
  const { drawer, bell, chat } = tvAccountControls()
  const create =
    kind === 'create' && shell.hasAttribute('data-team-view-home') ? tvCreateControl() : null
  const notice =
    kind === 'security' && !navigation && tvSecurityNotice()
      ? document.querySelector('.no-two-fa-ribbon')
      : null
  const panel =
    notice ||
    create ||
    (kind === 'account' || kind === 'wallet'
      ? drawer
      : kind === 'notifications'
        ? bell
        : kind === 'chat'
          ? chat
          : null)
  if (
    !panel?.showPopover ||
    panel.hasAttribute('popover') ||
    (!navigation && !shell.matches(':modal,[open][data-tv-inline]')) ||
    document.querySelector('dialog[open]:not([data-team-view-home],[data-tv-mast])')
  )
    return null
  const events = new AbortController()
  const capture = { capture: true, signal: events.signal }
  const close = document.createElement('button')
  close.type = 'button'
  close.dataset.tvPanelClose = ''
  close.setAttribute('aria-label', 'Close panel')
  close.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m5 5 14 14M19 5 5 19"/></svg>'
  const hidden = panel.getAttribute('aria-hidden')
  let finished = false,
    observed = false,
    requestedChat = false,
    timer
  let portrait, card, cardHeader, cardOwner
  const announcements = panel === chat ? tvChatOffers(chat) : null
  const friends = panel === chat ? tvChatFriends(chat, temporary, capture) : null
  const annotations = []
  const ready = () =>
    panel === notice ||
    panel === create ||
    panel === drawer ||
    (panel === bell
      ? panel.querySelector('.notification-header-container:not(.notification-fade-leave-active)')
      : panel.querySelector('.chat-panel.is-opened'))
  function dismiss(restore = true) {
    if (finished) return
    finished = true
    clearTimeout(timer)
    observer.disconnect()
    events.abort()
    if (panel.matches(':popover-open')) panel.hidePopover()
    restoreChatControls()
    restoreChatNames()
    for (const row of chatEvents.values()) row.remove()
    announcements?.dispose()
    friends?.dispose()
    close.remove()
    portrait?.remove()
    card?.remove()
    for (const label of annotations) label.remove()
    for (const [el, attrs] of saved)
      for (const [key, value] of attrs) {
        if (value === null) el.removeAttribute(key)
        else el.setAttribute(key, value)
      }
    panel.removeAttribute('popover')
    panel.removeAttribute('data-tv-panel')
    if (hidden !== null) panel.setAttribute('aria-hidden', hidden)
    shell.removeAttribute('data-tv-behind')
    if (panel === bell && ready()) panel.querySelector('.header-notifications')?.click()
    if (panel === chat && ready()) panel.querySelector('.chat-panel .chat-close-button')?.click()
    release(restore, requestedChat && !observed && !ready() ? chat : null)
    if (
      restore &&
      shell.isConnected &&
      shell.open &&
      !navigation &&
      !shell.hasAttribute('data-tv-inline')
    ) {
      shell.close()
      if (!document.querySelector('dialog[open]')) {
        shell.showModal()
        shell.querySelector('iframe').focus()
      }
    }
  }
  // CMG's minimize action returns to the list with the composer mounted.
  // Preserve its native close/support behavior and restore all attributes.
  let expandedChat, chatHeader
  const chatAttrs = []
  const matchLink = document.createElement('a')
  matchLink.className = 'tv-chat-match-details'
  matchLink.target = '_blank'
  matchLink.rel = 'noopener noreferrer'
  matchLink.innerHTML = '<strong></strong><span>Match details</span>'
  matchLink.addEventListener('click', event => event.stopPropagation())
  function updateMatchLink(header, name) {
    // The chat list knows which match owns this conversation. Two active
    // games can share the same title, so never infer the URL from the tab.
    const source = name?.closest('.chat-preview-match')?.querySelector('a.match-details-link[href]')
    const raw = source?.getAttribute('href')?.trim()
    let url
    try {
      if (raw) url = new URL(raw, location.href)
    } catch {}
    if (
      !url ||
      url.protocol !== 'https:' ||
      !/^(?:www\.)?checkmategaming\.com$/.test(url.hostname) ||
      url.username ||
      url.password ||
      url.port ||
      raw.startsWith('#') ||
      raw.startsWith('?') ||
      !/^\/(?:cmg-arena\/matches\/[a-z0-9-]+|matches-ladder-\d+-match-view-\d+)\/?$/i.test(
        url.pathname,
      ) ||
      !header.dataset.tvConversation ||
      header.closest('.minimized-window') ||
      header.querySelector(
        '.chat-window-preview,.private-chat-name,.toggle-menu-chat-window,.match-details-link',
      )
    ) {
      matchLink.remove()
      return
    }
    const heading = matchLink.firstElementChild
    if (heading.textContent !== header.dataset.tvConversation)
      heading.textContent = header.dataset.tvConversation
    if (matchLink.href !== url.href) matchLink.href = url.href
    if (matchLink.parentElement !== header) header.insertBefore(matchLink, header.firstChild)
  }
  const chatNames = new Set()
  function restoreChatNames() {
    for (const name of chatNames) {
      delete name.dataset.tvChatKind
      delete name.dataset.tvChatGame
      if (name.hasAttribute('data-tv-chat-link')) {
        name.removeAttribute('role')
        name.removeAttribute('tabindex')
        delete name.dataset.tvChatLink
      }
    }
    chatNames.clear()
  }
  function matchPreviews() {
    for (const name of chat.querySelectorAll('.chat-preview-match .chat-preview-name')) {
      chatNames.add(name)
      const text = name.textContent.trim()
      const arena = /^CMG Arena\s*[—–-]\s*(.+)$/i.exec(text)
      const ladder = /^(.+?)\s+-\s+(\d+)vs(\d+)$/i.exec(text)
      if (arena || ladder) {
        name.dataset.tvChatKind = arena ? 'Arena' : ladder[2] + 'v' + ladder[3]
        name.dataset.tvChatGame = (arena || ladder)[1].replace(/^Call of Duty:?\s+/i, '')
      } else {
        delete name.dataset.tvChatKind
        delete name.dataset.tvChatGame
      }
      if (name.matches('a:not([href],[role],[tabindex])')) {
        name.dataset.tvChatLink = ''
        name.setAttribute('role', 'button')
        name.tabIndex = 0
      }
    }
  }
  function restoreChatControls() {
    for (const [el, name, prior] of chatAttrs.splice(0)) {
      if (prior === null) el.removeAttribute(name)
      else el.setAttribute(name, prior)
    }
    matchLink.remove()
    chatHeader?.removeAttribute('data-tv-conversation')
    chatHeader = null
  }
  // Keep Vue's original text and timestamp intact, including on recycled rows.
  const chatEvents = new Map()
  function updateChatEvent(event) {
    const body = event.querySelector(':scope > .event-text')
    const date = event.querySelector(':scope > .event-date')
    const text = body?.textContent.trim().replace(/\s+/g, ' ')
    const stamp = date?.textContent.trim().replace(/\s+/g, ' ')
    const previous = chatEvents.get(event)
    const plain =
      body &&
      date &&
      !body.querySelector(':not(span,b,strong),[role],[tabindex]') &&
      !date.querySelector(':not(span),[role],[tabindex]')
    const time = plain && stamp.match(/, (\d{1,2}:\d\d(?::\d\d)?(?: [AP]M)?)$/i)
    const report = text?.match(
      /^(.+) \((Team \d+)\) has reported their (win|loss) for the match\.$/,
    )
    if (!time || (!report && text !== 'Chat is ending')) {
      previous?.remove()
      chatEvents.delete(event)
      return
    }
    if (
      previous?.parentNode === event &&
      previous.dataset.source === text &&
      previous.lastChild.title === stamp
    )
      return
    const row = document.createElement('span')
    row.className = 'tv-chat-report'
    row.dataset.source = text
    row.dataset.kind = report?.[3] || 'ending'
    const field = value => {
      const span = document.createElement('span')
      span.textContent = value
      row.append(span)
      return span
    }
    if (report) {
      field(report[2]).dataset.tvReportTeam = report[2].slice(5)
      const player = field(report[1])
      player.className = 'tv-chat-reporter'
      player.title = report[1]
      const result = field(report[3] === 'win' ? 'Win' : 'Loss')
      result.className = 'tv-chat-result'
      result.title = 'Reported ' + report[3]
    } else field(text)
    const clock = field('')
    clock.title = stamp
    const short = document.createElement('span')
    short.setAttribute('aria-hidden', 'true')
    short.textContent = time[1]
    const full = document.createElement('span')
    full.textContent = stamp
    clock.append(short, full)
    previous?.remove()
    event.append(row)
    chatEvents.set(event, row)
  }
  const composerActions = [
    ['.chat-window-load-more', 'Load earlier messages'],
    ['.chat-textarea-translation-toggle', 'Translate message'],
    ['.chat-textarea-send-message', 'Send message'],
  ]
  function chatControls() {
    // CMG renders its disclosure controls as plain divs. Give keyboard users
    // the same actions while the panel is open, without replacing Vue nodes.
    for (const item of chat.querySelectorAll(
      '.chat-panel div.chat-accordion-menu,.chat-panel .chat-lobby-list-item,.chat-menu-button,.chat-menu-options > div',
    )) {
      if (item.matches('button,a,input') || item.querySelector('button,a[href],input')) continue
      temporary(item, 'role', 'button')
      temporary(item, 'tabindex', '0')
      if (item.matches('.chat-accordion-menu'))
        temporary(item, 'aria-expanded', String(item.classList.contains('is-opened')))
      if (item.matches('.chat-menu-button')) {
        temporary(item, 'aria-label', 'Chat options')
        temporary(
          item,
          'aria-expanded',
          String(!!chat.querySelector('.chat-menu-options')?.getClientRects().length),
        )
      }
    }
    const search = chat.querySelector('.chat-search input')
    if (search && !search.hasAttribute('aria-label'))
      temporary(search, 'aria-label', 'Search chats')
    const header = chat.querySelector('.chat-window:not(.chat-panel-closed) .chat-window-header')
    if (header !== chatHeader || chatAttrs.some(([el]) => !el.isConnected)) {
      restoreChatControls()
      chatHeader = header
      for (const control of header?.querySelectorAll('.close-chat-window') || []) {
        for (const key of ['role', 'tabindex', 'aria-label', 'title'])
          chatAttrs.push([control, key, control.getAttribute(key)])
        control.setAttribute('role', 'button')
        control.tabIndex = 0
      }
    }
    for (const [event, row] of chatEvents)
      if (!header || !chat.contains(event)) {
        row.remove()
        chatEvents.delete(event)
      }
    if (!header) return
    for (const [selector, label] of composerActions) {
      for (const item of chat.querySelectorAll(selector)) {
        if (item.matches('button,a[href],input') || item.querySelector('button,a[href],input'))
          continue
        temporary(item, 'role', 'button')
        temporary(item, 'tabindex', '0')
        temporary(item, 'aria-label', label)
        if (item.matches('.chat-textarea-send-message')) {
          temporary(item, 'aria-disabled', String(!item.classList.contains('valid-input')))
        }
      }
    }
    // CMG can leave whitespace in the match-start text when there is no announcement.
    for (const event of chat.querySelectorAll('.chat-window-messages-wrapper .event-container')) {
      updateChatEvent(event)
      event.toggleAttribute(
        'data-tv-date-only',
        !event.querySelector('.event-text')?.textContent.trim() &&
          !!event.querySelector('.event-date'),
      )
    }
    const active = chat.querySelectorAll(
      '.chat-preview-match.active-chat-list-item .chat-preview-name',
    )
    const name = active.length === 1 ? active[0] : null
    if (name?.dataset.tvChatGame)
      header.dataset.tvConversation = name.dataset.tvChatKind + ' · ' + name.dataset.tvChatGame
    else delete header.dataset.tvConversation
    updateMatchLink(header, name)
    const minimized = header.closest('.minimized-window')
    for (const control of header.querySelectorAll('.close-chat-window')) {
      const label = control.classList.contains('minimize-window')
        ? minimized
          ? 'Resume conversation'
          : 'Back to chats'
        : 'Close conversation'
      if (control.title !== label) {
        control.setAttribute('aria-label', label)
        control.title = label
      }
    }
  }
  const locale = '.language-switcher-mobile.language-switcher-user-menu'
  const trigger = locale + ' > .mdl-button'
  const option = locale + ' .language-switcher-menu > .mdl-button'
  const saved = new Map()
  function temporary(el, key, value) {
    if (!saved.has(el)) saved.set(el, new Map())
    const record = saved.get(el)
    if (!record.has(key)) record.set(key, el.getAttribute(key))
    if (el.getAttribute(key) !== value) el.setAttribute(key, value)
  }
  function decorateDrawer() {
    const hint = (el, text, path) => {
      if (!el || el.querySelector(':scope > .tv-control-note')) return
      const label = document.createElement('small')
      label.className = 'tv-control-note'
      label.textContent = text
      tvDrawerIcon(label, path)
      el.append(label)
      annotations.push(label)
    }
    const cash = drawer.querySelector('.sidebar-user-cash-item:first-child')
    const menu = drawer.querySelector('.cmg-navigation')
    if (openDisplay && menu && !menu.querySelector('[data-tv-display]')) {
      const settings = document.createElement('button')
      settings.type = 'button'
      settings.className = 'mdl-navigation__link'
      settings.dataset.tvDisplay = ''
      settings.textContent = 'Display settings'
      settings.setAttribute('aria-haspopup', 'dialog')
      tvDrawerIcon(
        settings,
        'M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM12 18v3m-4 0h8M6 9h12M6 13h7',
      )
      settings.onclick = event => {
        event.stopPropagation()
        dismiss()
        openDisplay()
      }
      const signOut = menu.querySelector('a:has([mi-name=subdirectory_arrow_left])')
      if (signOut) signOut.before(settings)
      else menu.append(settings)
      annotations.push(settings)
    }
    if (cash?.firstElementChild?.textContent.trim().startsWith('$'))
      hint(
        cash,
        'Cash balance',
        'M4 7l13-4v4M5 7h15v13H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM20 11h-5v5h5',
      )
    const credits = drawer.querySelector('.sidebar-user-cash-item:nth-child(2)')
    if (/credit/i.test(credits?.querySelector('.cash-link')?.textContent || ''))
      hint(
        credits,
        'Credits',
        'M20 7a8 3.5 0 1 1-16 0 8 3.5 0 0 1 16 0ZM4 7v10a8 3.5 0 0 0 16 0V7m0 5a8 3.5 0 0 1-16 0',
      )
    const name = drawer.querySelector('.user-block-username')
    const profile = name?.querySelector('.username a[href]')
    const header = name?.closest('.user-block')
    if (header !== cardHeader || profile?.href !== cardOwner) {
      cardHeader = header
      cardOwner = profile?.href
      card?.remove()
      const path = header && tvMemberCard(drawer)
      if (path) {
        const image = document.createElement('img')
        image.className = 'tv-member-card'
        image.alt = ''
        image.referrerPolicy = 'no-referrer'
        image.onload = () => {
          if (!finished && card === image) header.prepend(image)
        }
        card = image
        image.src = location.origin + path
      }
    }
    const duplicate = menu?.querySelector('a.sidebar-profile-link, a[href^="/profile/"]')
    if (profile && profile.textContent.trim()) {
      const label = duplicate?.querySelector('span')?.textContent.trim()
      temporary(profile, 'data-tv-profile', label && label !== 'Profile' ? label : 'View profile')
    }
    if (profile && duplicate?.href === profile.href && profile.textContent.trim())
      temporary(duplicate, 'data-tv-duplicate-profile', '')
    else duplicate?.removeAttribute('data-tv-duplicate-profile')
    const toggle = header?.querySelector('.wager-mode-switcher input')
    const caption = header?.querySelector('.wager-mode-switcher > span')?.textContent.trim()
    if (
      toggle &&
      caption &&
      !toggle.hasAttribute('aria-label') &&
      !toggle.hasAttribute('aria-labelledby')
    )
      temporary(toggle, 'aria-label', caption)
    const src = tvMemberAvatar()
    if (name && src && (portrait?.parentNode !== name || portrait.src !== src)) {
      portrait?.remove()
      portrait = document.createElement('img')
      portrait.className = 'tv-member-avatar'
      portrait.alt = ''
      portrait.src = src
      name.prepend(portrait)
    }
  }
  function check() {
    if (!panel.isConnected || !panel.matches(':popover-open')) return dismiss()
    const firstChatOpen = panel === chat && !observed
    if (ready()) observed = true
    else if (observed) return dismiss()
    else if (panel === chat) return
    if (panel === drawer) {
      if (tvAccountControls().drawer !== panel) return dismiss()
      decorateDrawer()
      for (const item of drawer.querySelectorAll(trigger + ',' + option)) {
        if (item.localName === 'div') {
          temporary(item, 'role', 'button')
          temporary(item, 'tabindex', '0')
        }
        if (item.matches(trigger))
          temporary(
            item,
            'aria-expanded',
            String(!!drawer.querySelector(option)?.getClientRects().length),
          )
      }
      for (const link of panel.querySelectorAll(
        '.cmg-navigation > .mdl-navigation__link:not(:has(> .tv-drawer-icon))',
      )) {
        const glyph = tvDrawerGlyphs.find(([selector]) => link.matches(selector))
        annotations.push(tvDrawerIcon(link, glyph?.[1] || 'M9 6l6 6-6 6'))
      }
    }
    if (panel === chat) {
      announcements.sync()
      friends.sync()
      matchPreviews()
      chatControls()
      const expanded = chat.querySelector('.chat-window:not(.chat-panel-closed,.minimized-window)')
      if (expanded !== expandedChat) {
        expandedChat = expanded
        if (expanded) expanded.querySelector('.chat-window-input')?.focus({ preventScroll: true })
        else if (observed) close.focus({ preventScroll: true })
      }
      if (firstChatOpen && !expandedChat) {
        const search = chat.querySelector('.chat-search input:enabled')
        const target = search?.getClientRects().length ? search : close
        target.focus({ preventScroll: true })
      }
    }
  }
  const observer = new MutationObserver(records => {
    // Keep the outer observer for Vue replacing the entire panel. While chat
    // is open, a scoreboard or clock update cannot change its report rows.
    if (
      panel === chat &&
      panel.isConnected &&
      panel.matches(':popover-open') &&
      !records.some(record => panel.contains(record.target))
    )
      return
    check()
  })
  if (shell.matches(':modal')) {
    shell.close()
    shell.dataset.tvBehind = ''
    shell.show()
  }
  // Toggling inert on either shell can leave Chromium targeting the iframe
  // element instead of its contents on the next click. The popover backdrop
  // and Tab handler already block pointer and keyboard access behind it.
  const frame = shell.querySelector('iframe')
  if (frame) temporary(frame, 'tabindex', '-1')
  panel.dataset.tvPanel = kind
  panel.removeAttribute('aria-hidden')
  panel.setAttribute('popover', 'manual')
  try {
    panel.showPopover()
  } catch {
    dismiss()
    return null
  }
  if (!ready()) {
    if (panel === bell) panel.querySelector('.header-notifications').click()
    if (panel === chat) {
      requestedChat = true
      panel.querySelector('.chat-panel-open-button').click()
    }
  }
  panel.append(close)
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class', 'popover'],
  })
  if (panel === drawer)
    observer.observe(drawer, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'popover', 'href'],
    })
  if (panel === chat) {
    observer.observe(chat, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['class', 'popover', 'href'],
    })
    const options = chat.querySelector('.chat-menu-options')
    if (options)
      observer.observe(options, { attributes: true, attributeFilter: ['style', 'class'] })
  }
  check()
  if (finished) return null
  timer = setTimeout(() => {
    if (!ready()) dismiss()
  }, 1500)
  if (panel !== chat || !observed) {
    if (panel === drawer) {
      temporary(panel, 'tabindex', '-1')
      temporary(panel, 'aria-label', kind === 'wallet' ? 'Wallet' : 'Account')
    }
    const initial = panel === drawer ? panel : close
    initial.focus({ preventScroll: true })
  }
  temporary(shell, 'aria-hidden', 'true')
  if (panel === drawer) panel.scrollTop = 0
  document.addEventListener(
    'click',
    e => {
      if (friends?.blockOutsideClick(e)) return
      if (document.querySelector('dialog[open]:not([data-team-view-home],[data-tv-mast])')) return
      const rect = panel.getBoundingClientRect()
      const outside =
        !panel.contains(e.target) ||
        (e.target === panel &&
          (e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom))
      // CMG toggles the bell on clicks anywhere in its dropdown. Let links and
      // support actions bubble normally, but keep scrolling and padding inert.
      if (
        panel === bell &&
        !outside &&
        !close.contains(e.target) &&
        !e.target.closest('a,button,.message-title,[role=button]')
      ) {
        e.stopPropagation()
        return
      }
      if (outside || close.contains(e.target)) {
        e.stopImmediatePropagation()
        e.preventDefault()
        dismiss()
      } else if (
        e.target.closest(
          '.user-block-username .cmgico-cancel-no-border,.chat-panel .chat-close-button',
        )
      ) {
        queueMicrotask(check)
        if (panel === drawer) dismiss()
      }
    },
    capture,
  )
  document.addEventListener(
    'keydown',
    e => {
      if (friends?.handleKey(e)) return
      if (document.querySelector('dialog[open]:not([data-team-view-home],[data-tv-mast])')) return
      if (panel === drawer && panel.contains(e.target)) {
        if (
          (e.key === 'Enter' || e.key === ' ') &&
          e.target.localName === 'div' &&
          e.target.matches(trigger + ',' + option)
        ) {
          e.preventDefault()
          e.stopImmediatePropagation()
          if (!e.repeat) e.target.click()
          return
        }
        const toggle = panel.querySelector(trigger)
        if (e.key === 'Escape' && toggle && panel.querySelector(option)?.getClientRects().length) {
          e.preventDefault()
          e.stopImmediatePropagation()
          toggle.click()
          toggle.focus({ preventScroll: true })
          return
        }
      }
      if (
        panel === chat &&
        e.key === 'Escape' &&
        panel.querySelector('.chat-menu-options')?.getClientRects().length
      ) {
        const options = panel.querySelector('.chat-menu-button')
        if (options) {
          e.preventDefault()
          e.stopImmediatePropagation()
          options.click()
          options.focus({ preventScroll: true })
          return
        }
      }
      if (
        panel === chat &&
        !e.isComposing &&
        !e.altKey &&
        !e.metaKey &&
        !e.ctrlKey &&
        (e.key === 'Enter' || e.key === ' ') &&
        panel.contains(e.target) &&
        (e.target.matches?.(
          '.chat-window-header .close-chat-window[role=button],[data-tv-chat-link],.chat-notification-close[role=button],div.chat-accordion-menu[role=button],div.chat-lobby-list-item[role=button],div.chat-menu-button[role=button],.chat-menu-options > div[role=button],.accepted-friend span.friend-name[role=button]',
        ) ||
          (e.target.matches?.('[role=button]:not(button,a,input)') &&
            composerActions.some(([selector]) => e.target.matches(selector))))
      ) {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (
          !e.repeat &&
          !e.target.matches('[aria-disabled=true],.chat-textarea-send-message:not(.valid-input)')
        )
          e.target.click()
        return
      }
      if (e.key === 'Escape') {
        // A disclosure in a message gets the first Escape. Leave the
        // conversation open and return focus to that message's control.
        if (
          panel === chat &&
          e.target.closest(
            '.tv-chat-preview:has(.tv-chat-details[aria-expanded=true]),.tv-chat-library:has([aria-expanded=true])',
          )
        )
          return
        e.preventDefault()
        e.stopImmediatePropagation()
        dismiss()
      } else if (e.key === 'Tab') {
        const items = [
          ...panel.querySelectorAll('a[href],button,input,select,textarea,[tabindex]'),
        ].filter(
          el =>
            el.tabIndex >= 0 &&
            !el.matches(':disabled') &&
            el.getClientRects().length &&
            getComputedStyle(el).visibility === 'visible',
        )
        if (
          (e.shiftKey && (e.target === panel || e.target === items[0])) ||
          (!e.shiftKey && e.target === items.at(-1))
        ) {
          e.preventDefault()
          items[e.shiftKey ? items.length - 1 : 0]?.focus()
        }
      }
    },
    capture,
  )
  return dismiss
}
