// Only explicitly recognized public navigation destinations cross the frame boundary.
// Native pages use the same extension document with only its navigation
// exposed. The center of the viewport stays in CMG's original document.
function openHome(board, navigation) {
  const arrival = typeof teamViewArrival === 'undefined' ? null : teamViewArrival
  const prior = document.querySelector('dialog[data-team-view-home]')
  if (prior) {
    if (prior.open) prior.close()
    else prior.dispatchEvent(new Event('close'))
    return ''
  }
  if (!navigation && !board && !/^\/(home\/?|dashboard\/?)?$/.test(location.pathname)) return 'H1'
  // showModal makes the entire host document inert. Even an empty native
  // slot needs to remain measurable and ready to receive input on first
  // fill. Home has separate desktop and phone nodes with the same ID.
  const playerSlots = '#pw-mobile-video,#pw-desktop-video,.pw-tag,.pw-pos-top.is-docked'
  const placements =
    '#top-leaderboard,#bottom-leaderboard,#top-med-rect,#bottom-med-rect,' +
    '#top-skyscraper,#bottom-skyscraper,.skill-play-ad-slot,' +
    playerSlots
  function needsNativeLayout() {
    return [...document.querySelectorAll(placements)].some(slot =>
      slot.checkVisibility({ visibilityProperty: true }),
    )
  }
  const origin = location.origin
  const routes = [
    '/cmg-arena',
    '/challenges',
    '/ladders',
    '/tournaments',
    '/leaderboards',
    '/articles',
    '/faq',
    '/free-tournaments',
    '/switcharoo',
    '/throwbacks',
    '/elite',
    '/contact',
    '/about',
    '/tickets',
    '/calling-cards',
    '/account-manage',
    '/bank',
    '/store',
  ]
  const available = [...document.links]
    .filter(a => a.origin === origin)
    .map(a => a.pathname.replace(/\/$/, ''))
  const paths = routes.filter(path => available.includes(path))
  if (!navigation && !board && (!paths.includes('/tournaments') || !paths.includes('/challenges')))
    return 'H1'
  const stopPromotions = typeof tvPromotions === 'function' ? tvPromotions() : null
  const chatLinks = typeof tvChatLinks === 'function' ? tvChatLinks() : null
  const dialog = document.createElement('dialog')
  if (navigation) dialog.dataset.tvMast = ''
  else dialog.dataset.teamViewHome = ''
  dialog.setAttribute('inert', '')
  dialog.setAttribute('aria-label', 'CMG competition dashboard')
  dialog.style.cssText =
    'position:fixed!important;inset:0!important;width:100vw!important;max-width:none!important;height:100dvh!important;max-height:none!important;padding:0!important;border:none!important;margin:0!important;background:#1a1a1a!important;overflow:hidden!important'
  const frame = document.createElement('iframe')
  frame.title = navigation ? 'CMG navigation' : 'Competition dashboard'
  if (navigation) {
    dialog.setAttribute('aria-label', frame.title)
    dialog.style.setProperty('background', 'transparent', 'important')
    dialog.style.setProperty('margin', '0', 'important')
    dialog.style.setProperty('clip-path', 'inset(0 0 99% 0)', 'important')
  }
  frame.style.cssText =
    'display:block!important;width:100%!important;height:100%!important;border:0!important'
  const base = chrome.runtime.getURL('home.html')
  const flags = paths.map(p => p.slice(1))
  if (board) flags.push(board.type)
  if (typeof tvAccountSnapshot === 'function') flags.push('account-controls')
  if (navigation) flags.push('native=' + navigation.view)
  if ((navigation || board) && typeof currentListing !== 'undefined' && currentListing) {
    flags.push(
      'game=' + currentListing.id,
      'platform=' + encodeURIComponent(currentListing.platform),
    )
  }
  // Pass only the presence of the visible account warning, never its contents.
  if (typeof tvSecurityNotice === 'function' && tvSecurityNotice()) flags.push('security-alert')
  frame.src = base + '#' + flags.join(',')
  const teamButton = () => document.querySelector('.my-teams-button')
  function teamLinks() {
    const button = teamButton()
    if (!button) return null
    const root = button.closest('.dropdown,.my-teams,.btn-group') || button.parentElement
    const links = new Map()
    for (const link of root.querySelectorAll('a[href]')) {
      const url = new URL(link.href)
      if (url.origin !== location.origin || !/^\/team\/\d+(?:\/[\w-]+)?\/?$/.test(url.pathname))
        continue
      const name = link.textContent.trim().replace(/\s+/g, ' ')
      if (name && name.length <= 100) links.set(url.pathname, name)
    }
    return [...links].map(([path, name]) => ({ path, name }))
  }
  const originalPage = location.pathname
  const samePage = navigation?.isCurrent || (() => location.pathname === originalPage)
  let timer, stop, closePanel, teamTimer, lastTeams, lastAccount, lastEvents
  // The cover and the frame have separate lifetimes. Keep the page usable
  // if the packaged renderer is slow, and give native interaction priority.
  const startup = new AbortController()
  function endStartup() {
    if (startup.signal.aborted) return
    clearTimeout(timer)
    startup.abort()
  }
  function abandon() {
    if (startup.signal.aborted) return
    if (navigation) navigation.exit()
    else cleanup()
  }
  let pressedPointer = null,
    pendingLayout = null
  function releasePointer(event) {
    if (pressedPointer === null || (event.type !== 'blur' && event.pointerId !== pressedPointer))
      return
    pressedPointer = null
    if (pendingLayout) {
      const next = pendingLayout
      pendingLayout = null
      requestAnimationFrame(() => {
        if (!startup.signal.aborted && samePage()) layout(next)
      })
    }
  }
  function nativeInput(event) {
    if (!event.isTrusted || !samePage()) return
    if (event.key === 'Escape') return abandon()
    // A toolbar toggle can restore the styled form before the header is
    // measured. Neither remove the form styles nor move a pressed button.
    if (navigation && event.target.closest?.('[data-tv-surface],[data-tv-native]')) {
      if (event.type === 'pointerdown' && event.isPrimary) pressedPointer = event.pointerId
      return
    }
    if (!arrival?.pending && !document.querySelector('dialog[open]')) abandon()
  }
  let chatRoot, chatFrame, teammates
  // CMG may still complete a native open after Escape. Consume that one
  // delayed response before the room observer can show the panel again.
  let cancelledChat, lateOpenTimer
  function clearCancellation() {
    clearTimeout(lateOpenTimer)
    document.removeEventListener('click', nativeChatRequest, true)
    cancelledChat = null
  }
  function nativeChatRequest(event) {
    if (event.target.closest?.('.chat-panel-open-button,[data-tv-room-action=chat]'))
      clearCancellation()
  }
  function openPanel(kind, opener) {
    if (!dialog.open || closePanel || !samePage() || typeof tvOpenPanel !== 'function') return
    if (kind === 'chat') clearCancellation()
    closePanel = tvOpenPanel(
      dialog,
      kind,
      (restore, pendingChat) => {
        closePanel = null
        if (!restore || !dialog.isConnected || !dialog.open || !samePage()) return
        if (pendingChat) {
          cancelledChat = pendingChat
          document.addEventListener('click', nativeChatRequest, true)
          lateOpenTimer = setTimeout(clearCancellation, 3000)
        }
        if (
          !opener?.isConnected ||
          document.querySelector('dialog[open]:not([data-team-view-home],[data-tv-mast])')
        )
          return
        opener.focus({ preventScroll: true })
        if (opener === frame) post({ panelClosed: kind })
      },
      () => post('openDisplay'),
    )
  }
  function syncNativeChat() {
    if ((!teammates && navigation?.view !== 'room') || typeof tvAccountControls !== 'function')
      return
    const { chat } = tvAccountControls()
    const opener = teammates?.sync(chat)
    const resume = document.querySelector('[data-tv-surface=room] [data-tv-room-chat]')
    // A match can arrive with a conversation selected but its list closed.
    // Keep the composer mounted and let the player bring it forward.
    if (resume) {
      resume.hidden = !chat?.querySelector('.chat-window')
      resume.onclick = () => openPanel('chat', resume)
    }
    // Match and tournament actions can open chat without using the masthead.
    // Lift the already open conversation without toggling CMG's button again.
    if (
      chat !== cancelledChat &&
      chat?.querySelector('.chat-panel.is-opened') &&
      !dialog.hasAttribute('data-tv-expanded')
    )
      openPanel('chat', opener)
  }
  function refreshLinks() {
    chatFrame = null
    if (!dialog.open || !samePage()) return
    chatRoot = document.getElementById('chat-component')
    chatLinks?.sync()
  }
  function publishTeams() {
    clearTimeout(teamTimer)
    teamTimer = null
    if (!dialog.open || !samePage()) return
    syncNativeChat()
    if (!chatFrame && chatRoot !== document.getElementById('chat-component')) refreshLinks()
    homeParty?.sync()
    if (typeof tvAccountSnapshot === 'function') {
      const account = tvAccountSnapshot()
      const next = JSON.stringify(account)
      if (lastAccount !== next) post({ account })
      lastAccount = next
    }
    if (!navigation && !board && typeof tvHomeEvents === 'function') {
      const schedule = tvHomeEvents()
      const next = JSON.stringify(schedule)
      if (lastEvents !== next) post({ schedule })
      lastEvents = next
    }
    const teams = teamLinks()
    const state = JSON.stringify(teams)
    if (lastTeams !== state) post({ teams })
    lastTeams = state
  }
  function avatarReady(event) {
    if (event.target.matches?.('#header-vue .header-user-avatar img')) publishTeams()
  }
  const teamObserver = new MutationObserver(records => {
    // Format new posts together before paint, independently of the slower
    // account snapshot. A dropdown interaction has no effect on the inbox.
    const chat = document.getElementById('chat-component')
    if (
      !chatFrame &&
      (chat !== chatRoot ||
        (chat &&
          records.some(
            ({ target }) =>
              chat.contains(target) &&
              !(
                target.parentElement?.closest('.tv-chat-library') ||
                target.matches?.('.tv-chat-library')
              ),
          )))
    ) {
      chatFrame = requestAnimationFrame(refreshLinks)
    }
    if (cancelledChat) {
      const close = cancelledChat.querySelector('.chat-panel.is-opened .chat-close-button')
      if (close && samePage() && cancelledChat.isConnected) {
        clearCancellation()
        close.click()
      }
    }
    if (
      chat &&
      chat === chatRoot &&
      records.every(({ target }) => {
        const el = target.nodeType === 1 ? target : target.parentElement
        return chat.contains(el) && el.closest('.chat-window-messages,.tv-chat-library')
      })
    )
      return
    if (!teamTimer) teamTimer = setTimeout(publishTeams, 150)
  })
  const root = document.documentElement
  const post = data => frame.contentWindow.postMessage(data, new URL(base).origin)
  const homeParty =
    !navigation && !board && typeof tvWatchHomeParty === 'function'
      ? tvWatchHomeParty(arenaParty => post({ arenaParty }))
      : null
  function applyTheme(theme) {
    root.dataset.tvTheme = theme
    if (!navigation)
      dialog.style.setProperty('background', theme === 'light' ? '#f5f6f2' : '#1a1a1a', 'important')
    if (dialog.open) post({ theme })
  }
  function applyDisplay(key, value) {
    if (!arrival?.syncDisplay) return
    const saved = arrival.syncDisplay(key, value)
    // Once prepared, the frame may still be waiting behind a CMG dialog.
    if (lastAccount === undefined) return
    const account = tvAccountSnapshot()
    lastAccount = JSON.stringify(account)
    post({ display: arrival.display, account, saved })
  }
  function syncPreferences() {
    if (arrival) applyTheme(arrival.theme())
    applyDisplay()
  }
  function changed(event) {
    if (event.key === arrival?.preference || event.key === null) applyTheme(arrival.theme())
    if (event.key === arrival?.displayKey || event.key === null) applyDisplay()
  }
  syncPreferences()
  window.addEventListener('storage', changed)
  window.addEventListener('pageshow', syncPreferences)
  // Inline units scroll with the document. If CMG docks a player or rail
  // across a navigation strip, move our frame clear of its entire box.
  let bars
  const docked = new Map()
  function fitNavigation() {
    if ((navigation && !bars) || !dialog.isConnected) return
    docked.clear()
    const { top, bottom } = bars || { top: 0, bottom: 0 }
    let above = 0,
      below = 0
    for (const slot of tracked) {
      if (!slot.checkVisibility({ visibilityProperty: true })) continue
      for (
        let el = slot;
        el && !el.matches('body,.mdl-layout,[data-tv-surface],[data-tv-home-slot]');
        el = el.parentElement
      ) {
        if (getComputedStyle(el).position !== 'fixed') continue
        const box = el.getBoundingClientRect()
        if (
          !box.width ||
          !box.height ||
          box.right <= 0 ||
          box.left >= innerWidth ||
          box.bottom <= 0 ||
          box.top >= innerHeight
        )
          break
        // Home covers the entire page, including any inset between the
        // player and the edge. Native pages expose only the navigation bars.
        if (navigation && box.top >= top && box.bottom <= innerHeight - bottom) break
        docked.set(el, box)
        if (box.top <= innerHeight - box.bottom) above = Math.max(above, Math.ceil(box.bottom))
        else below = Math.max(below, Math.ceil(innerHeight - box.top))
        break
      }
    }
    if (above + below + top + bottom >= innerHeight && (above || below))
      return navigation ? navigation.exit() : cleanup()
    if (navigation) {
      dialog.style.setProperty('top', above + 'px', 'important')
      dialog.style.setProperty('height', 'calc(100dvh - ' + (above + below) + 'px)', 'important')
      root.style.setProperty('--tv-top', top + above + 'px')
      root.style.setProperty('--tv-bottom', bottom + below + 'px')
    } else {
      // Keep the surrounding panel full screen. Only the player's actual
      // rectangle should expose CMG, never the controls beside it.
      frame.style.setProperty('margin-top', above + 'px', 'important')
      frame.style.setProperty('height', 'calc(100% - ' + (above + below) + 'px)', 'important')
    }
  }
  function layout({ top, bottom, expanded }) {
    if (!navigation || !dialog.open || !Number.isFinite(top) || !Number.isFinite(bottom)) return
    if (top < 40 || top > 280 || bottom < 0 || bottom > 150) return
    if (pressedPointer !== null && !startup.signal.aborted) {
      pendingLayout = { top, bottom, expanded }
      return
    }
    bars = { top, bottom }
    fitNavigation()
    if (!dialog.isConnected) return
    root.dataset.tvNavigation = ''
    endStartup()
    // The two strips are the only hit targets outside a picker or menu.
    const edge = 'calc(100% - ' + bottom + 'px)'
    const mask =
      'polygon(0 0,100% 0,100% ' +
      top +
      'px,0 ' +
      top +
      'px,0 ' +
      edge +
      ',100% ' +
      edge +
      ',100% 100%,0 100%)'
    dialog.style.setProperty('clip-path', expanded ? 'none' : mask, 'important')
    // Keep the iframe in place when menus close. Moving it out of the
    // browser's top layer can eat the next pointer event on narrow screens.
    dialog.toggleAttribute('data-tv-expanded', !!expanded)
    if (expanded) dialog.setAttribute('aria-modal', 'true')
    else dialog.removeAttribute('aria-modal')
    arrival?.finish()
  }
  function findFromStandings(e) {
    if (
      !e.isTrusted ||
      !e.target.closest?.('[data-tv-surface=rankings] .tv-ranking-find') ||
      !samePage() ||
      closePanel ||
      document.querySelector('dialog:modal')
    )
      return
    const query = document.querySelector('.tv-ranking-search input')?.value.trim()
    if (query) post({ findPlayer: query })
  }
  function shortcut(e) {
    if (
      (e.ctrlKey || e.metaKey) &&
      e.key.toLowerCase() === 'k' &&
      !closePanel &&
      !document.querySelector('dialog:modal')
    ) {
      e.preventDefault()
      post('picker')
    }
  }
  // Keep search in the CMG document. Only public names and verified profile
  // destinations reach the extension frame, never the full member records.
  let peopleRequest
  async function findPlayers({ query, key }) {
    if (typeof query !== 'string' || !Number.isSafeInteger(key)) return
    peopleRequest?.abort()
    if (query.length < 2 || query.length > 64 || /[\x00-\x1f]/.test(query)) return
    const request = (peopleRequest = new AbortController())
    const members = new Map()
    let failed = false
    try {
      const params = new URLSearchParams({ search_field: query })
      const response = await fetch('/api/core/search/members?' + params, {
        mode: 'same-origin',
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(6500)]),
      })
      if (!response.ok) throw Error('Search unavailable')
      const rows = await response.json()
      if (!Array.isArray(rows)) throw Error('Unexpected member results')
      for (const row of rows) {
        if (
          typeof row?.name !== 'string' ||
          !row.name.trim() ||
          row.name.length > 100 ||
          typeof row.profileUrl !== 'string'
        )
          continue
        let profile
        try {
          profile = new URL(row.profileUrl, location.origin)
        } catch {
          continue
        }
        const id = /^\/profile\/(\d{1,12})\/[\w.%~-]+\/?$/.exec(profile.pathname)?.[1]
        if (
          !id ||
          profile.username ||
          profile.password ||
          /%2f|%5c/i.test(profile.pathname) ||
          !['https://checkmategaming.com', 'https://www.checkmategaming.com'].includes(
            profile.origin,
          )
        )
          continue
        if (!members.has(id)) members.set(id, { id, name: row.name.trim(), path: profile.pathname })
      }
      if (rows.length && !members.size) failed = true
    } catch {
      failed = true
    }
    if (request.signal.aborted || !dialog.isConnected || !samePage()) return
    const term = query.toLowerCase()
    const quality = player =>
      player.name.toLowerCase() === term ? 0 : player.name.toLowerCase().startsWith(term) ? 1 : 2
    const players = [...members.values()].sort((a, b) => quality(a) - quality(b)).slice(0, 10)
    post({ playerResults: { key, players, failed } })
  }
  // Home and competition listings share the same frame. Leave the actual
  // CMG slots and all their children in place. The frame reserves space
  // in the scrollable content and reports its visible part as users scroll.
  const inline = new Set()
  const positionedStyles = new WeakMap()
  let lastSizes = '',
    sequence = 0
  function releaseSlot(slot) {
    lastSizes = ''
    inline.delete(slot)
    positionedStyles.delete(slot)
    slot.removeAttribute('data-tv-home-slot')
    slot.style.removeProperty('--tv-slot-y')
    if (!slot.style.length) slot.removeAttribute('style')
  }
  function fitHome() {
    if (!dialog.open) return
    const eligible = [...tracked].filter(
      el =>
        el.checkVisibility({ visibilityProperty: true }) && !el.parentElement?.closest(placements),
    )
    if (!eligible.length && !dialog.hasAttribute('data-tv-inline')) return
    if (!dialog.hasAttribute('data-tv-inline')) {
      dialog.dataset.tvInline = ''
      if (dialog.matches(':modal')) {
        dialog.close()
        dialog.show()
        frame.focus({ preventScroll: true })
      }
    }
    const rows = eligible.filter(el => {
      for (let parent = el; parent && parent !== document.body; parent = parent.parentElement) {
        if (parent === el && inline.has(el)) continue
        if (getComputedStyle(parent).position === 'fixed') return false
      }
      return true
    })
    const previous = [...inline]
    for (const el of inline) if (!rows.includes(el)) releaseSlot(el)
    if (rows.some((row, i) => previous[i] !== row)) {
      inline.clear()
      lastSizes = ''
    }
    for (const el of rows) {
      if (inline.has(el)) continue
      inline.add(el)
      el.dataset.tvHomeSlot = ''
    }
    fitNavigation()
    if (!dialog.isConnected) return
    const heights = rows.map(el => Math.ceil(el.getBoundingClientRect().height))
    const key = JSON.stringify([heights, innerWidth, innerHeight, [...docked.values()]])
    if (lastSizes === key) return
    lastSizes = key
    const revision = ++sequence
    if (!heights.length) positionSlots({ positions: [], revision, top: 0, bottom: 0 })
    post({ homeSlots: { heights, sequence: revision } })
  }
  function positionSlots({ positions, revision, top, bottom }) {
    if (
      !dialog.open ||
      !dialog.hasAttribute('data-tv-inline') ||
      revision !== sequence ||
      !Array.isArray(positions) ||
      positions.length !== inline.size ||
      !positions.every(Number.isFinite) ||
      !Number.isFinite(top) ||
      !Number.isFinite(bottom)
    )
      return
    const box = frame.getBoundingClientRect()
    const mask = ['0 0', '100% 0', '100% 100%', '0 100%', '0 0']
    for (const { left, top, right, bottom } of docked.values()) {
      mask.push(
        left + 'px ' + top + 'px',
        right + 'px ' + top + 'px',
        right + 'px ' + bottom + 'px',
        left + 'px ' + bottom + 'px',
        left + 'px ' + top + 'px',
        '0 0',
      )
    }
    let i = 0
    for (const slot of inline) {
      const y = positions[i++]
      const value = Math.round(y + box.top) + 'px'
      if (slot.style.getPropertyValue('--tv-slot-y') !== value) {
        slot.style.setProperty('--tv-slot-y', value)
        positionedStyles.set(slot, slot.getAttribute('style'))
      }
      const start = box.top + Math.max(top, y),
        end = box.top + Math.min(bottom, y + slot.offsetHeight)
      if (end > start)
        mask.push(
          '0 ' + start + 'px',
          '100% ' + start + 'px',
          '100% ' + end + 'px',
          '0 ' + end + 'px',
          '0 0',
        )
    }
    dialog.style.setProperty(
      'clip-path',
      mask.length > 5 ? 'polygon(evenodd,' + mask.join(',') + ')' : 'none',
      'important',
    )
  }
  function yieldToPlacement() {
    if (!dialog.isConnected) return
    if (navigation) fitNavigation()
    else fitHome()
  }
  const watched = navigation ? playerSlots : placements
  const tracked = new Set()
  const sizes = new ResizeObserver(yieldToPlacement)
  function trackPlacements() {
    sizes.disconnect()
    tracked.clear()
    for (const slot of document.querySelectorAll(watched)) {
      tracked.add(slot)
      sizes.observe(slot)
    }
    yieldToPlacement()
  }
  const placementObserver = new MutationObserver(records => {
    const relevant = node =>
      node.nodeType === 1 &&
      (tracked.has(node) || node.matches(watched) || node.querySelector(watched))
    for (const record of records) {
      // Scrolling updates only the offset. A real host change still triggers discovery.
      if (
        record.attributeName === 'style' &&
        positionedStyles.get(record.target) === record.target.getAttribute('style')
      )
        continue
      if (
        record.type === 'attributes'
          ? relevant(record.target)
          : [...record.addedNodes, ...record.removedNodes].some(relevant)
      )
        return trackPlacements()
    }
  })
  // CMG may show an offer as the frame loads. The masthead is non-modal
  // and can mount beneath it. The dashboard must wait its turn in the top layer.
  let waiting
  function present() {
    if (!dialog.isConnected || !samePage()) return cleanup()
    if (!navigation) endStartup()
    if (!navigation && document.querySelector('dialog[open]')) {
      arrival?.finish()
      if (!waiting) {
        waiting = new MutationObserver(present)
        waiting.observe(document.body, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ['open'],
        })
      }
      return
    }
    waiting?.disconnect()
    waiting = null
    for (const prop of ['display', 'opacity', 'pointer-events']) dialog.style.removeProperty(prop)
    dialog.removeAttribute('inert')
    if (navigation) {
      dialog.open = true
      post('measure')
      document.addEventListener('keydown', shortcut)
      document.addEventListener('click', findFromStandings)
      if (navigation.view === 'event') teammates = tvEventTeammates(openPanel, clearCancellation)
    } else {
      if (needsNativeLayout()) {
        dialog.show()
        fitHome()
      } else dialog.showModal()
      arrival?.finish()
      frame.focus()
    }
    document.addEventListener('load', avatarReady, true)
    window.addEventListener('pagehide', tvRememberMemberCard)
    teamObserver.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['href', 'class', 'data-username', 'data-tv-panel'],
    })
    publishTeams()
    if (board) stop = board.watch((rows, options) => post({ rows, ...options }), cleanup)
  }
  const receive = event => {
    if (event.source !== frame.contentWindow || event.origin !== new URL(base).origin) return
    // Send available header controls before exposing the frame. Keep the
    // snapshot off the URL and continue observing CMG for later updates.
    if (event.data === 'prepare' && !dialog.open && typeof tvAccountSnapshot === 'function') {
      const account = tvAccountSnapshot()
      lastAccount = JSON.stringify(account)
      post({ account, theme: root.dataset.tvTheme, display: arrival?.display, initial: true })
    } else if (event.data?.displayChange && dialog.open && samePage()) {
      const { key, value } = event.data.displayChange
      applyDisplay(key, value)
    } else if (
      arrival &&
      dialog.open &&
      (event.data?.theme === 'light' || event.data?.theme === 'dark')
    ) {
      const theme = event.data.theme
      applyTheme(theme)
      try {
        localStorage.setItem(arrival.preference, theme)
      } catch {}
    } else if (event.data === 'ready') {
      if (!dialog.open && !waiting) present()
    } else if (homeParty && typeof event.data?.watchParty === 'boolean' && samePage()) {
      homeParty.sync(event.data.watchParty)
    } else if (event.data?.playerSearch && dialog.open && samePage()) {
      findPlayers(event.data.playerSearch)
    } else if (!navigation && event.data?.homeSlotLayout) {
      positionSlots(event.data.homeSlotLayout)
    } else if (navigation && event.data?.layout) {
      layout(event.data.layout)
    } else if (
      navigation?.arenaMenuAt &&
      event.data?.arenaMenuHit &&
      samePage() &&
      dialog.open &&
      !dialog.hasAttribute('data-tv-expanded') &&
      !closePanel
    ) {
      const { x, y } = event.data.arenaMenuHit
      // Allow the newly clipped frame to leave the hit test before checking.
      if (Number.isFinite(x) && Number.isFinite(y))
        requestAnimationFrame(() => {
          if (
            dialog.isConnected &&
            dialog.open &&
            !dialog.hasAttribute('data-tv-expanded') &&
            !closePanel &&
            samePage()
          )
            navigation.arenaMenuAt(x, y)
        })
    } else if (
      event.data?.panel &&
      typeof tvOpenPanel === 'function' &&
      !closePanel &&
      samePage()
    ) {
      openPanel(event.data.panel, frame)
      if (!closePanel) publishTeams()
    } else if (event.data === 'teams' && samePage()) {
      const button = teamButton()
      if (!button) return
      dialog.close()
      button.scrollIntoView({ block: 'center' })
      button.focus({ preventScroll: true })
    } else if (board?.page && typeof event.data?.page === 'string' && samePage()) {
      board.page(event.data.page)
    } else if (board?.visit && typeof event.data?.tournament === 'string' && samePage()) {
      board.visit(event.data.tournament)
    } else if (board?.review && Number.isInteger(event.data?.review)) {
      board.review(event.data.review, cleanup)
    } else if (navigation && event.data === 'invite' && samePage()) {
      navigation.invite()
    }
  }
  function cleanup() {
    endStartup()
    waiting?.disconnect()
    placementObserver.disconnect()
    sizes.disconnect()
    for (const slot of inline) releaseSlot(slot)
    window.removeEventListener('resize', yieldToPlacement)
    homeParty?.stop()
    stopPromotions?.()
    chatLinks?.stop()
    peopleRequest?.abort()
    arrival?.finish()
    if (navigation) {
      document.removeEventListener('keydown', shortcut)
      document.removeEventListener('click', findFromStandings)
      root.removeAttribute('data-tv-navigation')
      root.style.removeProperty('--tv-top')
      root.style.removeProperty('--tv-bottom')
    }
    teamObserver.disconnect()
    cancelAnimationFrame(chatFrame)
    clearCancellation()
    teammates?.destroy()
    document.removeEventListener('load', avatarReady, true)
    window.removeEventListener('pagehide', tvRememberMemberCard)
    clearTimeout(teamTimer)
    closePanel?.(false)
    stop?.()
    window.removeEventListener('message', receive)
    window.removeEventListener('storage', changed)
    window.removeEventListener('pageshow', syncPreferences)
    dialog.remove()
  }
  // A native row review temporarily switches this same dialog to non-modal.
  // Escape closes overlays inside the frame, never the entire dashboard.
  dialog.addEventListener('cancel', event => event.preventDefault())
  dialog.addEventListener('close', () => {
    if (!dialog.open && dialog.isConnected) {
      if (navigation) navigation.exit()
      else cleanup()
    }
  })
  window.addEventListener('message', receive)
  for (const type of ['keydown', 'pointerdown', 'wheel']) {
    window.addEventListener(type, nativeInput, {
      capture: true,
      passive: true,
      signal: startup.signal,
    })
  }
  if (navigation)
    for (const type of ['pointerup', 'pointercancel', 'blur']) {
      window.addEventListener(type, releasePointer, {
        capture: type !== 'blur',
        passive: true,
        signal: startup.signal,
      })
    }
  window.addEventListener('pagehide', abandon, { signal: startup.signal })
  timer = setTimeout(abandon, 30000)
  // A closed dialog normally has no layout. Give the inert frame its real
  // viewport before the first measurement, without painting or taking input.
  dialog.style.setProperty('display', 'block', 'important')
  dialog.style.setProperty('opacity', '0', 'important')
  dialog.style.setProperty('pointer-events', 'none', 'important')
  dialog.append(frame)
  document.body.append(dialog)
  // Vue can add a placement or release a consent gate during startup or
  // after a responsive change. Only observe sizes on CMG's own hosts.
  placementObserver.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['id', 'class', 'style', 'hidden'],
  })
  window.addEventListener('resize', yieldToPlacement)
  trackPlacements()
  return navigation ? cleanup : 'ON'
}
