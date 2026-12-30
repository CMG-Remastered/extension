// CMG owns the tab handlers, game picker and match rows. Keep them in place.
function tvActivity(root) {
  const modes = {
    all: { label: 'All', title: 'No scheduled matches' },
    tournaments: {
      label: 'Tournaments',
      title: 'No tournament matches',
      action: 'Browse tournaments',
      path: '/tournaments',
    },
    wagers: {
      label: 'Cash',
      title: 'No cash matches',
      action: 'Find a cash match',
      path: '/challenges',
    },
    ladders: { label: 'XP', title: 'No XP matches', action: 'Find an XP match', path: '/ladders' },
    arena: {
      label: 'Arena',
      title: 'No current Arena match',
      action: 'Play Arena',
      path: '/cmg-arena/call-of-duty-modern-warfare-4',
    },
  }
  const names = new Map([
    ['all', 'all'],
    ['all matches', 'all'],
    ['tournaments', 'tournaments'],
    ['cash matches', 'wagers'],
    ['xp matches', 'ladders'],
    ['arena', 'arena'],
    ['cmg arena', 'arena'],
  ])
  const clean = text => text.replace(/\s+/g, ' ').trim().toLowerCase()
  const category = el => names.get(clean(el.textContent).replace(/^view /, ''))
  const panel = document.createElement('section')
  panel.className = 'tv-match-empty'
  panel.setAttribute('aria-label', 'Match activity')
  panel.innerHTML = '<h2 aria-live="polite"></h2><nav aria-label="Find a match"></nav>'
  const actions = panel.querySelector('nav')

  const heading = panel.querySelector('h2')
  const reset = document.createElement('button')
  reset.type = 'button'
  reset.textContent = 'Show all games'
  panel.append(reset)

  function showEmpty(mode, links) {
    const picker = root.querySelector('select.select-group')
    const all =
      picker?.checkVisibility() &&
      !picker.disabled &&
      [...picker.options].find(
        option => !option.disabled && clean(option.textContent) === 'all games',
      )
    const filtered = all && picker.selectedIndex !== all.index && picker.selectedIndex >= 0
    const title = filtered ? 'No matches for ' + picker.selectedOptions[0].label : modes[mode].title
    if (heading.textContent !== title) heading.textContent = title
    reset.hidden = !filtered
    actions.hidden = !!filtered
    reset.onclick = filtered
      ? () => {
          picker.selectedIndex = all.index
          picker.dispatchEvent(new Event('change', { bubbles: true }))
          picker.focus()
        }
      : null
    // Keep the same links and keyboard focus when unrelated Vue data changes.
    const keys = mode === 'all' ? ['arena', 'wagers', 'ladders', 'tournaments'] : [mode]
    if (actions.dataset.mode !== mode) {
      actions.dataset.mode = mode
      actions.replaceChildren(
        ...keys.map(key => {
          const anchor = document.createElement('a')
          anchor.dataset.mode = key
          anchor.textContent = modes[key].action
          anchor.insertAdjacentHTML(
            'beforeend',
            '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>',
          )
          return anchor
        }),
      )
    }
    for (const anchor of actions.children) {
      const key = anchor.dataset.mode,
        native = links.get(key)
      anchor.setAttribute('href', native?.getAttribute('href') || modes[key].path)
      anchor.onclick = native
        ? event => {
            if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return
            event.preventDefault()
            native.click()
          }
        : null
    }
    if (!panel.isConnected) root.after(panel)
  }

  // All loads legacy competitions and Arena separately. Only an overall notice
  // confirms an empty page while individual categories are still arriving.
  const bare = new Map()
  function resetNotices() {
    for (const el of root.querySelectorAll('[data-tv-empty]')) delete el.dataset.tvEmpty
    for (const [node, text] of bare) if (!node.data) node.data = text
    bare.clear()
  }
  function emptySections() {
    const notices = new Set(),
      links = new Map()
    const protectedContent =
      '.match-block,.view-match,.my-matches-tab,.my-matches-tab-bar,form,button,select,input,textarea,[role=button],[role=alert],[role=progressbar]'
    const safeLink = a =>
      a?.matches('a[href]') &&
      a.origin === location.origin &&
      a.pathname !== location.pathname &&
      modes[category(a)]?.path &&
      /^view /.test(clean(a.textContent))
    // On CMG the heading is usually wrapped in its own div.
    const isHeading = el => {
      const heading = el?.matches('h6') ? el : el?.querySelector(':scope > h6:only-child')
      return (
        heading &&
        category(heading) &&
        clean(el.textContent) === clean(heading.textContent) &&
        !el.querySelector('a,' + protectedContent)
      )
    }
    const onlyNotice = el => {
      if (el.matches(protectedContent) || el.querySelector(protectedContent)) return false
      if (![...el.querySelectorAll('a')].every(safeLink)) return false
      return /^(?:tournaments|cash matches|xp matches|cmg arena|arena)?\s*no matches found[.!]?\s*(?:view (?:tournaments|cash matches|xp matches|cmg arena|arena))?$/.test(
        clean(el.textContent),
      )
    }
    let overall = false
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const text = walker.currentNode,
        parent = text.parentElement
      if (
        !/^no matches found[.!]?$/.test(clean(text.data)) ||
        parent.closest(protectedContent + ',a,script,style') ||
        !parent.checkVisibility()
      )
        continue
      let group = text
      while (group.parentElement !== root && onlyNotice(group.parentElement))
        group = group.parentElement
      if (group === text) {
        // Bare Vue text can share its parent with filters or real matches. Keep
        // its position and identity, and restore only if CMG hasn't changed it.
        bare.set(text, text.data)
      } else {
        notices.add(group)
        for (const a of group.querySelectorAll('a'))
          if (a.checkVisibility()) links.set(category(a), a)
      }
      const prev = group.previousElementSibling,
        next = group.nextElementSibling
      if (isHeading(prev)) notices.add(prev)
      if (safeLink(next)) {
        notices.add(next)
        links.set(category(next), next)
      }
      if (parent.closest('.no-matches-found')) overall = true
    }
    for (const el of notices) el.dataset.tvEmpty = ''
    for (const node of bare.keys()) node.data = ''
    return { overall, links }
  }

  const teams = tvTeamHistory(root, sync)
  const history = tvMatchList(root, sync, 'arena-history')
  const schedule = tvMatchList(root, sync, 'schedule')
  // The account drawer may arrive after the tab results.
  const drawer = new MutationObserver(() => {
    if (tvOwnProfile()) {
      drawer.disconnect()
      sync()
    }
  })
  if (!tvOwnProfile())
    drawer.observe(document.body, { subtree: true, childList: true, attributeFilter: ['href'] })
  const feeds = tvMatchFeeds(root, sync)
  function sync() {
    observer.disconnect()
    // Defer supplemental history reads, including the next batch of team
    // results, until this tab is visible. Resume from CMG's current state.
    if (document.hidden) return
    for (const el of root.querySelectorAll('[data-tv-show-results]'))
      delete el.dataset.tvShowResults
    resetNotices()
    let mode = location.pathname.split('/')[2] || 'all'
    for (const tab of root.querySelectorAll('.my-matches-tab')) {
      const key = category(tab)
      if (key) tab.dataset.tvTabLabel = modes[key].label
      else delete tab.dataset.tvTabLabel
      if (key && tab.matches('.is-active,.active,[aria-selected=true]')) mode = key
    }
    // MDL can lose the active panel when Vue replaces the rows. Only repair
    // the tab selected by both the link and URL; respect Vue's explicit hiding.
    const selected = root.querySelector('.my-matches-tab.is-active[href^="#"]')
    if (
      selected?.hash === '#' + mode &&
      (location.pathname.split('/')[2] || 'all') === mode &&
      Object.hasOwn(modes, mode)
    ) {
      const target = root.querySelector('.mdl-tabs__panel#' + mode)
      if (
        target &&
        !target.hidden &&
        !target.style.display &&
        !target.classList.contains('is-active') &&
        target.querySelector('.match-block,.view-match') &&
        !root.querySelector('.mdl-tabs__panel.is-active .match-block')
      ) {
        target.dataset.tvShowResults = ''
      }
    }
    const visible = selector =>
      [...root.querySelectorAll(selector)].some(el => el.checkVisibility())
    const loading =
      root.matches('[aria-busy=true]') ||
      visible('[aria-busy=true],[role=progressbar],.loading,.spinner')
    const failed = visible('[role=alert],.alert-danger')
    const hasRows = visible(
      '.match-block,.view-match,.competition-info-container,a[href*="/cmg-arena/matches/"],a[href^="/match/"]',
    )
    const picker = root.querySelector('select.select-group')
    const filtered = picker?.checkVisibility() && picker.selectedIndex > 0 && picker.value !== 'all'
    const { overall, links } = emptySections()
    const error = feeds.sync(mode, modes, hasRows)
    const scheduleState = schedule.sync(
      mode === 'all' && !filtered && !loading && (error || ((overall || failed) && !hasRows)),
    )
    const historyState = history.sync(!filtered && ['all', 'arena'].includes(mode))
    const teamState = teams.sync(mode, filtered ? picker.selectedOptions[0]?.label : '')
    // Category placeholders are rendered before the requests finish. Only
    // CMG's overall notice can confirm scheduling, never the number of labels.
    if (
      overall &&
      !loading &&
      !failed &&
      !hasRows &&
      !error &&
      !scheduleState &&
      !historyState &&
      !teamState &&
      Object.hasOwn(modes, mode)
    )
      showEmpty(mode, links)
    else panel.remove()
    for (const status of root.querySelectorAll('.match-block .lower-text')) {
      const value = clean(status.textContent.split('\u00b7').pop())
      if (!status.matches('.countdown') && ['won', 'lost', 'in progress'].includes(value))
        status.dataset.tvStatus = value
      else delete status.dataset.tvStatus
    }
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: [
        'hidden',
        'data-member-uuid',
        'style',
        'class',
        'aria-selected',
        'aria-busy',
        'href',
      ],
    })
  }
  const observer = new MutationObserver(changes => {
    if (changes.some(change => !change.target.parentElement?.closest('.countdown'))) sync()
  })
  root.addEventListener('change', sync)
  document.addEventListener('visibilitychange', sync)
  sync()
  return () => {
    root.removeEventListener('change', sync)
    document.removeEventListener('visibilitychange', sync)
    observer.disconnect()
    panel.remove()
    drawer.disconnect()
    feeds.destroy()
    schedule.destroy()
    teams.destroy()
    history.destroy()
    for (const el of root.querySelectorAll('[data-tv-show-results]'))
      delete el.dataset.tvShowResults
    resetNotices()
    for (const tab of root.querySelectorAll('[data-tv-tab-label]')) delete tab.dataset.tvTabLabel
    for (const status of root.querySelectorAll('[data-tv-status]')) delete status.dataset.tvStatus
  }
}
