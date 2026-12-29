// One result per visit. Keep this outside tvRoom because CMG patches the
// records and Elo separately, recreating the table multiple times.
function tvArenaFinish() {
  let state, banner, timeout
  function dismiss() {
    if (!banner) return
    clearTimeout(timeout)
    banner.remove()
    banner = null
    document.removeEventListener('visibilitychange', dismiss)
    window.removeEventListener('pagehide', dismiss)
  }
  function participant(root) {
    return [...root.querySelectorAll('.skill-play-match-team > h2[data-tv-arena]')].find(h =>
      /^your team\b/i.test(h.textContent.trim()),
    )
  }
  function syncPoints(heading) {
    const plate = banner.querySelector('.tv-finish-plate')
    const points = plate.querySelector('span')
    const delta = heading.nextElementSibling?.querySelector('[data-tv-stat=elo]')
    if (!delta) {
      points?.remove()
      return
    }
    const label = points || document.createElement('span')
    if (label.textContent !== delta.textContent) label.textContent = delta.textContent
    if (!points) plate.append(label)
  }
  function update(root) {
    if (state === 'done' && !banner) return
    // toggleArena validates the pair of opposing results first. A public
    // Team 1/Team 2 room and individual chat reports cannot award a win.
    const own = participant(root)
    if (banner) {
      if (own?.dataset.tvArena !== banner.dataset.result) dismiss()
      else syncPoints(own)
      return
    }
    if (!own) return
    const outcome = own.dataset.tvArena
    if (outcome === 'pending') {
      state = 'pending'
      return
    }
    if (outcome !== 'W' && outcome !== 'L') return
    const observed = state === 'pending'
    state = 'done'
    if (
      !observed ||
      document.hidden ||
      document.documentElement.hasAttribute('data-tv-reduce') ||
      !matchMedia('(min-width:768px) and (prefers-reduced-motion:no-preference)').matches
    )
      return
    const victory = outcome === 'W'
    const el = document.createElement('div')
    el.className = 'tv-arena-finish'
    el.dataset.result = outcome
    el.setAttribute('aria-hidden', 'true')
    el.innerHTML =
      tvFinishWing(victory) +
      '<div class="tv-finish-plate">' +
      tvFinishEmblem(victory) +
      '<strong>' +
      (victory ? 'Victory' : 'Defeat') +
      '</strong></div>' +
      tvFinishWing(victory)
    banner = el
    syncPoints(own)
    el.addEventListener('animationend', event => {
      if (event.target !== el || event.animationName !== 'tv-finish-hold' || banner !== el) return
      dismiss()
      // CMG can replace the summary while the reveal is running. Only
      // finish on the current participant's emblem when the outcome agrees.
      const heading = participant(root)
      if (heading?.dataset.tvArena === outcome)
        heading.nextElementSibling?.querySelector('.tv-award')?.setAttribute('data-tv-settled', '')
    })
    document.addEventListener('visibilitychange', dismiss)
    window.addEventListener('pagehide', dismiss)
    document.body.append(el)
    timeout = setTimeout(dismiss, 3000)
  }
  return { update, dismiss }
}

// Draw each feather separately so it can fan out from the edge of the plate.
// The losing side uses a shorter, broken silhouette.
function tvFinishWing(victory) {
  const feathers = victory
    ? `<g><path d="M0 2h76L65 14H22z"/><path fill="#fff5" d="M0 2h76L19 7z"/></g>
       <g><path d="M17 17h59L65 29H36z"/><path fill="#0003" d="M17 17h59L30 22z"/></g>
       <g><path d="M37 32h39L65 44H53z"/><path fill="#0004" d="M37 32h39L49 37z"/></g>`
    : `<g><path d="M15 5h22l11 12H34zM43 5h33L65 17H54z"/></g>
       <g><path d="M33 20h19l10 12H49zM58 20h18L66 31z"/></g>
       <g><path d="M53 35h23L65 45z"/></g>`
  return (
    '<svg class="tv-finish-wing" viewBox="0 0 76 48" fill="currentColor" aria-hidden="true">' +
    feathers +
    '</svg>'
  )
}

// The reveal and the final scoreboard use the same artwork.
function tvFinishEmblem(victory) {
  const art = victory
    ? `<path fill="#c37926" d="M14 10H3l2 11 8 8 9 1-2-5-5-1-6-5-1-5h7zm28 0h11l-2 11-8 8-9 1 2-5 5-1 6-5 1-5h-7z"/>
       <path fill="#ffe6a2" d="M3 10h11v3H6l2 7 7 6-4-1-6-5zm50 0H42v3h8l-2 7-7 6 4-1 6-5z"/>
       <path fill="#ffca55" d="M12 7h32l-3 17-9 10-1 6 10 5v4H15v-4l10-5-1-6-9-10z"/>
       <path fill="#fff1ae" d="M12 7h10l-1 16 5 10-11-9zM25 40h4l-5 5h-9z"/>
       <path fill="#ad5d19" d="M36 9h8l-3 15-9 10-4 1 7-12zM28 35l4-1-1 6-3 1zm3 5 10 5h-9z"/>
       <path fill="#894817" d="M15 47h26v3H15zM12 9h32v3H12z"/>
       <path fill="#ffefa5" d="M10 5h36v4H10zM15 45h26v2H15z"/>
       <path fill="#79400d" d="m28 13 2.8 5.1 5.7 1-4 4.1.8 5.7-5.3-2.6-5.3 2.6.8-5.7-4-4.1 5.7-1z"/>
       <path fill="#fff5c8" d="m28 13 2.8 5.1 5.7 1-8.5 2.1z"/>
       <path class="tv-cup-glint" fill="#fff" d="M42 0l2.2 7.8L52 10l-7.8 2.2L42 20l-2.2-7.8L32 10l7.8-2.2z"/>`
    : `<g class="tv-guard-left">
         <path fill="#ffaca0" d="M4 12 28 3l-8 19 8 2-10 21L7 34z"/>
         <path fill="#ac4145" d="m4 12 6 5 3 14 5 14L7 34z"/>
         <path fill="#642734" d="m10 16 10-4-6 13 8 2-5 9-4-5z"/>
         <path fill="#ffdbca" d="M4 12 28 3l-8 9-10 4z"/>
       </g>
       <g class="tv-guard-right">
         <path fill="#fb7979" d="m36 6 16 6-3 21-8 10-13 9-6-4 14-27-9-2z"/>
         <path fill="#ffbeb0" d="m36 6 16 6-6 5-13-4zM22 48l6-3 13-8-1 6-12 9z"/>
         <path fill="#ad3a45" d="m52 12-3 21-8 10-13 9v-7l15-14 3-14z"/>
         <path fill="#642734" d="m37 15 9 2-3 14-13 11 11-23-6-1z"/>
       </g>`
  return (
    '<svg class="tv-finish-emblem" viewBox="0 0 56 56" width="48" height="48" aria-hidden="true">' +
    art +
    '</svg>'
  )
}

// Let CMG keep its own heading and result nodes for updates and screen readers.
// Everything visible here belongs to the disposable summary, including Elo.
function tvTeamScore(side) {
  const heading = side?.querySelector(':scope > h2[data-tv-arena]')
  const bar = heading?.nextElementSibling
  if (
    !bar?.matches('[data-tv-stat=summary]') ||
    heading.querySelector('a,button,input,[role=button]')
  )
    return
  const title = heading.textContent.trim().replace(/\s+/g, ' ')
  const team = /^(Team [12]|(?:Your|Enemy) Team)\b/i.exec(title)
  if (!team) return
  const line = document.createElement('div')
  line.className = 'tv-side'
  const name = document.createElement('span')
  name.className = 'tv-side-name'
  name.setAttribute('aria-hidden', 'true')
  name.textContent = team[1].replace(/ Team$/, ' team')
  if (/\(host\)/i.test(title)) {
    const host = document.createElement('span')
    host.className = 'tv-side-host'
    host.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="10" r="2" fill="currentColor"/><path d="M8 6a5.6 5.6 0 0 0 0 8m8-8a5.6 5.6 0 0 1 0 8M5 3a10 10 0 0 0 0 14M19 3a10 10 0 0 1 0 14M12 12v8M9 21h6"/></svg>Host'
    name.append(host)
  }
  line.append(name)
  const outcome = heading.dataset.tvArena
  const elo = bar.querySelector('[data-tv-stat=elo]')
  if (outcome !== 'pending') {
    const award = document.createElement('div')
    award.className = 'tv-award'
    award.innerHTML = tvFinishEmblem(outcome === 'W')
    const result = document.createElement('span')
    result.className = 'tv-outcome'
    result.setAttribute('aria-hidden', 'true')
    result.textContent = outcome === 'W' ? 'Victory' : 'Defeat'
    award.append(result)
    if (elo) award.append(elo)
    line.append(award)
  }
  const record = document.createElement('div')
  record.className = 'tv-combined'
  record.append(...bar.querySelectorAll(':scope > :not([data-tv-stat=estimate])'))
  bar.prepend(line, record)
  return !!elo
}

// The two marks identify the left and right rosters, independent of who
// hosted or won. Keep the actual names and outcomes in CMG's headings.
function tvSideMark(right) {
  const shape = right
    ? `<path d="M1 11 19 8 40 9 55 16 49 19 61 24 55 26Q64 34 59 45L55 38 42 40 34 49 38 60 23 52 8 34 19 36 5 23 21 25Z"/>
       <path fill="var(--shade)" d="m2 12 26 6 18 8-8 6-10-7-19-2 12 2zM10 34l18 7 16-5-9 13 3 11-15-8 6 1z"/>
       <path fill="var(--cut)" d="m19 17 34 10-15 5-5-8zM26 33l12 1 15-6-5 6-14 5z"/>
       <path fill="var(--shine)" d="m32 22 12 4-6 1zM1 11l19-3 20 1 12 6-16-3z"/>
       <path fill="var(--shade)" d="m55 26 6-2-7 8-2 3 4-1 3 6q0-9-4-14"/> `
    : `<path d="M3 3 21 12 28 3 34 14 42 17 47 26 62 32 56 45 45 44 52 50 40 51 28 62 14 52 5 41 11 42 2 32 8 26 8 20Z"/>
       <path fill="var(--shade)" d="m3 3 19 18-9-1 6 6-7 5 10 2-4 4 15 7-5 18-7-12 3 1-12-13 2-8-6-4V20zM28 3l1 11-8-2z"/>
       <path fill="var(--cut)" d="m22 19 19 6 6 9-12-3zM45 31l17 1-6 7-2-4zM23 34l15 5 18 3-1 3-13-1 9 6-16-4z"/>
       <path fill="var(--shine)" d="m32 25 8 2 1 2-5-1zM22 12l20 5 5 9-9-6zM30 47l10 4-12 11z"/>`
  return (
    '<svg class="tv-side-mark" viewBox="0 0 64 64" width="50" height="50" fill="currentColor" aria-hidden="true">' +
    (right ? '<g transform="translate(64 0) scale(-1 1)">' + shape + '</g>' : shape) +
    '</svg>'
  )
}

// Give the two estimates a single scale when the rosters are side by side.
// Keep each original percentage with its own team for screen readers and
// for narrower layouts where the teams are stacked.
function tvCompareTeams(root) {
  const vs = root.querySelector(
    '.skill-play-match-content > .skill-play-match-team + .skill-play-match-versus',
  )
  if (!vs || !vs.nextElementSibling?.matches('.skill-play-match-team')) return
  const sides = [vs.previousElementSibling, vs.nextElementSibling]
  const [left, right] = sides.map(side =>
    side.querySelector(':scope > [data-tv-stat=summary]:has(.tv-side) > [data-tv-stat=estimate]'),
  )
  if (!left || !right || left.dataset.basis !== right.dataset.basis) return
  sides.forEach((side, index) =>
    side.querySelector('.tv-side').insertAdjacentHTML('afterbegin', tvSideMark(index === 1)),
  )
  const scale = document.createElement('button')
  scale.type = 'button'
  scale.className = 'tv-comparison'
  scale.dataset.basis = left.dataset.basis
  scale.setAttribute('aria-label', 'How the win chance is estimated')
  scale.style.setProperty('--split', left.style.getPropertyValue('--tv-probability'))
  for (const el of [
    left.querySelector('b'),
    left.querySelector('[data-tv-stat=label]'),
    right.querySelector('b'),
  ]) {
    const part = document.createElement(el.tagName)
    part.textContent = el.textContent.trim()
    scale.append(part)
  }
  scale.querySelectorAll('b').forEach((part, i) => {
    part.dataset.team = sides[i].querySelector('.tv-side-name').firstChild.textContent.trim()
  })
  const panel = document.createElement('div')
  panel.className = 'tv-odds-panel'
  panel.popover = 'auto'
  panel.setAttribute('role', 'region')
  panel.setAttribute('aria-label', 'Win chance breakdown')
  const forecasts = [left, right]
  const table = document.createElement('table')
  const row = (tag, label, values) => {
    const tr = table.insertRow()
    for (const [i, value] of [label, ...values].entries()) {
      const cell = document.createElement(i ? tag : 'th')
      if (i === 0) cell.scope = 'row'
      else if (tag === 'th') cell.scope = 'col'
      cell.textContent = value
      tr.append(cell)
    }
  }
  const heading = table.createCaption()
  heading.textContent =
    left.dataset.basis === 'pre-match'
      ? 'Before the match'
      : left.dataset.basis === 'records'
        ? 'Based on current records'
        : 'Win chance'
  row(
    'th',
    '',
    sides.map(side => side.querySelector('.tv-side-name').firstChild.textContent),
  )
  sides.forEach((side, index) => {
    table.rows[0].cells[index + 1].prepend(side.querySelector('.tv-side-mark').cloneNode(true))
  })
  row(
    'td',
    'Combined record',
    forecasts.map(el => el.dataset.record),
  )
  row(
    'td',
    'Adjusted win rate',
    forecasts.map(el => el.dataset.adjusted),
  )
  row(
    'td',
    'Estimated chance',
    forecasts.map(el => el.querySelector('b').textContent),
  )
  const note = document.createElement('p')
  note.textContent =
    'To balance short histories, the estimate adds five wins and five losses per player. It then compares the odds from each team’s average win rate.'
  const caveat = document.createElement('p')
  caveat.textContent = left.hasAttribute('data-limited')
    ? 'At least one player has fewer than ten games.'
    : 'This estimate excludes party size and opponent strength.'
  const close = document.createElement('button')
  close.type = 'button'
  close.setAttribute('aria-label', 'Close win chance breakdown')
  close.popoverTargetElement = panel
  close.popoverTargetAction = 'hide'
  close.innerHTML =
    '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M3 13 13 3"/></svg>'
  panel.append(close, table, note, caveat)
  scale.popoverTargetElement = panel
  // CMG hides the decorative VS separator from assistive technology.
  // Expose the new control for as long as it occupies that slot.
  const hidden = vs.getAttribute('aria-hidden')
  if (hidden === 'true') vs.removeAttribute('aria-hidden')
  vs.append(scale, panel)
  return () => {
    scale.remove()
    panel.remove()
    if (hidden === 'true') vs.setAttribute('aria-hidden', hidden)
  }
}

// Share the heading and player tracks across the two native tables. Vue can
// populate one roster first, so reserve enough rows for the longer side.
function tvPairRosters(root) {
  const vs = root.querySelector(
    '.skill-play-match-content > .skill-play-match-team + .skill-play-match-versus',
  )
  if (!vs?.nextElementSibling?.matches('.skill-play-match-team')) return
  const sides = [vs.previousElementSibling, vs.nextElementSibling]
  const tables = sides.map(side =>
    side.querySelector(':scope > .skill-play-match-table-wrap > table[data-tv-arena=roster]'),
  )
  if (
    tables.some(table => table?.tBodies.length !== 1) ||
    sides.some(side => side.querySelector(':scope > [data-tv-stat=summary]:not(:has(.tv-side))'))
  )
    return
  const content = vs.parentElement
  content.dataset.tvRosterRows = Math.max(...tables.map(table => table.rows.length))
  return () => delete content.dataset.tvRosterRows
}

// Retain the viewer's choice through CMG's in-place result and roster updates.
const tvRoomLayouts = new WeakMap()

// Use the column order already validated by toggleArena. Keep every native node
// in place so profile links, social actions and Vue updates still work.
function tvRoom(root) {
  const title = document.createElement('div')
  title.className = 'tv-title'
  title.innerHTML = `<a class="tv-room-back" href="/cmg-arena"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 12H4m7-7-7 7 7 7"/></svg>Back to Arena</a>
    <nav aria-label="Arena">
      <a href="/cmg-arena/call-of-duty-modern-warfare-4/matches">MW4 match history</a>
    </nav>`
  const chat = document.createElement('button')
  chat.type = 'button'
  chat.hidden = true
  chat.dataset.tvRoomChat = ''
  chat.innerHTML = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-9l-6 4V7a3 3 0 0 1 3-3Z"/></svg>Resume chat`
  title.querySelector('nav').prepend(chat)
  // Leave the live room and its chat running. Let the destination resolve
  // the current topic ID from this match's own ladder.
  const rules = [
    ...root.querySelectorAll('.skill-play-match-overview .skill-play-match-links a[href]'),
  ].filter(
    a =>
      a.origin === location.origin &&
      /^\/cmg-arena\/ladders\/[0-9a-f-]+\/rules\/?$/i.test(a.pathname),
  )
  if (
    rules.length === 1 &&
    root.querySelector('.skill-play-match-team h2[data-tv-arena=pending]')
  ) {
    const settings = document.createElement('a')
    settings.href = rules[0].href
    settings.hash = 'tv-lobby-settings'
    settings.target = '_blank'
    settings.rel = 'noopener'
    settings.setAttribute('aria-label', 'Lobby settings (opens in a new tab)')
    settings.innerHTML =
      '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg>Lobby settings'
    chat.after(settings)
  }
  root.querySelector('[data-tv-native]')?.append(title)
  const subtitle = root.querySelector('.skill-play-match-subtitle')
  const mode = root.querySelector('.skill-play-match-title')
  if (
    subtitle &&
    !subtitle.children.length &&
    subtitle.textContent.trim() === mode?.textContent.trim()
  )
    subtitle.dataset.tvRepeated = ''
  const cells = []
  const divisions = []
  const samples = []
  for (const table of root.querySelectorAll('table[data-tv-arena=roster]')) {
    const [header, ...rows] = table.rows
    const labels = Array.from(header.cells, cell => cell.textContent.trim())
    const side = table.closest('.skill-play-match-team')
    const shared = tvTeamScore(side)
    const pending = side?.querySelector('h2[data-tv-arena=pending]')
    for (const row of rows)
      for (const cell of row.cells) {
        cell.dataset.tvColumn = labels[cell.cellIndex].replace(/\s*\/\s*/g, '/')
        if (cell.dataset.tvArena === 'division') {
          const rank = cell.querySelector('.arena-rank-badge__icon[alt]')?.alt.trim()
          if (rank) {
            cell.dataset.tvDivision = rank
            divisions.push(cell)
          }
        }
        // A shared change already appears above the team. Repurpose its
        // column just like a pending result without modifying the source.
        if (
          cell.matches('.skill-play-match-change:not([aria-label])') &&
          (shared || (pending && /^[—–-]?$/.test(cell.textContent.trim())))
        ) {
          const index = labels.findIndex(label => /^win\s*\/\s*loss$/i.test(label))
          const record = row.cells[index]?.cloneNode(true)
          record
            ?.querySelectorAll('[data-tv-stat=rate],.skill-play-stat-reset')
            .forEach(node => node.remove())
          const result =
            /^(\d{1,9}|\d{1,3}(?:,\d{3}){1,2})\s*\/\s*(\d{1,9}|\d{1,3}(?:,\d{3}){1,2})$/.exec(
              record?.textContent.trim(),
            )
          if (result) {
            const games =
              Number(result[1].replaceAll(',', '')) + Number(result[2].replaceAll(',', ''))
            cell.dataset.tvGames = games.toLocaleString('en-US')
            cell.setAttribute('aria-label', 'Games played: ' + cell.dataset.tvGames)
            samples.push(cell)
          }
        }
        cells.push(cell)
      }
  }
  const comparison = tvCompareTeams(root)
  const unpair = tvPairRosters(root)
  const stopGroups = tvQueueGroups(root)
  const stopProfiles = tvRoomProfiles(root)
  const stopCopy = tvRoomCopy(root)
  const stopCards = tvRoomCards(root)
  if (unpair) {
    const layout = document.createElement('div')
    layout.className = 'tv-team-layout'
    layout.setAttribute('role', 'group')
    layout.setAttribute('aria-label', 'Team layout')
    function select(wide) {
      root.toggleAttribute('data-tv-wide-teams', wide)
      layout.firstElementChild.setAttribute('aria-pressed', String(wide))
      layout.lastElementChild.setAttribute('aria-pressed', String(!wide))
    }
    for (const label of ['Full-width teams', 'Side by side']) {
      const button = document.createElement('button')
      button.type = 'button'
      button.innerHTML =
        '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="3" width="16" height="5" rx="1.2"/><rect x="2" y="12" width="16" height="5" rx="1.2"/></svg>'
      button.append(label)
      button.onclick = () => {
        const wide = button === layout.firstElementChild
        tvRoomLayouts.set(root, wide)
        select(wide)
      }
      layout.append(button)
    }
    // Choose once, before paint. Late profile updates shouldn't move
    // a player or override a layout the user has just selected.
    select(
      tvRoomLayouts.get(root) ?? Boolean(root.querySelector('[data-tv-roster-rows] .tv-view-card')),
    )
    chat.after(layout)
  }
  return () => {
    root.removeAttribute('data-tv-wide-teams')
    stopCards()
    unpair?.()
    comparison?.()
    stopGroups()
    stopProfiles()
    stopCopy()
    title.remove()
    subtitle?.removeAttribute('data-tv-repeated')
    for (const cell of samples) {
      cell.removeAttribute('aria-label')
      delete cell.dataset.tvGames
    }
    for (const cell of cells) delete cell.dataset.tvColumn
    for (const cell of divisions) delete cell.dataset.tvDivision
  }
}

// CMG adds the art after each profile loads. Its custom property includes
// a dark overlay. Use just the local image so a preview can show the original.
function tvRoomCards(root) {
  const cards = new Map()
  function remove(row) {
    const card = cards.get(row)
    if (!card) return
    card.trigger.remove()
    card.panel.remove()
    row.style.removeProperty('--tv-card-art')
    row.style.removeProperty('--tv-card-ratio')
    cards.delete(row)
  }
  function sync(row) {
    const value = row.style.getPropertyValue('--skill-play-calling-card-desktop')
    const path =
      /url\(\s*["']?(\/resource\/calling-cards\/[\w-]+\.(?:webp|png|gif|jpe?g))["']?\s*\)\s*$/i.exec(
        value,
      )?.[1]
    if (!path) return remove(row)
    if (cards.get(row)?.path === path) return
    remove(row)
    const portrait = row.querySelector('.skill-play-match-avatar')
    const player = row.querySelector('.skill-play-match-username')?.textContent.trim()
    if (!portrait || portrait.closest('a,button') || !player) return
    const trigger = document.createElement('button')
    trigger.type = 'button'
    trigger.className = 'tv-view-card'
    const reward = row
      .querySelector('.calling-card-info-tooltip,.calling-card-info-cell .mdl-tooltip')
      ?.textContent.trim()
    trigger.title = reward || 'View calling card'
    trigger.setAttribute('aria-label', 'View calling card for ' + player)
    trigger.innerHTML =
      '<svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><rect x="1.5" y="4" width="17" height="12" rx="2"/><path d="m2 14 5-5 4 4 3-3 4 4"/><circle cx="13.5" cy="7.5" r=".55"/></svg>'
    const panel = document.createElement('div')
    panel.className = 'tv-card-preview'
    panel.popover = 'auto'
    panel.setAttribute('role', 'dialog')
    panel.setAttribute('aria-label', player + ' calling card')
    const caption = document.createElement('strong')
    caption.textContent = player
    if (reward) {
      const description = document.createElement('span')
      description.textContent = reward.replace(/^Calling Card:\s*/i, '')
      caption.append(description)
    }
    const close = document.createElement('button')
    close.type = 'button'
    close.setAttribute('aria-label', 'Close calling card')
    close.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m4 4 12 12m0-12L4 16"/></svg>'
    trigger.popoverTargetElement = close.popoverTargetElement = panel
    close.popoverTargetAction = 'hide'
    panel.append(caption, close)
    const card = { path, trigger, panel }
    cards.set(row, card)
    row.style.setProperty('--tv-card-art', 'url("' + location.origin + path + '")')
    // Some CMG designs are taller than the standard 1255 × 72 strip.
    // Use the same resource as the background, never the mobile thumbnail.
    const art = new Image()
    art.onload = () => {
      if (cards.get(row) !== card || !art.naturalWidth) return
      const ratio = art.naturalHeight / art.naturalWidth
      if (ratio > 0 && ratio <= 0.12) row.style.setProperty('--tv-card-ratio', String(ratio))
    }
    art.src = path
    portrait.append(trigger)
    row.cells[0].append(panel)
  }
  const rows = root.querySelectorAll(
    'table[data-tv-arena=roster] tbody tr:has(.skill-play-match-avatar)',
  )
  const observer = new MutationObserver(records => {
    for (const record of records) sync(record.target)
  })
  for (const row of rows) {
    sync(row)
    observer.observe(row, { attributes: true, attributeFilter: ['style'] })
  }
  return () => {
    observer.disconnect()
    for (const row of cards.keys()) remove(row)
  }
}

function tvRoomCopy(root) {
  const status = document.createElement('div')
  status.className = 'tv-copy-status'
  status.setAttribute('role', 'status')
  const buttons = []
  let timer,
    copied,
    attempt = 0
  function resetFeedback() {
    copied?.classList.remove('tv-copied')
    copied = null
    status.textContent = ''
  }
  // Desktop uses a bare text node. Mobile wraps the ID beside the logo.
  // Never read the surrounding cell, which can also contain earnings.
  function read(tag) {
    const name = tag.querySelector(':scope > .skill-play-match-roster__tag-name') || tag
    const parts = [...name.childNodes].filter(n => n.nodeType === 3 && n.data.trim())
    return parts.length === 1 ? parts[0].data.trim() : ''
  }
  for (const tag of root.querySelectorAll(
    '.skill-play-match-team span.skill-play-match-gamertag[title^="Activision ID" i]',
  )) {
    if (!read(tag) || tag.closest('a,button') || tag.querySelector('a,button')) continue
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'tv-copy-id'
    button.title = 'Copy Activision ID'
    button.setAttribute('aria-label', button.title + ' ' + read(tag))
    button.innerHTML =
      '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">' +
      '<g><rect x="7" y="7" width="10" height="11" rx="2"/><path d="M4 13H3.5A1.5 1.5 0 0 1 2 11.5v-8A1.5 1.5 0 0 1 3.5 2h8A1.5 1.5 0 0 1 13 3.5V4"/></g>' +
      '<path display="none" d="M3 10l4.5 4.5L17 5" stroke-width="2.4" stroke-linejoin="round" pathLength="1"/></svg>'
    button.onclick = async event => {
      if (!event.isTrusted) return
      const id = read(tag)
      if (!id || !button.isConnected) return
      const current = ++attempt
      clearTimeout(timer)
      resetFeedback()
      try {
        await navigator.clipboard.writeText(id)
        if (current !== attempt) return
        copied = button
        copied.classList.add('tv-copied')
        status.textContent = 'Activision ID copied'
      } catch {
        if (current !== attempt) return
        status.textContent = 'Copy failed. Select the ID to copy it manually.'
      }
      timer = setTimeout(resetFeedback, 2600)
    }
    tag.append(button)
    buttons.push(button)
  }
  if (buttons.length) document.body.append(status)
  return () => {
    attempt++
    clearTimeout(timer)
    status.remove()
    for (const button of buttons) {
      button.onclick = null
      button.remove()
    }
  }
}

// CMG numbers parties independently on the two sides and repeats the same
// players in its narrow layout. Count the desktop table once per side.
function tvQueueGroups(root) {
  const tables = [...root.querySelectorAll('table[data-tv-arena=roster]')]
  const labels = new Map()
  function clear(row) {
    labels.get(row)?.remove()
    labels.delete(row)
    delete row.dataset.tvQueueGroup
    delete row.dataset.tvJoinedNext
  }
  function update() {
    const grouped = new Set()
    for (const [side, table] of tables.entries()) {
      const parties = new Map()
      for (const row of table.rows) {
        const group = row.getAttribute('data-party-group')
        const user = row.querySelector('.skill-play-match-user')
        const name = user?.querySelector('.skill-play-match-username')?.textContent.trim()
        if (!name || !/^[1-9]\d*$/.test(group)) continue
        if (!parties.has(group)) parties.set(group, [])
        parties.get(group).push({ row, user, name })
      }
      const confirmed = [...parties.values()].filter(
        members => members.length >= 2 && members.length <= 4,
      )
      for (const [index, members] of confirmed.entries()) {
        const size = members.length
        const kind = size === 2 ? 'Duo' : size === 3 ? 'Trio' : 'Party of 4'
        const text = kind + (confirmed.length > 1 ? ' ' + String.fromCharCode(65 + index) : '')
        for (const { row, user } of members) {
          grouped.add(row)
          let label = labels.get(row)
          if (!label) {
            label = document.createElement('span')
            label.className = 'tv-queue-group'
            label.setAttribute('role', 'img')
            labels.set(row, label)
          }
          if (label.parentNode !== user) user.append(label)
          if (label.textContent !== text) label.textContent = text
          label.title =
            'Queued with ' +
            members
              .filter(m => m.row !== row)
              .map(m => m.name)
              .join(', ')
          label.setAttribute('aria-label', text + '. ' + label.title)
          row.dataset.tvQueueGroup = String(2 * side + index)
          row.toggleAttribute(
            'data-tv-joined-next',
            members.some(m => m.row === row.nextElementSibling),
          )
        }
      }
    }
    for (const row of labels.keys()) if (!grouped.has(row)) clear(row)
  }
  const observer = new MutationObserver(update)
  for (const table of tables)
    observer.observe(table, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['data-party-group'],
    })
  update()
  return () => {
    observer.disconnect()
    for (const row of labels.keys()) clear(row)
  }
}

// Only the flag in the verified profile byline is relevant. Treat it as
// a profile region, never as a server, player's location or latency.
function tvProfileRegion(profile) {
  const countries = new Map()
  for (const icon of profile.querySelectorAll(
    '.profile-header-text img[src],.profile-header-name img[data-tv-region]',
  )) {
    let url
    try {
      url = new URL(icon.getAttribute('src'), location.origin)
    } catch {
      continue
    }
    if (
      url.protocol !== 'https:' ||
      !['www.checkmategaming.com', 'checkmategaming.com'].includes(url.host) ||
      url.username ||
      url.password
    )
      continue
    const code = /^\/theme\/cmg2\/src\/images\/([a-z]{2})\.png$/i
      .exec(url.pathname)?.[1]
      .toUpperCase()
    if (!code || code === 'ZZ') continue
    const name = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' }).of(code)
    if (name) countries.set(code, { code, name })
  }
  if (countries.size === 1) return countries.values().next().value
}

function tvPlayerFlag(region) {
  const flag = document.createElement('span')
  flag.className = 'tv-player-flag'
  flag.setAttribute('role', 'img')
  flag.title = 'Profile region · ' + region.name
  flag.setAttribute('aria-label', flag.title)
  flag.dataset.region = region.code
  flag.textContent = region.code
  return flag
}

// Match the Arena game to the public profile's game box, never its
// career totals. A game with no published record is different from zero.
function tvRoomGame(root) {
  const logo = root.querySelector('.match-details-cover-logo')
  const name = logo?.alt?.trim().replace(/\s+logo$/i, '')
  if (!name) return
  return { name, short: /^Call of Duty:? Modern Warfare 4$/i.test(name) ? 'MW4' : name }
}
function tvPublicPlayerStats(html, id, game) {
  const fragment = document.createElement('template')
  fragment.innerHTML = html
  const profiles = fragment.content.querySelectorAll('#profile-page-container[data-member-id]')
  if (profiles.length !== 1 || profiles[0].dataset.memberId !== id) return
  const profile = profiles[0]
  const stats = { region: tvProfileRegion(profile) }
  if (!game) return stats
  const normalize = text =>
    text
      .toLowerCase()
      .replace(/[:\s]+/g, ' ')
      .trim()
  const boxes = [...profile.querySelectorAll('.game-panels-container game-box[game-name]')].filter(
    box => normalize(box.getAttribute('game-name')) === normalize(game.name),
  )
  if (boxes.length !== 1) return stats
  const gold = boxes[0].getAttribute(':gold-trophies')?.trim()
  const earnings = boxes[0].getAttribute(':earnings')?.trim()
  if (/^\d{1,8}$/.test(gold)) stats.gold = Number(gold).toLocaleString('en-US')
  if (/^\d{1,9}(?:\.\d{1,2})?$/.test(earnings))
    stats.earnings = Number(earnings).toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD',
    })
  return stats
}

function tvRoomProfiles(root) {
  const game = tvRoomGame(root)
  const path = location.pathname,
    controller = new AbortController(),
    { signal } = controller
  const players = new Map(),
    inserted = new Map()
  const desktop = matchMedia('(min-width:768px)')
  function identify(link) {
    if (!link || !link.isConnected || link.origin !== location.origin) return
    return /^\/profile\/(\d{1,12})\/[^/]+\/?$/.exec(link.pathname)?.[1]
  }
  function show({ cell, link, id }, stats) {
    if (
      signal.aborted ||
      !stats ||
      path !== location.pathname ||
      !root.contains(cell) ||
      identify(link) !== id ||
      !cell.closest('tr')?.contains(link)
    )
      return
    const user = link.closest('.skill-play-match-user')
    if (user && stats.region && !user.querySelector('.tv-player-flag')) {
      const flag = tvPlayerFlag(stats.region)
      const identity = link.closest('.skill-play-match-username-group') || link
      identity.after(flag)
      inserted.set(flag, { link, id, cell: user })
    }
    if (!stats.gold && !stats.earnings) return
    const group = document.createElement('span')
    group.dataset.tvTournaments = ''
    group.dataset.game = game.short
    function metric(key, label, value, description) {
      if (!value) return
      const number = document.createElement('span')
      number.setAttribute('data-tv-' + key, '')
      number.dataset.label = label
      number.title = game.name + ' · ' + description
      number.setAttribute('aria-label', game.short + ' ' + description + ' ' + value)
      number.textContent = value
      group.append(number)
    }
    metric('gold', 'Gold', stats.gold, 'Gold trophies')
    metric('earnings', game.short + ' earnings', stats.earnings, 'Earnings')
    cell.append(group)
    inserted.set(group, { link, id, cell })
  }
  async function load(queue) {
    while (!signal.aborted && queue.length) {
      const list = queue.shift()
      const { link, id } = list[0]
      if (identify(link) !== id || location.pathname !== path) continue
      try {
        const response = await fetch(link.pathname, {
          credentials: 'omit',
          mode: 'same-origin',
          referrerPolicy: 'no-referrer',
          redirect: 'error',
          signal: AbortSignal.any([signal, AbortSignal.timeout(7500)]),
        })
        if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) continue
        const stats = tvPublicPlayerStats(await response.text(), id, game)
        for (const target of list) show(target, stats)
      } catch {
        /* A private, missing or slow profile must not block the roster. */
      }
    }
  }
  function start() {
    if (!desktop.matches || document.hidden || players.size || signal.aborted) return
    for (const row of root.querySelectorAll(
      'table[data-tv-arena=roster] tr:has([data-tv-arena=division])',
    )) {
      const link = row.querySelector('.skill-play-match-user a.skill-play-match-username[href]')
      const cell = row.querySelector('[data-tv-column=Gamertag i]')
      const id = identify(link)
      if (!cell || !id) continue
      if (!players.has(id)) players.set(id, [])
      players.get(id).push({ cell, link, id })
    }
    const queue = [...players.values()].slice(0, 8)
    // Limit requests to two at a time. Each profile is read once per roster.
    load(queue)
    load(queue)
  }
  // The site may recycle a roster row. Never leave an earlier player's
  // stats alongside a new link, even if the next profile is unavailable.
  const rosterChanges = new MutationObserver(() => {
    for (const [group, { link, id, cell }] of inserted) {
      if (identify(link) === id && cell.contains(group) && cell.closest('tr')?.contains(link))
        continue
      inserted.delete(group)
      group.remove()
    }
  })
  for (const table of root.querySelectorAll('table[data-tv-arena=roster]')) {
    rosterChanges.observe(table, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['href'],
    })
  }
  start()
  desktop.addEventListener('change', start, { signal })
  document.addEventListener('visibilitychange', start, { signal })
  return () => {
    controller.abort()
    rosterChanges.disconnect()
    for (const node of inserted.keys()) node.remove()
  }
}

// CMG computes the vote threshold, counts and remaining votes. Keep its Vue
// tooltip intact so late votes and changes of match state are reflected here.
function tvCancelVotes(root) {
  const panel = document.createElement('aside')
  panel.dataset.tvCancelVotes = ''
  panel.id = 'tv-cancel-votes'
  panel.popover = 'manual'
  panel.setAttribute('role', 'tooltip')
  let help,
    source,
    events,
    timer,
    previous = ''
  const saved = new Map()
  function render(message) {
    if (previous === message) return
    previous = message
    const flat = message.replace(/\s+/g, ' ')
    const votes =
      /^Your team: (\d+) votes? [—–-] (ready|\d+ more needed) Opponents: (\d+) votes? [—–-] (ready|\d+ more needed) (\d+) votes? from each team required\.?$/i.exec(
        flat,
      )
    panel.replaceChildren()
    function add(tag, text, parent = panel) {
      const el = document.createElement(tag)
      el.textContent = text
      parent.append(el)
      return el
    }
    add('strong', 'Votes to cancel')
    // Show the original instructions verbatim if CMG changes the wording.
    if (!votes || Number(votes[5]) < 1 || Number(votes[5]) > 12) {
      add('p', message)
      return
    }
    const threshold = Number(votes[5])
    add('p', threshold + (threshold === 1 ? ' vote' : ' votes') + ' required from each team')
    for (const [team, count, status] of [
      ['Your team', votes[1], votes[2]],
      ['Opponents', votes[3], votes[4]],
    ]) {
      const row = add('div', '')
      add('span', team, row)
      const bar = add('span', '', row)
      bar.setAttribute('aria-hidden', 'true')
      for (let i = 0; i < threshold; i++)
        add('i', '', bar).toggleAttribute('data-cast', i < Number(count))
      add('b', count + ' / ' + threshold, row)
      if (/^ready$/i.test(status)) row.dataset.ready = ''
      row.setAttribute('aria-label', team + ', ' + count + ' of ' + threshold + ', ' + status)
    }
  }
  function hide() {
    clearTimeout(timer)
    if (panel.matches(':popover-open')) panel.hidePopover()
  }
  function place() {
    if (!panel.matches(':popover-open')) return
    const anchor = help.getBoundingClientRect()
    const button = help.closest('button')?.getBoundingClientRect() || anchor
    const top = Math.max(
      12,
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tv-top')) || 0,
    )
    if (anchor.bottom < top || anchor.top > innerHeight || !anchor.width) return hide()
    const side = document.documentElement.clientWidth - panel.offsetWidth - 12
    const x = Math.max(12, Math.min(side, anchor.left + (anchor.width - panel.offsetWidth) / 2))
    const below = button.bottom + 8
    const above = button.top - 8 - panel.offsetHeight
    const y = below + panel.offsetHeight <= innerHeight - 12 || above < top ? below : above
    panel.style.left = Math.round(x) + 'px'
    panel.style.top =
      Math.round(Math.max(8, Math.min(y, innerHeight - panel.offsetHeight - 10))) + 'px'
  }
  function show() {
    clearTimeout(timer)
    // MDL can move the tooltip to the body or replace it just before hover.
    sync()
    if (!help?.isConnected || !previous) return
    if (!panel.matches(':popover-open')) panel.showPopover()
    place()
  }
  function leave() {
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (!help?.matches(':hover,:focus') && !panel.matches(':hover')) hide()
    }, 120)
  }
  function destroy() {
    events?.abort()
    hide()
    panel.remove()
    source?.removeAttribute('data-tv-vote-source')
    for (const [name, value] of saved) {
      if (value === null) help.removeAttribute(name)
      else help.setAttribute(name, value)
    }
    saved.clear()
    help = null
    source = null
    previous = ''
  }
  function attach(icon) {
    help = icon
    events = new AbortController()
    const options = { signal: events.signal }
    const capture = { ...options, capture: true }
    for (const [name, value] of [
      ['tabindex', '0'],
      ['aria-label', 'Cancellation votes'],
      ['aria-describedby', panel.id],
    ]) {
      saved.set(name, help.getAttribute(name))
      help.setAttribute(name, value)
    }
    root.append(panel)
    help.addEventListener('mouseenter', show, options)
    help.addEventListener('mouseleave', leave, options)
    help.addEventListener('focus', show, options)
    help.addEventListener('blur', leave, options)
    panel.addEventListener('mouseenter', () => clearTimeout(timer), options)
    panel.addEventListener('mouseleave', leave, options)
    // The information glyph is inside the real Request Cancel button.
    // Opening its explanation must never bubble a vote to that button.
    const explain = e => {
      e.preventDefault()
      e.stopImmediatePropagation()
      show()
    }
    help.addEventListener('click', explain, capture)
    help.addEventListener('mousedown', explain, capture)
    help.addEventListener(
      'keydown',
      e => {
        if (e.key === 'Enter' || e.key === ' ') explain(e)
      },
      capture,
    )
    document.addEventListener(
      'keydown',
      e => {
        if (e.key === 'Escape' && panel.matches(':popover-open')) {
          e.stopPropagation()
          hide()
        }
      },
      capture,
    )
    document.addEventListener(
      'pointerdown',
      e => {
        if (!help.contains(e.target) && !panel.contains(e.target)) hide()
      },
      capture,
    )
    window.addEventListener('scroll', place, capture)
    window.addEventListener('resize', place, options)
  }
  function voteTooltip(icon) {
    const group = icon.closest('.skill-play-cancel-vote')
    // MDL accepts both "for" and "data-mdl-for". The anchor can be the
    // icon, its button or the wrapper. Report Score has its own tooltip.
    for (const anchor of [icon, icon.closest('button'), group]) {
      if (!anchor) continue
      if (anchor.id) {
        const id = CSS.escape(anchor.id)
        const keyed = document.querySelector(
          '.mdl-tooltip:is([for="' + id + '"],[data-mdl-for="' + id + '"])',
        )
        if (keyed) return keyed
      }
      const ids =
        anchor === help ? saved.get('aria-describedby') : anchor.getAttribute('aria-describedby')
      for (const id of ids?.split(/\s+/) || []) {
        const node = document.getElementById(id)
        if (node?.matches('.mdl-tooltip,[role=tooltip]') && node !== panel) return node
      }
    }
    return group?.querySelector('.mdl-tooltip') || null
  }
  function sync() {
    const icon = root.querySelector('.skill-play-match-actions .skill-play-cancel-vote-help')
    if (!icon) {
      if (help) destroy()
      return
    }
    const tooltip = voteTooltip(icon)
    if (tooltip?.querySelector('a,button,input,select,textarea')) {
      if (help) destroy()
      return
    }
    // CMG can mount the help icon before it attaches its tooltip. Keep the
    // icon independent of the voting action throughout that interval.
    const message =
      (tooltip &&
        [...tooltip.childNodes]
          .map(node => (node.nodeName === 'BR' ? '\n' : node.textContent))
          .join('')
          .trim()) ||
      'Vote counts are currently unavailable.'
    if (icon !== help) {
      destroy()
      attach(icon)
    }
    if (tooltip !== source) {
      source?.removeAttribute('data-tv-vote-source')
      source = tooltip
      if (source) source.dataset.tvVoteSource = ''
    }
    render(message)
    place()
  }
  return { sync, destroy }
}

// CMG mounts a live MapVetoStrip and, for eligible players, a MapVetoDialog.
// Keep the Vue dialog and its buttons in their original document. Only the
// read-only map history uses a separate dialog. Its content is plain text.
function tvRoomVeto(root) {
  const initialPath = location.pathname
  const review = document.createElement('dialog')
  review.className = 'tv-veto-history'
  review.setAttribute('aria-label', 'Map vetoes')
  review.innerHTML = `<header><h2>Map vetoes</h2><span role="timer"></span>
    <button type="button" aria-label="Close map vetoes"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 5l14 14M19 5 5 19"/></svg></button></header><ol></ol>`
  review.querySelector('button').onclick = () => review.close()
  const mapTitle = `<span class="tv-map-label"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16"/></svg><small></small></span><strong></strong>`
  const single = document.createElement('div')
  single.className = 'tv-room-map'
  single.innerHTML = mapTitle
  const summary = document.createElement('button')
  summary.type = 'button'
  summary.className = 'tv-veto-summary'
  summary.setAttribute('aria-haspopup', 'dialog')
  summary.innerHTML =
    mapTitle +
    `<span class="tv-map-review">View vetoes <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M5 19 19 5M6 5h13v13"/></svg></span>`
  const clock = document.createElement('span')
  clock.className = 'tv-veto-time'
  clock.setAttribute('role', 'timer')
  let shown = false,
    signature = '',
    source,
    staticSource
  // Mirror only CMG's own countdown while the player is away, for example
  // checking lobby rules. Never run a second clock or overwrite a new title.
  let originalTitle, vetoTitle
  function restoreTitle() {
    if (vetoTitle && document.title === vetoTitle) document.title = originalTitle
    vetoTitle = null
  }
  function updateTitle(time) {
    const left = /^(?:Auto veto in\s+)?(\d{1,2}:[0-5]\d)$/i.exec(time)?.[1]
    if (!left || /^0+:00$/.test(left)) return restoreTitle()
    const current = document.title
    if (current !== vetoTitle) originalTitle = current
    vetoTitle = 'Veto ' + left + ' · ' + originalTitle
    if (current !== vetoTitle) document.title = vetoTitle
  }
  function vetoButton(dialog) {
    const button = dialog?.parentElement.querySelector(
      ':scope > button.mdl-button[type=button]:enabled:not([aria-disabled=true])',
    )
    if (
      button?.querySelector('[mi-name=block]') &&
      button.getClientRects().length &&
      getComputedStyle(button).visibility === 'visible'
    )
      return button
  }
  const controls = 'button,input,select,textarea,a,[tabindex],[role=button]'
  function mapName(name) {
    const mode = root.querySelector('.skill-play-match-title')?.textContent.trim()
    return mode && name?.startsWith(mode + ': ') ? name.slice(mode.length + 2) : name
  }
  function artwork(node, item) {
    // Use the full map scene only for the matching game. Unknown maps
    // retain CMG's own image and always keep their original name.
    const scene =
      item && tvRoomGame(root)?.short === 'MW4'
        ? 'mw4-' + item.name.toLowerCase().replace(/ +/g, '-')
        : ''
    if (node.dataset.tvScene !== scene) node.dataset.tvScene = scene
    const image = item?.art || 'none'
    if (node.style.getPropertyValue('--tv-map') !== image) node.style.setProperty('--tv-map', image)
  }
  function staticMap(overview, card) {
    const label = card?.querySelector(':scope > span')?.textContent.trim()
    const name = mapName(card?.querySelector(':scope > strong')?.textContent.trim())
    if (!overview || !label || !name || card.querySelector(controls) || card.children.length !== 2)
      card = null
    if (staticSource !== card) {
      staticSource?.removeAttribute('data-tv-static-map')
      staticSource = card
    }
    if (!card) return single.remove()
    set(single.querySelector('small'), label)
    set(single.querySelector('strong'), name)
    artwork(single, { name, art: card.style.backgroundImage })
    if (single.parentElement !== overview) overview.append(single)
    if (!card.hasAttribute('data-tv-static-map')) card.dataset.tvStaticMap = ''
  }
  function set(node, value) {
    if (node.textContent !== value) node.textContent = value
  }
  function clearStrip() {
    if (review.open) review.close()
    review.remove()
    summary.remove()
    source?.removeAttribute('data-tv-map-list')
    source = null
    signature = ''
  }
  summary.onclick = () => {
    if (!source?.isConnected || document.querySelector('dialog:modal')) return
    if (!review.isConnected) document.body.append(review)
    review.showModal()
  }
  function updateList(list, overview) {
    const items = [...list.querySelectorAll(':scope > .map-item')].map(card => {
      const removed = card.classList.contains('vetoed')
      const name = (removed ? card.title : card.querySelector(':scope > span')?.textContent)?.trim()
      const label = mapName(name)
      const detail = card.querySelector(removed ? '.veto-team' : '.map-count')?.textContent.trim()
      return { name: label, removed, detail, art: card.style.backgroundImage }
    })
    if (
      !items.some(item => item.removed) &&
      !list.closest('.map-veto-strip')?.querySelector('.map-veto-counter')
    )
      return clearStrip()
    if (!items.length || items.some(item => !item.name)) return clearStrip()
    const remaining = items.filter(item => !item.removed)
    const selected = remaining.length === 1 ? remaining[0] : null
    const section = list.closest('.skill-play-map-veto-section')
    const inHeader = !!(
      selected &&
      overview &&
      !section.querySelector('.map-veto-counter') &&
      [...section.querySelectorAll(controls)].every(el => el === summary)
    )
    const next = JSON.stringify([items, tvRoomGame(root)?.short, inHeader])
    const placed = inHeader
      ? summary.parentElement === overview
      : list.nextElementSibling === summary
    if (signature === next && placed && source === list) return
    if (source !== list) clearStrip()
    signature = next
    source = list
    summary.classList.toggle('tv-room-map', inHeader)
    set(summary.querySelector('small'), selected ? selected.detail || 'Match map' : 'Map veto')
    set(
      summary.querySelector('strong'),
      selected ? selected.name : remaining.length + ' of ' + items.length + ' maps remaining',
    )
    artwork(summary, selected)
    const rows = items.map(item => {
      const row = document.createElement('li')
      row.classList.toggle('tv-vetoed', item.removed)
      artwork(row, item)
      const name = document.createElement('strong'),
        detail = document.createElement('span')
      name.textContent = item.name
      detail.textContent = [item.removed ? 'Vetoed' : '', item.detail].filter(Boolean).join(' · ')
      row.append(name, detail)
      return row
    })
    review.querySelector('ol').replaceChildren(...rows)
    if (!placed) {
      if (inHeader) overview.append(summary)
      else list.after(summary)
    }
    list.dataset.tvMapList = inHeader ? 'header' : 'inline'
  }
  const votes = tvCancelVotes(root)
  const actions = new Map()
  function sync() {
    if (!root.isConnected || location.pathname !== initialPath) return restoreTitle()
    votes.sync()
    // CMG wraps disabled reporting in a tooltip. Annotate the visible
    // control and its direct wrapper without touching dialog actions.
    for (const group of root.querySelectorAll('.skill-play-match-actions > *')) {
      if (group.matches('dialog,.map-veto-button-container')) continue
      const button = group.matches('button,a') ? group : group.querySelector(':scope > button')
      if (!button) continue
      const label = button.textContent.trim()
      const kind = group.matches('.skill-play-cancel-vote')
        ? /(?:request|remove|withdraw) cancel/i.test(label)
          ? 'cancel'
          : null
        : button.matches('.report-score-button') || /report score/i.test(label)
          ? 'score'
          : button.matches('.skill-play-match-copy')
            ? 'copy'
            : /open chat/i.test(label)
              ? 'chat'
              : null
      for (const el of new Set([group, button])) {
        if (kind) {
          if (el.dataset.tvRoomAction !== kind) el.dataset.tvRoomAction = kind
          actions.set(el, kind)
        } else if (actions.delete(el)) delete el.dataset.tvRoomAction
      }
    }
    const strip = root.querySelector('.skill-play-map-veto-section .map-veto-strip')
    const list = strip?.querySelector('.maps-info-container')
    const overview = root.querySelector(
      '.skill-play-match-content > .skill-play-match-overview:has(.skill-play-match-info > .skill-play-match-links)',
    )
    const cards = root.querySelectorAll('.skill-play-match-content > .skill-play-match-map')
    staticMap(overview, !strip && cards.length === 1 ? cards[0] : null)
    // Never hide an unfamiliar map layout that has its own controls.
    if (list && !list.querySelector(controls)) updateList(list, overview)
    else if (source) clearStrip()
    const timer = strip?.querySelector('.map-veto-counter[role=timer]')
    const time = timer?.textContent.trim() || ''
    set(review.querySelector('[role=timer]'), time)
    const dialog = root.querySelector('.map-veto-button-container > dialog.map-veto-dialog')
    const status = dialog?.querySelector('.map-veto-status')
    if (status && time) {
      set(clock, time)
      if (clock.parentElement !== status) status.append(clock)
    } else clock.remove()
    if (dialog?.open) shown = true
    if (document.hidden) return updateTitle(time && vetoButton(dialog) ? time : '')
    if (vetoTitle) restoreTitle()
    // CMG's openDialog resets the selection. Offer it once, only with an
    // active timer and the dedicated, enabled opener. Never choose or confirm.
    if (
      shown ||
      !time ||
      !dialog ||
      !document.documentElement.hasAttribute('data-tv-navigation') ||
      review.open ||
      document.querySelector('dialog[open]:not([data-tv-mast]),[data-tv-expanded],[data-tv-panel]')
    )
      return
    const button = vetoButton(dialog)
    if (!button) return
    shown = true
    button.click()
  }
  // A manual open before the next Vue refresh is also the one presentation.
  const onClick = event => {
    if (event.target.closest('.map-veto-button-container > button.mdl-button')) shown = true
  }
  root.addEventListener('click', onClick, true)
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('pagehide', restoreTitle)
  return {
    sync,
    destroy() {
      window.removeEventListener('pagehide', restoreTitle)
      restoreTitle()
      votes.destroy()
      for (const el of actions.keys()) delete el.dataset.tvRoomAction
      root.removeEventListener('click', onClick, true)
      document.removeEventListener('visibilitychange', sync)
      clearStrip()
      staticMap(null, null)
      clock.remove()
    },
  }
}

// CMG keeps the score, loss and cancellation handlers in Vue. Add visual
// annotations only while its own dialog is open, including body-level modals.
function tvMatchDialogs(root) {
  const tags = new Map()
  const emblems = new Map()
  function mark(el, key, value) {
    if (el.dataset[key] !== value) el.dataset[key] = value
    if (!tags.has(el)) tags.set(el, new Set())
    tags.get(el).add(key)
  }
  function destroy() {
    for (const [el, keys] of tags) for (const key of keys) delete el.dataset[key]
    tags.clear()
    for (const svg of emblems.values()) svg.remove()
    emblems.clear()
  }
  const text = el => el?.textContent.trim().replace(/\s+/g, ' ') || ''
  // The badge on a choice represents the winning roster. Neither host
  // status nor column order tells us which side the viewer plays for.
  function markWinners(won, lost) {
    const sides = [...root.querySelectorAll('.skill-play-match-content > .skill-play-match-team')]
    if (sides.length !== 2 || !sides.every(side => side.querySelector('.tv-side > .tv-side-mark')))
      return
    const names = sides.map(side => text(side.querySelector(':scope > h2[data-tv-arena]')))
    const own = names.findIndex(name => /^your team\b/i.test(name))
    if (own < 0 || !/^enemy team\b/i.test(names[1 - own])) return
    for (const [index, side] of sides.entries()) {
      const button = index === own ? won : lost
      const key = index ? 'right' : 'left'
      const badge = emblems.get(button)
      if (badge?.parentElement !== button || button.dataset.tvWinner !== key) {
        badge?.remove()
        const svg = side.querySelector('.tv-side > .tv-side-mark').cloneNode(true)
        svg.setAttribute('class', 'tv-report-mark')
        button.prepend(svg)
        emblems.set(button, svg)
      }
      mark(button, 'tvWinner', key)
    }
  }
  function sync() {
    if (!tags.size && !document.querySelector('dialog[open]:not([data-tv-mast])')) return
    const previous = new Map(tags)
    tags.clear()
    for (const dialog of document.querySelectorAll(
      'dialog[open]:not([data-tv-mast],.map-veto-dialog,.tv-veto-history)',
    )) {
      if (dialog.closest('#chat-component,[data-tv-panel]')) continue
      const title = dialog.querySelector('.dialog-title,h1,h2,h3,h4,h5,[role=heading]')
      if (!title) continue
      const buttons = [...dialog.querySelectorAll('button,[role=button],a.mdl-button')]
      const won = buttons.find(
        el => el.matches('.button-won') || /^(?:my |our )?team won$|^(?:we )?won$/i.test(text(el)),
      )
      const lost = buttons.find(
        el =>
          el.matches('.button-lost') || /^(?:my |our )?team lost$|^(?:we )?lost$/i.test(text(el)),
      )
      const heading = text(title)
      const type =
        (won && lost) ||
        /who won (?:your|the|this) match|^report (?:score|match result)/i.test(heading)
          ? 'report'
          : /(?:accept|confirm|report).*(?:loss|defeat)|(?:lost|forfeit).*(?:game|match)|^confirm loss/i.test(
                heading,
              )
            ? 'loss'
            : /cancel(?:lation)?.*(?:match|request|vote)|(?:vote|request|remove|withdraw).*cancel/i.test(
                  heading,
                )
              ? 'cancel'
              : dialog.closest('.report-score-container,.skill-play-match-actions') &&
                  dialog.matches('.standard-dialog')
                ? 'action'
                : ''
      if (!type) continue
      mark(dialog, 'tvMatchDialog', type)
      mark(title, 'tvMatchTitle', '')
      const map = root.querySelector('.skill-play-match-overview > .tv-room-map')
      const mode = text(root.querySelector('.skill-play-match-title'))
      const mapName = text(map?.querySelector('strong'))
      if (mode && mapName) {
        mark(title, 'tvMapContext', mode + ' · ' + mapName)
        if (map.dataset.tvScene) mark(title, 'tvScene', map.dataset.tvScene)
      }
      if (type === 'loss' || type === 'cancel') {
        for (const btn of buttons) {
          if (
            /^(?:yes|confirm|accept loss|report loss|request cancel|remove vote|remove cancel request)$/i.test(
              text(btn),
            )
          )
            mark(btn, 'tvMatchConfirm', type)
        }
      }
      if (!won || !lost || won === lost) continue
      mark(won, 'tvOutcome', 'win')
      mark(lost, 'tvOutcome', 'loss')
      // showModal focuses the first action by default. Avoid highlighting
      // or submitting a result on Enter before the player has chosen one.
      if (
        !previous.has(dialog) &&
        dialog.matches(':modal') &&
        !dialog.querySelector('[autofocus]') &&
        (document.activeElement === won || document.activeElement === lost)
      )
        dialog.focus({ preventScroll: true })
      markWinners(won, lost)
      const cancel = buttons.find(b => /^cancel$/i.test(text(b)))
      if (
        cancel &&
        cancel.matches('.dialog-actions > button:only-child') &&
        ![...cancel.parentElement.childNodes].some(n => n.nodeType === 3 && text(n))
      )
        mark(cancel, 'tvReportCancel', '')
      for (const note of dialog.querySelectorAll(
        '.dialog-content :is(p,.dialog-paragraph,.text-center,div)',
      )) {
        if (
          /^your opponent (?:has )?reported that you (?:won|lost)[.!]?$/i.test(text(note)) &&
          !note.querySelector('button,input,a,[role=button],[role=alert]')
        ) {
          mark(note, 'tvOpponentReport', '')
          break
        }
      }
      // Only arrange a dedicated two-choice row. Leave notices, validation
      // messages, and any other controls in the order supplied by CMG.
      let group = won.parentElement
      while (group !== dialog && !group.contains(lost)) group = group.parentElement
      if (
        group !== dialog &&
        group.children.length === 2 &&
        ![...group.childNodes].some(n => n.nodeType === 3 && text(n))
      )
        mark(group, 'tvChoices', '')
    }
    for (const [el, keys] of previous) {
      for (const key of keys) if (!tags.get(el)?.has(key)) delete el.dataset[key]
    }
    for (const [btn, svg] of emblems)
      if (!tags.get(btn)?.has('tvWinner')) {
        svg.remove()
        emblems.delete(btn)
      }
  }
  return { sync, destroy }
}
