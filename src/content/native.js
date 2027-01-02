// Keep native forms, permissions and queue state in the document that owns them.
;(() => {
  const path = location.pathname.replace(/\/$/, '')
  const lobby = '/cmg-arena/call-of-duty-modern-warfare-4'
  const room = /^\/cmg-arena\/matches\/[a-z0-9-]+$/i.test(path)
  const team = /^\/team\/(\d+)(?:\/[^/]+)?$/.exec(path)
  const id = new URLSearchParams(location.search).get('team[id]')
  const manage = path === '/team-manage' && /^\d+$/.test(id)
  const rankings = path === '/leaderboards'
  const activityRoute = /^\/my-matches(?:\/(?:all|arena|wagers|ladders|tournaments))?\/?$/
  const activity = activityRoute.test(path)
  const eventPage =
    currentListing?.kind === 'tournaments' &&
    /^\/tournament\/[\w-]+\/[\w-]+\/[\w-]+-\d+$/.test(path)
  const teamList = path === '/team-manage' && !location.search
  const creating = path === '/team-create-new'
  const destination = typeof tvDestination === 'function' ? tvDestination(path) : null
  const isCurrent =
    destination?.isCurrent ||
    (() =>
      activity
        ? activityRoute.test(location.pathname)
        : location.pathname.replace(/\/$/, '') === path)
  const html = document.documentElement
  const finish = room && typeof tvArenaFinish === 'function' ? tvArenaFinish() : null
  let footer, releaseFooter
  let releaseSurface,
    veto,
    matchDialogs,
    inviteFocused = false
  let enabled = true,
    current,
    header,
    timer,
    unmount,
    arenaMenu
  const clear = () => {
    syncSecurityReminder(true)
    finish?.dismiss()
    releaseFooter?.()
    footer = releaseFooter = null
    releaseSurface?.()
    releaseSurface = null
    veto?.destroy()
    veto = null
    matchDialogs?.destroy()
    matchDialogs = null
    unmount?.()
    resetArenaMenu()
    arenaMenu = null
    unmount = null
    header?.remove()
    current?.removeAttribute('data-tv-surface')
    html.removeAttribute('data-tv-view')
    globalThis.teamViewCleanup?.()
    header = null
    current = null
  }
  function navigationView() {
    if (destination) return destination.view === 'ladderMatch' ? 'matches' : destination.view
    if (activity) return 'matches'
    if (rankings) return 'rankings'
    if (eventPage) return 'event'
    if (teamList || team || manage || creating) return 'teams'
    return room ? 'room' : 'arena'
  }
  function focusInvite() {
    if (path !== lobby) return
    current?.querySelector('.tv-party-invite[aria-expanded="false"]')?.click()
    const input = current?.querySelector('#skill-play-username:not([v-model])')
    const target = input?.getClientRects().length
      ? input
      : current?.querySelector('.invite-panel,.roster-panel')
    if (!target) return
    inviteFocused = target === input
    target.scrollIntoView({ block: 'center' })
    if (inviteFocused && !input.disabled) input.focus({ preventScroll: true })
  }
  // Only shorten CMG's stock reminder. Keep its original link, icon, Vue
  // handlers and any custom account warnings intact.
  let reminder
  function syncSecurityReminder(restore = false) {
    const message = restore
      ? null
      : document.querySelector(
          '.no-two-fa-ribbon:not([data-tv-panel]) .fa-ribbon-link .content-text',
        )
    const replacement = 'Two-factor authentication is off.'
    if (reminder) {
      const { text, original } = reminder
      if (text.data === replacement) {
        if (message?.contains(text)) return
        text.data = original
      }
      reminder = null
    }
    if (!message) return
    const stock =
      'you have not setup the two-factor authentication yet. enable it to avoid unauthorized access to your cmg account.'
    for (const text of message.childNodes) {
      if (
        text.nodeType !== Node.TEXT_NODE ||
        text.data.trim().replace(/\s+/g, ' ').toLowerCase() !== stock
      )
        continue
      reminder = { text, original: text.data }
      text.data = replacement
      break
    }
  }
  function syncNavigation() {
    syncSecurityReminder()
    if (!unmount) {
      const view = navigationView()
      const result = openHome(null, {
        view,
        exit: toggle,
        invite: focusInvite,
        isCurrent,
        arenaMenuAt: path === lobby ? arenaMenuAt : null,
      })
      if (typeof result === 'function') unmount = result
    }
    if (!footer?.isConnected) {
      releaseFooter?.()
      footer = document.querySelector('.mdl-layout__content footer:has(> .footer-container)')
      releaseFooter = footer && tvFooter(footer)
    }
    if (path !== lobby) return
    if (
      location.hash === '#party' &&
      !inviteFocused &&
      current.querySelector('#skill-play-username:not([v-model])')
    )
      focusInvite()
    syncArenaMenu()
    const jump = header.querySelector('.tv-queue-jump')
    const panel = current.querySelector('.queue-panel')
    if (!jump || !panel) return
    const matched = !!panel.querySelector('a#skill-play-join-queue.button--match')
    const searching = !!panel.querySelector(
      '.progress-ring__time,#skill-play-join-queue.button--outline',
    )
    const caption = matched ? 'Match details' : searching ? 'Queue status' : 'Queue settings'
    if (jump.firstElementChild.textContent !== caption) {
      jump.firstElementChild.textContent = caption
      jump.setAttribute('aria-label', 'Jump to ' + caption.toLowerCase())
    }
  }
  // Lift Vue's actual navigation over the lobby without moving its nodes.
  // Fixed coordinates follow the button even in CMG's inner scroll container.
  function resetArenaMenu() {
    if (!arenaMenu) return
    if (arenaMenu.matches(':popover-open')) arenaMenu.hidePopover()
    for (const link of arenaMenu.querySelectorAll('[data-tv-here]')) {
      if (link.getAttribute('aria-current') === 'page') link.removeAttribute('aria-current')
      link.removeAttribute('data-tv-here')
    }
    for (const name of ['popover', 'data-tv-links']) arenaMenu.removeAttribute(name)
    for (const name of ['--tv-menu-edge', '--tv-menu-y', '--tv-menu-height'])
      arenaMenu.style.removeProperty(name)
    for (const link of arenaMenu.querySelectorAll('[data-tv-destination]'))
      link.removeAttribute('data-tv-destination')
  }
  function placeArenaMenu() {
    if (arenaMenu?.dataset.tvLinks !== 'open') return
    const button = header.querySelector('[data-tv-arenamenu]')
    const box = button.getBoundingClientRect()
    const gap = 8,
      top = Math.max(12, parseFloat(getComputedStyle(html).getPropertyValue('--tv-top')) || 0)
    const below = innerHeight - box.bottom - gap - 12,
      above = box.top - top - gap
    const fullHeight = arenaMenu.scrollHeight + arenaMenu.offsetHeight - arenaMenu.clientHeight
    const flip = below < fullHeight && above > below
    const height = Math.max(0, flip ? above : below)
    if (!height || box.bottom < top || box.top > innerHeight) {
      button.setAttribute('aria-expanded', 'false')
      resetArenaMenu()
      arenaMenu.dataset.tvLinks = 'closed'
      return
    }
    const y = flip ? box.top - gap - Math.min(height, fullHeight) : box.bottom + gap
    arenaMenu.style.setProperty('--tv-menu-edge', Math.max(12, innerWidth - box.right) + 'px')
    arenaMenu.style.setProperty('--tv-menu-height', height + 'px')
    arenaMenu.style.setProperty('--tv-menu-y', Math.round(y) + 'px')
  }
  function arenaItems() {
    return [...arenaMenu.querySelectorAll('a[href],button:not(:disabled)')].filter(
      el => el.getClientRects().length,
    )
  }
  function syncArenaRules(links) {
    const actions = header.querySelector('.tv-arena-actions')
    let link = actions.querySelector('.tv-lobby-rules')
    const rules =
      links &&
      [...links.querySelectorAll('a.game-nav__item[href]')].find(
        a =>
          a.origin === location.origin &&
          /^\/cmg-arena\/ladders\/[\w-]+\/rules\/?$/.test(a.pathname),
      )
    if (!rules) {
      link?.remove()
      return
    }
    if (!link) {
      link = document.createElement('a')
      link.className = 'tv-lobby-rules'
      link.innerHTML =
        '<svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m12 3 8 3v5c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="m9 12 2 2 4-5"/></svg><span>Arena rules</span>'
      actions.prepend(link)
    }
    if (link.href !== rules.href) link.href = rules.href
  }
  function syncArenaMenu() {
    const button = header?.querySelector('[data-tv-arenamenu]')
    if (!button) return
    const links = current
      .closest('.skill-play-page')
      ?.querySelector('.game-nav:has(.game-nav__item)')
    syncArenaRules(links)
    if (links !== arenaMenu) {
      resetArenaMenu()
      arenaMenu = links
    }
    button.hidden = !links
    if (!links) {
      button.setAttribute('aria-expanded', 'false')
      return
    }
    if (button.getAttribute('aria-expanded') !== 'true') {
      if (links.dataset.tvLinks !== 'closed') {
        resetArenaMenu()
        links.dataset.tvLinks = 'closed'
      }
      return links
    }
    for (const item of links.querySelectorAll('.game-nav__item')) {
      const key = item.textContent.trim().toLowerCase().replace(/\s+/g, '-')
      if (item.dataset.tvDestination !== key) item.dataset.tvDestination = key
      if (item.classList.contains('active') && !item.hasAttribute('aria-current')) {
        item.dataset.tvHere = ''
        item.setAttribute('aria-current', 'page')
      }
    }
    links.dataset.tvLinks = 'open'
    const opening = !links.matches(':popover-open')
    if (opening) {
      links.setAttribute('popover', 'manual')
      links.showPopover()
    }
    placeArenaMenu()
    if (opening) arenaItems()[0]?.focus({ preventScroll: true })
    return links
  }
  function arenaMenuAt(x, y) {
    // Never forward a click to the site. Only our own visible menu may open.
    const button = header?.querySelector('[data-tv-arenamenu][aria-expanded=false]:not([hidden])')
    if (button && button.contains(document.elementFromPoint(x, y))) toggleArenaMenu(button)
  }
  function toggleArenaMenu(button) {
    const links = syncArenaMenu()
    if (!links) return
    button.setAttribute('aria-expanded', String(links.dataset.tvLinks === 'closed'))
    syncArenaMenu()
  }
  function toggle() {
    enabled = !enabled
    if (enabled) refresh()
    else clear()
    teamViewArrival.finish()
  }
  function createHeader(arena) {
    const node = document.createElement('section')
    node.dataset.tvNative = ''
    if (activity) {
      node.className = 'tv-activity-title'
      node.innerHTML =
        '<h1>My matches<span>.</span></h1><a class="tv-history-link" href="/cmg-arena/call-of-duty-modern-warfare-4/matches">Arena history <span aria-hidden="true">→</span></a>'
    } else if (eventPage) {
      node.innerHTML = `<div><span class="tv-mode">Competitions / Event hub</span><h1>Tournament<span>.</span></h1></div>
        <nav aria-label="Tournament"><a class="tv-back" href=""><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 12H4m7-7-7 7 7 7"/></svg>Tournaments</a></nav>`
      const back = node.querySelector('.tv-back')
      back.href = tvTournamentReturn(path.slice(0, path.lastIndexOf('/')))
      back.title = currentListing.name + ' · ' + currentListing.platform
      if (document.querySelector('a[href="/faq"] #header-support')) {
        const help = document.createElement('a')
        help.href = '/faq'
        help.className = 'tv-event-help'
        help.textContent = 'Help'
        node.querySelector('nav').append(help)
      }
      node.classList.add('tv-subnav')
    } else if (arena) {
      node.innerHTML = `<div class="tv-title tv-art">
        <div><h1>CMG Arena<span>.</span></h1><span class="tv-mode">Modern Warfare 4 · Free 4v4</span></div>
        <div class="tv-arena-actions"><button hidden type="button" data-tv-arenamenu aria-label="Arena menu" aria-expanded="false"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><circle cx="3" cy="9" r="1.4"/><circle cx="9" cy="9" r="1.4"/><circle cx="15" cy="9" r="1.4"/></svg></button></div>
      </div>`
      const menu = node.querySelector('[data-tv-arenamenu]')
      menu.onclick = () => toggleArenaMenu(menu)
      const queue = document.createElement('button')
      queue.type = 'button'
      queue.className = 'tv-queue-jump'
      queue.setAttribute('aria-label', 'Jump to queue settings')
      queue.innerHTML =
        '<span>Queue settings</span><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 4v16m-7-7 7 7 7-7"/></svg>'
      queue.onclick = () => {
        const panel = current.querySelector('.queue-panel')
        if (!panel) return
        panel.scrollIntoView({
          block: 'center',
          behavior:
            document.documentElement.hasAttribute('data-tv-reduce') ||
            matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'instant'
              : 'smooth',
        })
        // A jump must never move keyboard focus to Cancel Search or Accept.
        const target =
          panel.querySelector('a#skill-play-join-queue.button--match') ||
          (!panel.querySelector('.progress-ring__time,.button--outline') &&
            panel.querySelector('select:enabled'))
        if (target) target.focus({ preventScroll: true })
        else {
          const heading = panel.querySelector('.queue-panel__title')
          if (heading && !heading.hasAttribute('tabindex')) {
            heading.tabIndex = -1
            heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), {
              once: true,
            })
          }
          heading?.focus({ preventScroll: true })
        }
      }
      menu.before(queue)
      const history = document.createElement('a')
      history.href = lobby + '/matches'
      history.className = 'tv-lobby-matches'
      history.textContent = 'Matches'
      node.querySelector('.tv-arena-actions').prepend(history)
    } else if (team || manage || creating) {
      node.classList.add('tv-team-bar')
      const back = document.createElement('a')
      back.href = manage ? '/team/' + id : '/team-manage'
      back.innerHTML =
        '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M10 2 4 8l6 6"/></svg>'
      back.append(manage ? 'View team' : 'My teams')
      node.append(back)
      const actions = document.createElement('div')
      actions.className = 'tv-roster-tools'
      node.append(actions)
    }
    return node
  }
  const teamTrophies = new Map()
  function labelTeamTrophies(restore) {
    for (const [img, label] of teamTrophies) {
      if (!restore && current.contains(img) && label.src === img.src) continue
      for (const key of label.keys)
        if (img.getAttribute(key) === label.name) img.removeAttribute(key)
      teamTrophies.delete(img)
    }
    if (restore) return
    for (const img of current.querySelectorAll('.roster-member-stats .member-trophies img[src]')) {
      if (teamTrophies.has(img)) continue
      const tier = /\/(elite|gold|silver|bronze|switch)-trophy\.svg(?:[?#]|$)/i.exec(img.src)?.[1]
      if (!tier) continue
      const name = tier[0].toUpperCase() + tier.slice(1) + ' trophies'
      const keys = ['alt', 'title'].filter(key => !img.hasAttribute(key))
      for (const key of keys) img.setAttribute(key, name)
      teamTrophies.set(img, { name, keys, src: img.src })
    }
  }
  // CMG shortens the text itself, but keeps the full tag in an adjacent MDL
  // tooltip. Never infer a missing suffix from the player's profile name.
  const teamTags = new Map()
  function updateTeamTags(restore = false) {
    labelTeamTrophies(restore)
    const stale = new Set(teamTags.keys())
    if (!restore)
      for (const tag of current.querySelectorAll(
        '.roster-item .roster-member-header .member-gamertag',
      )) {
        const owner = tag.parentElement
        const id = owner.id
        if (!/^member-gamertag-info-\d+$/.test(id)) continue
        const tip = owner.nextElementSibling
        const selector = `.mdl-tooltip[data-mdl-for="${id}"]`
        if (
          !tip?.matches(selector) ||
          document.querySelectorAll('#' + id).length !== 1 ||
          document.querySelectorAll(selector).length !== 1
        )
          continue
        const text = [...tag.childNodes].filter(n => n.nodeType === Node.TEXT_NODE && n.data.trim())
        if (text.length !== 1) continue
        const node = text[0]
        const prev = teamTags.get(node)
        const original = prev?.expanded === node.data ? prev.original : node.data
        const prefix = original.trim().match(/^(.+?)(?:\.\.\.|…)$/)?.[1]
        const full = tip.textContent.trim()
        if (
          !prefix ||
          !full.startsWith(prefix) ||
          full.length <= prefix.length ||
          /(?:\.\.\.|…)$/.test(full)
        )
          continue
        const expanded = original.replace(original.trim(), () => full)
        stale.delete(node)
        if (node.data !== expanded) {
          teamTags.set(node, { original, expanded })
          node.data = expanded
        }
      }
    for (const node of stale) {
      const { original, expanded } = teamTags.get(node)
      if (node.data === expanded) node.data = original
      teamTags.delete(node)
    }
  }
  function updateTeamTools() {
    if (team) updateTeamTags()
    const actions = header.querySelector('.tv-roster-tools')
    if (!actions) return
    // Mirror only an edit link CMG actually provided for this team.
    const manager =
      team &&
      [...current.querySelectorAll('a[href]')].find(link => {
        const url = new URL(link.href)
        return (
          url.origin === location.origin &&
          url.pathname === '/team-manage' &&
          url.searchParams.get('team[id]') === team[1] &&
          url.searchParams.get('action') === 'editteam'
        )
      })
    const old = actions.querySelector('a')
    if (old && old.href !== manager?.href) old.remove()
    if (manager && old?.href !== manager.href) {
      const link = document.createElement('a')
      link.href = manager.href
      link.textContent = 'Manage team →'
      actions.prepend(link)
    }
    const players = () =>
      [...current.querySelectorAll('.roster-item a[href*="/profile/"]')].filter(
        link => link.getClientRects().length && link.textContent.trim(),
      )
    const roster = players()
    let picker = actions.querySelector('select')
    const signature = JSON.stringify(roster.map(link => link.textContent.trim()))
    if (signature === actions.dataset.roster) return
    actions.dataset.roster = signature
    picker?.remove()
    if (roster.length < 2) return
    picker = document.createElement('select')
    picker.setAttribute('aria-label', 'Jump to roster member')
    picker.append(new Option('Roster · ' + roster.length + ' players', ''))
    roster.forEach((link, i) => picker.append(new Option(link.textContent.trim(), String(i))))
    picker.onchange = () => {
      if (!picker.value) return
      // CMG keeps separate desktop and mobile links to each profile.
      const link = players()[Number(picker.value)]
      if (link?.isConnected) {
        link.scrollIntoView({ block: 'center' })
        link.focus({ preventScroll: true })
      }
      picker.value = ''
    }
    actions.append(picker)
  }
  function refresh() {
    if (!enabled) return
    if (!isCurrent() || (manage && new URLSearchParams(location.search).get('team[id]') !== id)) {
      clear()
      return
    }
    if (current?.isConnected && header?.isConnected) {
      syncNavigation()
      veto?.sync()
      matchDialogs?.sync()
      if (team || manage) updateTeamTools()
      if (room && !globalThis.teamViewCleanup && toggleArena(location.href, 'match') === 'ON') {
        releaseSurface?.()
        releaseSurface = typeof tvRoom === 'function' ? tvRoom(current) : null
        finish?.update(current)
      }
      return
    }
    if (current) clear()
    const arena = path === lobby
    let root
    const management =
      (teamList || manage || creating) &&
      typeof tvManagement === 'function' &&
      tvManagement(teamList ? 'teams' : 'manage')
    if (destination || management) {
      const surface = management || destination.open()
      if (!surface?.root) return
      root = surface.root
      releaseSurface = surface.destroy
    } else if (activity) {
      root = document.querySelector('#my-matches-vue')
      // Wait for CMG to compile the Vue template before changing any notice text.
      if (
        root?.matches('[v-cloak]') ||
        root?.querySelector('.my-matches-tabs [v-if],.my-matches-tabs [v-for]')
      )
        return
      if (
        !root?.querySelector(
          '.my-matches-tabs .my-matches-tab,.tabs-bar-container .match-block,.tabs-bar-container .no-matches-found',
        )
      )
        return
    } else if (rankings || eventPage) {
      const view = rankings ? tvRankings() : tvEvent()
      if (!view) return
      root = view.root
      releaseSurface = view.destroy
    } else if (teamList) {
      root = document.querySelector('#team-manage-page,.page-content')
      if (!root || !root.querySelector('.my-teams-button,a[href^="/team/"],[href*="team-manage?"]'))
        return
    } else if (arena) {
      root = document.querySelector('.skill-play-page .page-shell')
      if (!root?.querySelector('.roster-panel') || !root.querySelector('.queue-panel')) return
    } else if (room) {
      // A rendered match can contain an inner <main>. Theme the entire
      // room even while rosters are loading or have unfamiliar columns.
      const match = document.querySelector('#skill-play-match-vue.skill-play-match-page')
      if (match?.matches('[v-cloak]') || match?.querySelector('.skill-play-match-team[v-for]'))
        return
      const known = match?.querySelector(
        '.skill-play-match-content :is(.skill-play-match-overview,.skill-play-map-veto-section,.skill-play-match-team)',
      )
      const enhanced = toggleArena(location.href, 'match') === 'ON'
      if (!known && !enhanced) return
      root = known
        ? match
        : document
            .querySelector('[data-tv-arena=roster]')
            ?.closest('.skill-play-match-page,.skill-play-page,main,.page-content')
      if (!root) {
        globalThis.teamViewCleanup?.()
        return
      }
    } else if (team) {
      root = document.querySelector('#team-profile-page[data-team-id="' + team[1] + '"]')
      if (!root?.querySelector('.profile-header-name')) return
      releaseSurface = () => updateTeamTags(true)
    } else if (manage) {
      root = document.querySelector('#team-manage-page,.page-content,main')
      if (
        !root ||
        !root.querySelector('form,button,input') ||
        !/manage (?:team|roster)|team (?:management|settings|name)|edit team/i.test(root.innerText)
      )
        return
    } else return
    current = root
    current.dataset.tvSurface = destination
      ? destination.view
      : activity
        ? 'matches'
        : rankings
          ? 'rankings'
          : eventPage
            ? 'event'
            : teamList
              ? 'teams'
              : arena
                ? 'lobby'
                : room
                  ? 'room'
                  : team
                    ? 'team'
                    : 'manage'
    html.dataset.tvView = 'native'
    header = createHeader(arena)
    if (
      arena ||
      team ||
      rankings ||
      eventPage ||
      teamList ||
      activity ||
      creating ||
      destination ||
      management
    )
      current.before(header)
    else current.prepend(header)
    if (activity && typeof tvActivity === 'function') releaseSurface = tvActivity(current)
    if (arena) releaseSurface = tvParty(current)
    if (room && typeof tvRoom === 'function') {
      releaseSurface = tvRoom(current)
      finish?.update(current)
      veto = tvRoomVeto(current)
      veto.sync()
    }
    if ((room || destination?.view === 'ladderMatch') && typeof tvMatchDialogs === 'function') {
      matchDialogs = tvMatchDialogs(current)
      matchDialogs.sync()
    }
    syncNavigation()
    if (team || manage) updateTeamTools()
    if (!unmount) teamViewArrival.finish()
  }
  if (
    path !== lobby &&
    !room &&
    !team &&
    !manage &&
    !rankings &&
    !eventPage &&
    !teamList &&
    !activity &&
    !creating &&
    !destination
  ) {
    teamViewArrival.finish()
    return
  }
  {
    function collapse(event) {
      const escape = event.key === 'Escape'
      const menu = header?.querySelector('[data-tv-arenamenu][aria-expanded=true]')
      if (menu && (escape || !event.target.closest('.game-nav,[data-tv-arenamenu]'))) {
        menu.setAttribute('aria-expanded', 'false')
        syncArenaMenu()
        if (escape) menu.focus()
      }
    }
    if (path === lobby) {
      window.addEventListener('resize', placeArenaMenu)
      document.addEventListener(
        'scroll',
        event => {
          if (event.target !== arenaMenu) placeArenaMenu()
        },
        true,
      )
      document.addEventListener('focusin', collapse)
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape') return collapse(event)
        if (!arenaMenu?.contains(event.target) || event.altKey || event.ctrlKey || event.metaKey)
          return
        const items = arenaItems(),
          index = items.indexOf(event.target)
        if (index < 0) return
        const next = {
          Home: 0,
          End: items.length - 1,
          ArrowUp: (index + items.length - 1) % items.length,
          ArrowDown: (index + 1) % items.length,
        }
        if (Object.hasOwn(next, event.key)) {
          event.preventDefault()
          items[next[event.key]].focus()
        }
      })
    }
    document.addEventListener('click', collapse, true)
  }
  if (path === lobby)
    window.addEventListener('hashchange', () => {
      inviteFocused = false
      if (enabled && current?.isConnected) syncNavigation()
    })
  if (!teamViewArrival.pending) enabled = false
  chrome.runtime.onMessage.addListener(message => {
    if (message === 'toggle') toggle()
  })
  const observer = new MutationObserver(records => {
    if (!enabled) return
    if (matchDialogs && records.some(({ attributeName }) => attributeName === 'open'))
      matchDialogs.sync()
    if (timer) return
    timer = setTimeout(() => {
      timer = null
      refresh()
    }, 120)
  })
  const attributeFilter = ['href', 'open', 'v-cloak']
  if (team) attributeFilter.push('id', 'data-mdl-for', 'src')
  if (room || path === lobby) attributeFilter.push('disabled', 'aria-disabled')
  if (room) attributeFilter.push('data-tv-expanded', 'data-tv-panel')
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: !!(room || team || manage),
    attributes: true,
    attributeFilter,
  })
  if (room) observer.observe(html, { attributes: true, attributeFilter: ['data-tv-navigation'] })
  refresh()
  if (!current)
    setTimeout(() => {
      if (!current) teamViewArrival.finish()
    }, 1100)
})()
