// Annotate CMG's existing controls and restore the native presentation on exit.
function tvProfile() {
  const root = document.querySelector('#profile-page-container.user-profile[data-member-id]')
  if (!root?.querySelector('.profile-header-data .profile-header-name')) return null
  // CMG can wrap a button in a navigation link. Only decorate the inner
  // control, leaving both native handlers and the original URL intact.
  const ownerActions = new Map([
    ['stream overlay', 'stream'],
    ['calling cards', 'cards'],
    ['edit background', 'background'],
    ['edit game id', 'id'],
  ])
  const header = root.querySelector('.profile-header-data')
  function syncActions() {
    for (const el of header.querySelectorAll(
      '.profile-header-data-right :is(a,button,.mdl-button):not(dialog *)',
    )) {
      const action =
        !el.querySelector('a,button,.mdl-button') &&
        ownerActions.get(el.textContent.trim().replace(/\s+/g, ' ').toLowerCase())
      if (action) el.dataset.tvProfileAction = action
      else delete el.dataset.tvProfileAction
    }
  }
  const actionObserver = new MutationObserver(syncActions)
  actionObserver.observe(header, { childList: true, subtree: true, characterData: true })
  syncActions()
  const annotate = () => {
    for (const el of root.querySelectorAll(
      '.recent-matches h3.profile-page-recent-matches > span',
    )) {
      const result = el.textContent.trim()
      if (result === 'W' || result === 'L') el.dataset.tvOutcome = result === 'W' ? 'win' : 'loss'
      else delete el.dataset.tvOutcome
    }
  }
  // Some public profiles embed the entire X URL after twitter.com/.
  // Accept only the same unambiguous handle in both the label and URL.
  const links = []
  for (const a of root.querySelectorAll('.profile-header-name .profile-gamertag a[href]')) {
    const label = Array.from(a.childNodes).find(n => n.nodeType === Node.TEXT_NODE && n.data.trim())
    const handle = label?.data
      .trim()
      .match(/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/(\w{1,15})\/?$/i)?.[1]
    const path = a.href.match(
      /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/(?:https:\/\/(?:www\.)?(?:x|twitter)\.com\/)?(\w{1,15})\/?$/i,
    )?.[1]
    if (!handle || handle !== path) continue
    links.push({ a, href: a.getAttribute('href'), label, original: label.data, handle })
    label.data = '@' + handle
    if (a.pathname.startsWith('/https://')) a.href = 'https://x.com/' + handle
  }
  // CMG writes team size and record into the same flex container. Retain
  // its Vue text nodes when separating the record and breaking the subtitle.
  const teamPanel = root.querySelector('#teams .team-panels-container')
  const originals = new WeakMap()
  const labels = new Map()
  const gamesPanel = root.querySelector('#games')
  function labelSkillButtons() {
    for (const button of gamesPanel.querySelectorAll(
      'button.skill-level-explainer-button:not([aria-label],[aria-labelledby],[title])',
    )) {
      if (button.textContent.trim() !== 'help_outline') continue
      const label = 'About skill levels'
      labels.set(button, label)
      button.setAttribute('aria-label', label)
    }
  }
  const skillObserver = new MutationObserver(labelSkillButtons)
  if (gamesPanel) {
    labelSkillButtons()
    skillObserver.observe(gamesPanel, { childList: true, subtree: true })
  }
  const desktop = matchMedia('(min-width:768px)')
  // CMG renders the region flag inside the join date. Keep the original
  // image, tooltip and country name together when promoting it to the byline.
  const identity = root.querySelector('.profile-header-data-middle .profile-header-name')
  const status = identity?.parentElement.querySelector('.user-status')
  const member =
    status &&
    /^CMG\s+Member$/i.test(status.textContent.trim()) &&
    !status.querySelector('img,a,button')
      ? status
      : null
  const statusAfter = member?.nextSibling
  function restoreMember() {
    if (!member || member.parentElement !== identity || !identity.parentElement) return
    identity.parentElement.insertBefore(
      member,
      statusAfter?.parentElement === identity.parentElement ? statusAfter : identity,
    )
  }
  function syncMember() {
    if (desktop.matches) identity.prepend(member)
    else restoreMember()
  }
  if (member) {
    syncMember()
    desktop.addEventListener('change', syncMember)
  }
  const flag = identity?.parentElement.querySelector('.profile-header-text > img')
  const date = flag?.parentElement
  const after = flag?.nextSibling
  function syncFlag() {
    if (!flag?.isConnected || !date.isConnected || !identity.isConnected) return
    if (desktop.matches && flag.parentElement === date) {
      identity.insertBefore(flag, identity.querySelector(':scope > .profile-gamertag'))
      flag.dataset.tvRegion = ''
    } else if (!desktop.matches) restoreFlag()
  }
  function restoreFlag() {
    if (flag?.parentElement !== identity || !flag?.hasAttribute('data-tv-region')) return
    delete flag.dataset.tvRegion
    date.insertBefore(flag, after?.parentElement === date ? after : null)
  }
  if (flag) {
    syncFlag()
    desktop.addEventListener('change', syncFlag)
  }
  function formatTeamText(restore = false) {
    const managed = teamPanel.querySelector(
      '.team-creation,.teams-action-container,.checkbox-actions input',
    )
    for (const el of teamPanel.querySelectorAll('.game-and-platform,.team-type-stats')) {
      if (el.closest('[v-for]')) continue
      if (el.matches('.game-and-platform')) {
        const card = el.closest('.team-panel')
        if (card) {
          const title = el.textContent.trim()
          tvTeamCover(card, restore ? '' : title)
          card.toggleAttribute(
            'data-tv-platform-text',
            !!managed && !restore && /\s[|\u00b7]\s*\S/.test(title),
          )
        }
      }
      for (const node of el.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE) continue
        const prev = originals.get(node)
        const original = prev && prev.formatted === node.data ? prev.original : node.data
        if (restore) {
          if (original !== node.data) node.data = original
          continue
        }
        const formatted = el.classList.contains('game-and-platform')
          ? original.trim().replace(/\s+\|\s+/, managed ? ' · ' : '\n')
          : original.replace(/^\s*\|\s*/, '').replace(/^(\d+)W\s*-\s*(\d+)L\s*$/i, '$1W – $2L')
        if (formatted === node.data) continue
        originals.set(node, { original, formatted })
        node.data = formatted
      }
    }
  }
  const teamsObserver = new MutationObserver(() => formatTeamText())
  function syncTeams() {
    if (!teamPanel) return
    teamsObserver.disconnect()
    formatTeamText(!desktop.matches)
    if (desktop.matches)
      teamsObserver.observe(teamPanel, { childList: true, subtree: true, characterData: true })
  }
  if (teamPanel) {
    for (const select of teamPanel.querySelectorAll(
      '.team-filters-container select:not([aria-label],[aria-labelledby])',
    )) {
      const label = select.options[0]?.text.trim().replace(/^All /, '')
      if (label && !select.labels?.length) {
        labels.set(select, label)
        select.setAttribute('aria-label', label)
      }
    }
    syncTeams()
    desktop.addEventListener('change', syncTeams)
  }
  const stats = root.querySelector('.profile-page-stats-block')
  const observer = new MutationObserver(annotate)
  if (stats) observer.observe(stats, { childList: true, subtree: true, characterData: true })
  annotate()
  return {
    root,
    destroy() {
      observer.disconnect()
      actionObserver.disconnect()
      for (const el of header.querySelectorAll('[data-tv-profile-action]'))
        delete el.dataset.tvProfileAction
      skillObserver.disconnect()
      teamsObserver.disconnect()
      desktop.removeEventListener('change', syncTeams)
      desktop.removeEventListener('change', syncFlag)
      desktop.removeEventListener('change', syncMember)
      restoreMember()
      restoreFlag()
      if (teamPanel) formatTeamText(true)
      for (const [el, label] of labels)
        if (el.getAttribute('aria-label') === label) el.removeAttribute('aria-label')
      for (const { a, href, label, original, handle } of links) {
        if (label.data === '@' + handle) label.data = original
        if (a.href === 'https://x.com/' + handle) a.setAttribute('href', href)
      }
      for (const el of root.querySelectorAll('[data-tv-outcome]')) delete el.dataset.tvOutcome
    },
  }
}
