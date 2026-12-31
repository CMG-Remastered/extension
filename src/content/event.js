// Leave Vue's tournament data, countdown, enrollment and MDL tabs in place.
// The shared native controller owns the surface attribute and its removal.
function tvEvent() {
  const page = document.querySelector('#tournament-details-page-container')
  const title = page?.querySelector(
    '#tournament-details-info-block .tournament-details-info-header h4',
  )
  if (!title?.textContent.trim() || !page.querySelector('.tournament-details-tabs')) return null
  // CMG may render the schedule before its local-time component mounts.
  // Only format an explicit event timestamp on the unmounted placeholder.
  const start = page.querySelector('.time-info current-member-time[format*="LT"]')
  const stamp = start?.getAttribute(':unix-timestamp')
  if (/^\d{10}$/.test(stamp) && !start.textContent.trim() && !start.childElementCount) {
    start.dataset.tvLocalTime = new Date(Number(stamp) * 1000).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    })
  }
  const reader = tvRulesReader(page, 'event')
  const bracket = tvEventBracket(page)
  const prizes = tvEventPrizes(page)
  const people = tvEventPeople(page)
  const skill = tvEventSkill(page)
  return {
    root: page.closest('.page-content') || page,
    destroy() {
      reader()
      bracket()
      prizes()
      people()
      skill()
      start?.removeAttribute('data-tv-local-time')
    },
  }
}

// The site inserts the explainer next to the trigger. Keep the original
// Vue controls, but show it above the artwork and sticky navigation.
function tvEventSkill(page) {
  const facts = page.querySelector('.tournament-details-entry-info')
  if (!facts) return () => {}
  let active
  function update() {
    const opener = facts.querySelector('.skill-level-explainer-button')
    if (opener && !opener.hasAttribute('aria-label')) {
      opener.setAttribute('aria-label', 'Explain skill levels')
      opener.setAttribute('aria-haspopup', 'dialog')
      opener.dataset.tvSkill = ''
    }
    const panel = facts.querySelector('.skill-level-explainer .explainer-container')
    if (active && active.panel !== panel) {
      if (document.activeElement === document.body) active.opener.focus({ preventScroll: true })
      active = null
    }
    const close = panel?.querySelector('.close-icon')
    if (!opener || !close || active) return
    active = { panel, opener, close }
    panel.setAttribute('role', 'dialog')
    panel.setAttribute(
      'aria-label',
      panel.querySelector('.title')?.textContent.trim() || 'Skill level',
    )
    close.setAttribute('role', 'button')
    close.setAttribute('aria-label', 'Close')
    close.tabIndex = 0
    panel.popover = 'auto'
    panel.addEventListener('toggle', onToggle)
    // Trap backdrop clicks before they reach the navigation iframe.
    panel.addEventListener('click', e => {
      if (e.target !== panel) return
      const rect = panel.getBoundingClientRect()
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      )
        close.click()
    })
    panel.showPopover()
    close.focus({ preventScroll: true })
  }
  function onToggle(e) {
    // Escape and outside clicks must also reset CMG's open state.
    if (e.newState === 'closed' && active?.panel === e.target && e.target.isConnected)
      active.close.click()
  }
  function onKey(e) {
    if (active && e.target === active.close && ['Enter', ' '].includes(e.key)) {
      e.preventDefault()
      active.close.click()
    }
  }
  const observer = new MutationObserver(update)
  observer.observe(facts, { childList: true, subtree: true })
  facts.addEventListener('keydown', onKey)
  update()
  return () => {
    observer.disconnect()
    facts.removeEventListener('keydown', onKey)
    if (active) {
      active.panel.removeEventListener('toggle', onToggle)
      active.close.click()
    }
    for (const button of facts.querySelectorAll('[data-tv-skill]')) {
      for (const attr of ['aria-label', 'aria-haspopup', 'data-tv-skill'])
        button.removeAttribute(attr)
    }
  }
}

// CMG can ignore its lobby shortcut when another chat is selected. Wait
// for the native handler, then let the player choose from CMG's own rooms.
function tvEventTeammates(openPanel, clearCancellation) {
  const choices = document.createElement('div')
  choices.className = 'tv-event-rooms'
  choices.setAttribute('role', 'group')
  choices.setAttribute('aria-label', 'Chat rooms')
  let trigger,
    timer,
    rooms = []

  function reset() {
    clearTimeout(timer)
    timer = null
    choices.remove()
    rooms = []
    trigger = null
  }
  function sync(chat) {
    if (!trigger) return
    if (!trigger.isConnected || document.querySelector('dialog[open]:not([data-tv-mast])')) {
      reset()
      return
    }
    if (chat?.querySelector('.chat-panel.is-opened')) {
      const opener = trigger
      reset()
      return opener
    }
    if (timer) return
    const items = [...(chat?.querySelectorAll('.chat-panel .chat-lobby-list-item') || [])].filter(
      el => el.textContent.trim() && !el.matches('[aria-disabled=true],.disabled,[hidden]'),
    )
    if (
      choices.isConnected &&
      items.length === rooms.length &&
      items.every(
        (item, i) =>
          item === rooms[i] && item.textContent.trim() === choices.children[i + 1].textContent,
      )
    )
      return
    rooms = items
    const title = document.createElement('span')
    title.setAttribute('role', 'status')
    title.textContent = rooms.length
      ? 'Choose a chat room'
      : 'CMG hasn’t loaded any chat rooms yet. Try again in a moment.'
    choices.replaceChildren(title)
    for (const room of rooms) {
      const option = document.createElement('button')
      option.type = 'button'
      option.textContent = room.textContent.trim()
      option.onclick = () => {
        if (!room.isConnected || !chat.contains(room)) return sync(tvAccountControls().chat)
        const previous = chat.querySelector('.chat-window')
        room.click()
        // Vue keys each conversation by chat ID. Never put a previous
        // recipient's composer in front of someone asking for a teammate.
        requestAnimationFrame(() => {
          if (!choices.contains(option) || !choices.isConnected) return
          const current = chat.querySelector('.chat-window')
          if (
            !current ||
            (current === previous && !room.classList.contains('active-chat-list-item'))
          ) {
            title.textContent = 'CMG couldn’t open that room. Try again.'
            return
          }
          const opener = trigger
          reset()
          openPanel('chat', opener)
        })
      }
      choices.append(option)
    }
    if (!choices.isConnected) trigger.after(choices)
  }
  function click(event) {
    if (choices.contains(event.target) || rooms.includes(event.target)) return
    const button = event.target.closest?.(
      'button,a,[role=button],.free-agent-assign-button-tournament',
    )
    reset()
    if (
      !button?.closest('#tournament-details-info-block .tournament-details-info-footer') ||
      button.closest(
        'dialog,form,[aria-disabled=true],:disabled,.disabled,.is-disabled,[id^="assign-free-agent-button-"]',
      ) ||
      button.closest('a[href]:not([href=""],[href="#"],[href^="javascript:"])') ||
      !(
        button.matches('.free-agent-assign-button-tournament') ||
        /^find (?:a )?team\s?mates?$/i.test(
          (button.getAttribute('aria-label') || button.textContent).trim(),
        )
      )
    )
      return
    clearCancellation()
    trigger = button
    timer = setTimeout(() => {
      timer = null
      const opener = sync(tvAccountControls().chat)
      if (opener) openPanel('chat', opener)
    }, 350)
  }
  function escape(event) {
    if (event.key !== 'Escape' || !choices.isConnected) return
    trigger.focus({ preventScroll: true })
    reset()
  }
  document.addEventListener('click', click, true)
  document.addEventListener('keydown', escape)
  return {
    sync,
    destroy() {
      document.removeEventListener('click', click, true)
      document.removeEventListener('keydown', escape)
      reset()
    },
  }
}

// CMG omits the amount node for unpaid places. Only fill those gaps when
// the displayed cash amounts already account for the entire advertised pool.
function tvEventPayouts(page, root) {
  function cents(node) {
    const match = node?.textContent.trim().match(/^\$\s*(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d\d?))?$/)
    if (!match) return NaN
    const value = Number(match[1].replaceAll(',', '') + (match[2] || '').padEnd(2, '0'))
    return Number.isSafeInteger(value) ? value : NaN
  }
  const pool = cents(page.querySelector('.tournament-details-cover-prize > span:first-child'))
  const prizes = [...root.querySelectorAll('.tournament-details-tab-single-prize')]
  if (!(pool > 0) || prizes.length !== 3) return []
  const missing = []
  let paid = 0
  for (const [index, prize] of prizes.entries()) {
    const place = prize.querySelector('.tournament-details-tab-single-prize-place')
    if (place?.textContent.trim() !== ['1st', '2nd', '3rd'][index]) return []
    const amount = prize.querySelector('.tournament-details-tab-single-prize-price')
    if (amount) {
      paid += cents(amount)
      continue
    }
    const trophy = prize.querySelector('.tournament-details-tab-single-prize-img')
    if (!index || !trophy) return []
    // A placeholder, status, or non-cash award isn't an omitted payout.
    for (const node of prize.childNodes) {
      if (node === place || node === trophy || node.matches?.('.tv-prize-zero')) continue
      if (node.nodeType === 1 || node.textContent.trim()) return []
    }
    missing.push(prize)
  }
  return paid === pool ? missing : []
}

function tvEventPrizes(page) {
  const selector = '#tournament-details-prizes-vue, .tournament-details-cover-prize'
  let guide
  const zeros = new Map()
  function sync() {
    const root = page.querySelector('#tournament-details-prizes-vue')
    const ready =
      root &&
      !root.closest('[v-cloak],[aria-busy="true"]') &&
      !root.querySelector('[v-if],[v-for],[aria-busy="true"]')
    const missing = ready ? tvEventPayouts(page, root) : []
    for (const [prize, label] of zeros) {
      if (missing.includes(prize) && label.parentNode === prize) continue
      label.remove()
      zeros.delete(prize)
    }
    for (const prize of missing) {
      if (zeros.has(prize)) continue
      const label = document.createElement('p')
      label.className = 'tv-prize-zero'
      label.textContent = '$0'
      prize.append(label)
      zeros.set(prize, label)
    }
    const content = root?.querySelector('.tournament-details-tab-prizes-content')
    if (guide && content?.contains(guide.bar)) return
    guide?.destroy()
    guide = ready && content ? tvPrizeGuide(content) : null
  }
  // The cover and Info tab mount separately. Ignore countdown ticks,
  // chat and bracket updates, and keep open disclosures across price edits.
  const observer = new MutationObserver(records => {
    if (
      records.some(
        ({ target, addedNodes, removedNodes, type }) =>
          (target.nodeType === 1 ? target : target.parentElement)?.closest(selector) ||
          (type === 'attributes' && target.querySelector(selector)) ||
          [...addedNodes, ...removedNodes].some(
            node => node.matches?.(selector) || node.querySelector?.(selector),
          ),
      )
    )
      sync()
  })
  sync()
  observer.observe(page, {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: ['v-cloak', 'v-if', 'v-for', 'aria-busy'],
  })
  return () => {
    observer.disconnect()
    zeros.forEach(label => label.remove())
    guide?.destroy()
  }
}

function tvPrizeGuide(content) {
  const title = [...content.querySelectorAll(':scope > h2')].find(el =>
    /^legal disclaimer$/i.test(el.textContent.trim()),
  )
  if (!title?.nextElementSibling?.matches('h3,h4')) return
  const sections = []
  let heading = title.nextElementSibling
  // Move the original nodes, including links and emphasis, so CMG's text
  // stays searchable. Stop at any unrelated section or control.
  while (heading?.matches('h3,h4') && heading.nextElementSibling?.matches('p,ul,ol')) {
    const section = document.createElement('details')
    section.className = 'tv-prize-section'
    const summary = document.createElement('summary')
    heading.before(section)
    section.append(summary)
    summary.append(heading)
    while (section.nextElementSibling?.matches('p,ul,ol')) {
      section.append(section.nextSibling)
    }
    sections.push(section)
    heading = section.nextElementSibling
  }
  if (!sections.length) return
  const bar = document.createElement('div')
  bar.className = 'tv-prize-legal'
  const toggle = document.createElement('button')
  toggle.type = 'button'
  const expanded = () => sections.every(section => section.open)
  function update() {
    const label = expanded() ? 'Collapse all' : 'Expand all'
    if (toggle.textContent !== label) toggle.textContent = label
  }
  toggle.onclick = () => {
    const open = !expanded()
    for (const section of sections) section.open = open
    update()
  }
  for (const section of sections) section.ontoggle = update
  update()
  title.before(bar)
  bar.append(title, toggle)

  // Separate the two deadlines only for the known plain-text paragraph.
  // Leave unfamiliar wording, rich content and links exactly as delivered.
  const claim = content.querySelector(':scope > h2:first-child + p')
  const original = claim?.firstChild
  const parts =
    claim?.childNodes.length === 1 &&
    original.data?.match(
      /^([^.!?]*?\b)(within\s+\d+\s+hours?\b)([^.!?]*\.\s+)([^.!?]*?\b)(up to\s+\d+\s+hours?\b)([^.!?]*\.\s*)$/i,
    )
  if (parts) {
    function sentence(index) {
      const span = document.createElement('span')
      const strong = document.createElement('strong')
      strong.textContent = parts[index + 1]
      span.append(parts[index], strong, parts[index + 2])
      return span
    }
    claim.classList.add('tv-claim-times')
    claim.replaceChildren(sentence(1), sentence(4))
  }
  return {
    bar,
    destroy() {
      if (parts) {
        claim.classList.remove('tv-claim-times')
        if (claim.textContent === parts[0]) claim.replaceChildren(original)
      }
      bar.replaceWith(title)
      for (const section of sections) {
        section.ontoggle = null
        const summary = section.firstElementChild
        summary.replaceWith(...summary.childNodes)
        section.replaceWith(...section.childNodes)
      }
    },
  }
}

// The draw panel can arrive separately or be replaced wholesale by CMG.
function tvEventBracket(page) {
  let panel, release
  function sync() {
    if (panel && page.contains(panel)) return
    const next = page.querySelector('#brackets')
    if (next === panel) return
    release?.()
    panel = next
    release = panel && tvBracketTools(panel)
  }
  const observer = new MutationObserver(sync)
  observer.observe(page, { childList: true, subtree: true })
  sync()
  return () => {
    observer.disconnect()
    release?.()
  }
}

// CMG owns the draw, division toggles, navigation and match URLs. Search
// the visible tree in place so a team can be followed through every round.
function tvBracketTools(panel) {
  const toolbar = document.createElement('div')
  toolbar.className = 'tv-draw-tools'
  toolbar.hidden = true
  toolbar.innerHTML = `<label><input type="search" aria-label="Find team in bracket" placeholder="Find team" maxlength="90">
    <output aria-live="polite"></output></label>
    <button type="button" aria-label="Previous appearance" hidden></button>
    <button type="button" aria-label="Next appearance" hidden></button>
    <button type="button" hidden>My team</button>
    <button type="button" class="tv-draw-path" aria-pressed="false" hidden>Team path</button>
    <select aria-label="Jump to round" hidden></select>
    <button type="button" class="tv-draw-current" title="Show one round at a time" aria-pressed="false" hidden>Round view</button>`
  const [prev, next, mine, path, current] = toolbar.querySelectorAll('button')
  const input = toolbar.querySelector('input')
  const counter = toolbar.querySelector('output')
  const jump = toolbar.querySelector('select')
  const waiting = document.createElement('div')
  waiting.className = 'tv-draw-wait'
  waiting.textContent = 'Matchups will appear here when CMG posts the draw.'
  const controls =
    '.tournament-details-tab-bracket-buttons > div.mdl-button,.bracket-division-toggle'
  const name = el => el.textContent.trim()
  let entries = [],
    matches = [],
    active,
    own,
    frame,
    rounds = []
  const teams = new Map()
  const matchClass = '.cmg-tournament-bracket-match-wrapper'
  let traced, chosen, focused, hovered, expandedName, viewport, undecided, roundView
  const url = row => row?.querySelector('.bracket-team-name-wrapper a[href]')?.href
  const edges = new Map()
  // The native draw may include repeated round sizes and suppressed byes.
  // Only connect a confirmed winner to the same linked team in its next match.
  function trace(key) {
    if (traced === key) return
    for (const row of teams.get(traced) || []) {
      row.removeAttribute('data-tv-follow')
      const edge = edges.get(row)
      edge?.from.removeAttribute('data-tv-out')
      edge?.to.removeAttribute('data-tv-in')
    }
    traced = key
    for (const row of teams.get(key) || []) {
      row.dataset.tvFollow = ''
      const edge = edges.get(row)
      if (!edge) continue
      edge.from.dataset.tvOut = ''
      edge.to.dataset.tvIn = ''
    }
  }
  function closeName() {
    expandedName?.removeAttribute('data-tv-full')
    expandedName = null
  }
  function track(event) {
    const target =
      event.type === 'pointerout' || event.type === 'focusout' ? event.relatedTarget : event.target
    const row = target?.closest?.('.cmg-tournament-bracket-team-wrapper')
    const link = row && panel.contains(row) ? url(row) : null
    if (event.type.startsWith('pointer')) hovered = link
    else focused = link
    // Inspecting an opponent in the focused view must not erase the path.
    trace(pathKey || hovered || focused || chosen)
    if (row === expandedName) return
    closeName()
    const label = link && row.querySelector('.bracket-team-name')
    if (
      label &&
      (label.scrollWidth > label.clientWidth + 1 || label.scrollHeight > label.clientHeight + 1)
    ) {
      row.dataset.tvFull = name(label)
      expandedName = row
    }
  }
  function navigation() {
    jump.hidden =
      !viewport ||
      !!pathKey ||
      rounds.length < 2 ||
      (!roundView && viewport.scrollWidth <= viewport.clientWidth + 1)
    current.hidden = !undecided || !!pathKey || !!input.value.trim()
    toolbar.hidden = !entries.length && jump.hidden
  }
  const resized = new ResizeObserver(navigation)
  let pathKey
  function showRound(col) {
    roundView?.removeAttribute('data-tv-single')
    roundView = col
    if (col) col.dataset.tvSingle = ''
    panel.toggleAttribute('data-tv-round-view', !!col)
    current.setAttribute('aria-pressed', String(!!col))
    current.textContent = col ? 'Full bracket' : 'Round view'
    current.title = col ? 'Show all rounds' : 'Show one round at a time'
    jump.options[0].hidden = !!col
    jump.selectedIndex = col ? rounds.indexOf(col) + 1 : 0
    navigation()
  }
  function showPath(key) {
    if (key && roundView) showRound(null)
    pathKey = key
    for (const el of panel.querySelectorAll('[data-tv-step]')) el.removeAttribute('data-tv-step')
    for (const row of teams.get(key) || []) {
      const match = row.closest(matchClass)
      match.dataset.tvStep = ''
      match.parentElement.dataset.tvStep = ''
    }
    panel.toggleAttribute('data-tv-path', !!key)
    path.setAttribute('aria-pressed', String(!!key))
    path.textContent = key ? 'Full bracket' : 'Team path'
    navigation()
  }
  function reveal(row) {
    const viewport = row?.closest('.tournament-details-tab-bracket')
    if (!viewport) return
    const box = viewport.getBoundingClientRect(),
      target = row.getBoundingClientRect()
    viewport.scrollBy({
      left: target.left - box.left + (target.width - box.width) / 2,
      top: target.top - box.top + (target.height - box.height - 40) / 2,
      behavior:
        document.documentElement.hasAttribute('data-tv-reduce') ||
        matchMedia('(prefers-reduced-motion:reduce)').matches
          ? 'instant'
          : 'smooth',
    })
  }
  function select(index, scroll) {
    active?.removeAttribute('data-tv-hit')
    active = matches[index]
    if (active) active.dataset.tvHit = ''
    counter.textContent = active
      ? index + 1 + ' / ' + matches.length
      : input.value.trim()
        ? 'No team'
        : ''
    if (scroll && active) reveal(active)
  }
  // Preserve the selected team across compact/expanded redraws. A name
  // alone can also match another roster (e.g. a team's academy roster).
  let selectedTeam
  function find(scroll) {
    const query = input.value.trim().toLowerCase()
    matches = []
    for (const entry of entries) {
      const found =
        query && (selectedTeam ? entry.href === selectedTeam : entry.key.includes(query))
      entry.row.toggleAttribute('data-tv-found', !!found)
      if (found) matches.push(entry.row)
    }
    prev.hidden = next.hidden = matches.length < 2
    const ids = new Set(matches.map(url))
    chosen = query ? (ids.size === 1 ? url(matches[0]) : null) : own?.closest('a').href
    path.hidden = !chosen || !teams.has(chosen) || !viewport
    path.title = path.hidden ? '' : name(teams.get(chosen)[0].querySelector('.bracket-team-name'))
    if (pathKey && (path.hidden || pathKey !== chosen)) showPath(null)
    trace(chosen)
    select(
      scroll ? (selectedTeam ? matches.length - 1 : 0) : Math.max(0, matches.indexOf(active)),
      scroll,
    )
    navigation()
  }
  function advance(step) {
    if (matches.length)
      select((matches.indexOf(active) + step + matches.length) % matches.length, true)
  }
  prev.onclick = () => advance(-1)
  next.onclick = () => advance(1)
  path.onclick = () => {
    const entering = !pathKey
    showPath(entering ? chosen : null)
    const rows = teams.get(chosen)
    if (!rows?.length) return
    reveal(active || (entering ? rows[0] : rows.at(-1)))
  }
  jump.onchange = () => {
    const round = rounds[jump.selectedIndex - 1]
    if (roundView && round) {
      showRound(round)
      viewport.scrollTop = 0
      return
    }
    reveal(
      round?.querySelector('[data-tv-found],.bracket-team-name-current') ||
        round?.querySelector(matchClass),
    )
    jump.selectedIndex = 0
  }
  current.onclick = () => {
    const previous = roundView
    showRound(previous ? null : undecided?.parentElement)
    if (previous)
      reveal(
        previous.querySelector('[data-tv-found],.bracket-team-name-current') ||
          previous.querySelector(matchClass),
      )
    else if (undecided) reveal(undecided)
  }
  mine.onclick = () => {
    if (!own) return
    if (roundView) showRound(null)
    input.value = name(own)
    selectedTeam = own.closest('a').href
    find(true)
  }
  input.oninput = () => {
    if (roundView) showRound(null)
    selectedTeam = null
    find(true)
  }
  input.onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault()
      advance(e.shiftKey ? -1 : 1)
    }
    if (e.key === 'Escape' && input.value && !pathKey) {
      e.preventDefault()
      input.value = ''
      selectedTeam = null
      find(false)
    }
  }
  function onKey(e) {
    if (e.key === 'Escape') {
      closeName()
      if (roundView) {
        e.preventDefault()
        current.click()
      } else if (pathKey) {
        e.preventDefault()
        path.click()
      }
    }
    if (e.target.matches('[data-tv-draw-key]') && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      if (!e.repeat) e.target.click()
    }
  }
  // CMG supplies a heading inside the first match. Keep it in the native
  // markup and make the visible copy sticky across the entire round.
  const cards = col => [...col.querySelectorAll(':scope > ' + matchClass)]
  function describeRound(col, index, round, final, champion) {
    const label = col.querySelector('.round-name')
    const title = (label && name(label)) || 'Round ' + (index + 1)
    col.dataset.tvRound = title
    col.toggleAttribute('data-tv-title-match', final)
    col.toggleAttribute('data-tv-champion', champion)
    let heading = col.querySelector(':scope > .tv-draw-heading')
    if (!heading) {
      heading = document.createElement('div')
      heading.className = 'tv-draw-heading'
      heading.append(
        document.createElement('b'),
        document.createElement('span'),
        document.createElement('small'),
      )
      col.append(heading)
    }
    if (label) heading.setAttribute('aria-hidden', 'true')
    else heading.removeAttribute('aria-hidden')
    const text = [
      champion ? '' : String(index + 1).padStart(2, '0'),
      title,
      champion
        ? ''
        : final
          ? 'Title match'
          : round.length === 1
            ? '1 match'
            : round.length + ' matches',
    ]
    text.forEach((value, i) => {
      if (heading.children[i].textContent !== value) heading.children[i].textContent = value
    })
    const code = /^quarter[ -]?finals?$/i.test(title)
      ? 'QF'
      : /^semi[ -]?finals?$/i.test(title)
        ? 'SF'
        : 'Match'
    for (const [j, card] of round.entries()) {
      if (champion) continue
      const details = card.querySelector('.cmg-tournament-bracket-match-details')
      if (details) details.dataset.tvSeries = final ? 'Final' : code + ' ' + (j + 1)
      card.toggleAttribute('data-tv-decided', !!card.querySelector('.is-match-winner'))
      card.toggleAttribute(
        'data-tv-bye',
        [...card.querySelectorAll('.bracket-team-name')].some(
          team => !team.closest('a') && /^bye$/i.test(name(team)),
        ),
      )
    }
  }
  function refresh() {
    frame = 0
    if (!panel.isConnected || !panel.classList.contains('is-active')) return
    for (const button of panel.querySelectorAll(controls)) {
      if (!button.hasAttribute('tabindex') && !button.hasAttribute('role')) {
        button.tabIndex = 0
        button.setAttribute('role', 'button')
        button.dataset.tvDrawKey = ''
      }
      if (button.hasAttribute('data-tv-draw-key') && button.classList.contains('mdl-button'))
        button.setAttribute(
          'aria-pressed',
          String(button.classList.contains('bracket-color-button')),
        )
    }
    const previous = pathKey
    if (pathKey) showPath(null)
    const previousRound = roundView
    if (roundView) showRound(null)
    closeName()
    trace(null)
    hovered = focused = null
    teams.clear()
    edges.clear()
    for (const entry of entries) entry.row.removeAttribute('data-tv-found')
    entries = []
    own = null
    undecided = null
    const trees = [...panel.querySelectorAll('.cmg-tournament-bracket')].filter(
      tree => tree.getClientRects().length,
    )
    // Empty Vue app while the draw is pending. Don't overwrite division
    // messages, errors or a loading state supplied by CMG.
    const app = panel.querySelector('#tournament-details-bracket-app-vue')
    if (
      app &&
      !trees.length &&
      !app.querySelector(':scope > :not(.tournament-details-tab-bracket-buttons,template)') &&
      ![...app.childNodes].some(el => el.nodeType === 3 && name(el))
    ) {
      if (!waiting.isConnected) panel.append(waiting)
    } else waiting.remove()
    for (const tree of trees) {
      const columns = [...tree.querySelectorAll(':scope > .cmg-tournament-bracket-round')]
      const draw = columns.map(cards)
      const champion =
        draw.at(-1)?.length === 1 && !!draw.at(-1)[0].querySelector(':scope > .is-match-winner')
      const last = columns.length - (champion ? 2 : 1)
      const title =
        last >= 0 &&
        draw[last].length === 1 &&
        (champion ||
          /^(?:grand )?finals?$/i.test(
            columns[last].querySelector('.round-name')?.textContent.trim(),
          ))
      // Only fold a standalone winner under the final when at least four
      // opening matches provide enough vertical space for the podium.
      if (champion && title && draw[0].length >= 4) tree.dataset.tvPodium = String(last + 1)
      else tree.removeAttribute('data-tv-podium')
      for (const [i, col] of columns.entries()) {
        describeRound(col, i, draw[i], title && i === last, i > last)
        if (trees.length === 1 && draw[0].length > 8 && !undecided)
          undecided = draw[i].find(
            card =>
              !card.hasAttribute('data-tv-decided') &&
              card.querySelectorAll('.bracket-team-name-wrapper a[href]').length === 2,
          )
        // Don't invent a path when the source omits a round or suppresses
        // its connectors (for example, successive elimination rounds).
        const to = draw[i + 1]
        const count = draw[i].length
        col.dataset.tvLines =
          !to || col.querySelector('.hide-bracket-lines')
            ? 'none'
            : count && count === 2 * to.length
              ? 'pair'
              : count === 1 && to.length === 1
                ? 'final'
                : 'none'
        for (const team of col.querySelectorAll(
          '.bracket-team-name-wrapper a[href] .bracket-team-name',
        )) {
          const row = team.closest('.cmg-tournament-bracket-team-wrapper')
          if (!row) continue
          if (team.classList.contains('bracket-team-name-current')) own = team
          const href = team.closest('a').href
          if (href) {
            if (!teams.has(href)) teams.set(href, [])
            teams.get(href).push(row)
          }
          entries.push({ row, href, key: name(team).toLowerCase() })
        }
      }
      if (trees.length === 1 && draw[0]?.length > 8 && !undecided) undecided = draw[last]?.[0]
      for (const [index, col] of columns.entries()) {
        if (col.dataset.tvLines === 'none') continue
        for (const [i, from] of draw[index].entries()) {
          const winner = from.querySelector('.is-match-winner')
          const id = url(winner)
          if (!id) continue
          const to = draw[index + 1][Math.floor(i / 2)]
          if (to && teams.get(id)?.some(row => row.closest(matchClass) === to))
            edges.set(winner, { from, to })
        }
      }
    }
    mine.hidden = !own
    rounds = trees.length === 1 ? [...trees[0].querySelectorAll('[data-tv-round]')] : []
    const box = rounds[0]?.closest('.tournament-details-tab-bracket')
    if (viewport !== box) {
      resized.disconnect()
      viewport = box
      if (viewport) resized.observe(viewport)
    }
    if (
      jump.options.length !== rounds.length + 1 ||
      rounds.some((col, i) => jump.options[i + 1].text !== col.dataset.tvRound)
    ) {
      jump.replaceChildren(
        new Option('Jump to round', ''),
        ...rounds.map(col => new Option(col.dataset.tvRound)),
      )
    }
    if (toolbar.parentElement !== panel) panel.prepend(toolbar)
    find(false)
    if (previous && previous === chosen && !path.hidden) showPath(chosen)
    else if (undecided && rounds.includes(previousRound)) showRound(previousRound)
  }
  const observer = new MutationObserver(records => {
    if (
      frame ||
      !panel.classList.contains('is-active') ||
      !records.some(
        r =>
          !toolbar.contains(r.target) &&
          !r.target.closest?.('.tv-draw-heading') &&
          !(
            r.type === 'childList' &&
            r.addedNodes.length === 1 &&
            !r.removedNodes.length &&
            r.addedNodes[0].classList?.contains('tv-draw-heading')
          ) &&
          (r.type !== 'attributes' ||
            r.target.matches(
              '#brackets,.cmg-tournament-bracket,.bracket-division-content,.bracket-team-name,.cmg-tournament-bracket-team-wrapper,.bracket-team-name-wrapper a,.mdl-button',
            )),
      )
    )
      return
    frame = requestAnimationFrame(refresh)
  })
  panel.addEventListener('keydown', onKey)
  const events = ['pointerover', 'pointerout', 'focusin', 'focusout']
  for (const type of events) panel.addEventListener(type, track)
  observer.observe(panel, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'href'],
    characterData: true,
  })
  refresh()
  return () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
    resized.disconnect()
    trace(null)
    closeName()
    if (pathKey) showPath(null)
    if (roundView) showRound(null)
    for (const type of events) panel.removeEventListener(type, track)
    panel.removeEventListener('keydown', onKey)
    toolbar.remove()
    waiting.remove()
    for (const el of panel.querySelectorAll('[data-tv-draw-key]')) {
      for (const attr of ['data-tv-draw-key', 'tabindex', 'role', 'aria-pressed'])
        el.removeAttribute(attr)
    }
    for (const heading of panel.querySelectorAll('.tv-draw-heading')) heading.remove()
    for (const attr of [
      'data-tv-round',
      'data-tv-lines',
      'data-tv-hit',
      'data-tv-found',
      'data-tv-series',
      'data-tv-title-match',
      'data-tv-decided',
      'data-tv-bye',
      'data-tv-champion',
      'data-tv-podium',
    ])
      for (const el of panel.querySelectorAll('[' + attr + ']')) el.removeAttribute(attr)
  }
}
