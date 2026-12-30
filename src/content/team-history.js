// Team profiles publish completed matches separately from My Matches.
// Keep this data in the current page only, scoped to CMG's mounted member.
function tvTeamHistory(root, update) {
  const panel = document.createElement('section')
  panel.className = 'tv-team-history'
  panel.innerHTML = `<header><div class="tv-history-heading"><h2>Team matches</h2><a hidden></a></div>
    <div class="tv-match-filters"><select aria-label="Filter team matches by game"></select>
    <select aria-label="Filter match history by team"></select></div>
    <select class="tv-outcome-filter" aria-label="Filter team matches by result">
      <option value="">All results</option><option value="W">Wins</option><option value="L">Losses</option>
      <option value="pending">Upcoming</option>
    </select></header>
    <div class="tv-team-list"></div>
    <div class="tv-team-history-footer"><span role="status"></span>
      <button type="button" data-retry>Try again</button>
      <button type="button" data-more>Show more</button></div>`
  const [games, picker, outcomes] = panel.querySelectorAll('select')
  const heading = panel.querySelector('.tv-history-heading'),
    teamLink = heading.querySelector('a')
  const list = panel.querySelector('.tv-team-list')
  const message = panel.querySelector('[role=status]'),
    more = panel.querySelector('[data-more]'),
    retry = panel.querySelector('[data-retry]')
  const clean = value =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 160) : ''
  const shortGame = value => clean(value).replace(/^Call of Duty:?\s+/i, '')
  const gameKey = value =>
    clean(value)
      .toLowerCase()
      .replace(/^call of duty:?\s+/, '')
      .replace(/[^a-z0-9]+/g, '')
      .replace(/^modernwarfareiii$/, 'modernwarfare3')
  const safeId = id => /^[1-9]\d{0,15}$/.test(String(id))
  const array = items => (Array.isArray(items) ? items : [])
  const batch = 12
  let session,
    scope = '',
    choice = '',
    gameChoice = '',
    gameOptions = '',
    cap = batch,
    teamLimit = batch,
    display = '',
    options = '',
    next = []
  function stop() {
    for (const request of session?.pending || []) request.abort()
    session = null
    panel.remove()
    scope = choice = display = options = gameChoice = gameOptions = ''
    next = []
    list.replaceChildren()
    picker.replaceChildren()
    games.replaceChildren()
  }
  async function get(state, path) {
    const request = new AbortController()
    state.pending.add(request)
    const timer = setTimeout(() => request.abort(), 10000)
    try {
      const response = await fetch(path, {
        mode: 'same-origin',
        redirect: 'error',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        signal: request.signal,
      })
      if (!response.ok) throw new Error('Team data unavailable')
      return await response.json()
    } finally {
      clearTimeout(timer)
      state.pending.delete(request)
    }
  }
  function readTeam(t) {
    if (!safeId(t?.id) || !clean(t.name)) return null
    const id = String(t.id)
    const raw = clean(t.teamDetailsPath)
    if (!raw || !URL.canParse(raw, location.origin)) return null
    const target = new URL(raw, location.origin)
    const path = target.pathname
    if (
      target.origin !== location.origin ||
      /^\/team\/(\d+)(?:\/[^/]+)?\/?$/.exec(path)?.[1] !== id
    )
      return null
    const icon = clean(t.getDefaultTeamTypeLogoPublicUrl).split('?')[0].split('/').pop()
    const kind =
      t.isTournament === true || icon === 'profile-tournament.png'
        ? 'tournaments'
        : icon === 'profile-wager.png'
          ? 'wagers'
          : icon === 'profile-ladder.png'
            ? 'ladders'
            : 'unknown'
    const record = [t.records?.wins, t.records?.losses].every(n => /^\d+$/.test(String(n)))
      ? t.records.wins + 'W · ' + t.records.losses + 'L'
      : ''
    return {
      id,
      path,
      kind,
      name: clean(t.name),
      record,
      game: clean(t.group?.name),
      rows: new Map(),
      state: 'idle',
      cursor: '',
      offset: 0,
      more: false,
    }
  }
  async function directory(state) {
    state.status = 'loading'
    try {
      const data = await get(state, '/api/core/teamsForMember/' + state.id + '/null/null/null')
      if (!Array.isArray(data?.teams)) throw new Error('No team directory')
      for (const item of data.teams) {
        const team = readTeam(item)
        if (team) state.teams.set(team.id, team)
      }
      state.status = state.teams.size || !data.teams.length ? 'ready' : 'error'
    } catch {
      state.status = 'error'
    }
    if (session === state) update()
  }
  function match(team, item, name, scheduled, kind) {
    if (!safeId(item?.id)) return
    const url = clean(item.match_url)
    let path = ''
    if (url && URL.canParse(url, location.origin)) {
      const target = new URL(url, location.origin)
      if (
        target.origin === location.origin &&
        /^\/(?:matches-(?:ladder|tournament)-\d+-match-view-\d+|matches?\/\d+)\/?$/.test(
          target.pathname,
        )
      )
        path = target.pathname.replace(/\/$/, '')
    }
    const status = clean(item.match_status)
    const result = item.is_disputed
      ? 'Disputed'
      : scheduled || item.is_finalized === false
        ? status || 'Scheduled'
        : /^(?:w|won|win)$/i.test(status)
          ? 'W'
          : /^(?:l|lost|loss)$/i.test(status)
            ? 'L'
            : status || 'Completed'
    const xp = String(item.net_xp ?? '')
    const key = path || kind + ':' + item.id
    team.rows.set(key, {
      id: Number(item.id),
      path,
      kind,
      name,
      team,
      scheduled,
      result,
      opponent: clean(item.opponent_team_name),
      date: clean(item.match_date),
      xp: /^[+-]?\d+$/.test(xp) ? (Number(xp) > 0 ? '+' : '') + Number(xp) : '',
    })
  }
  function collect(team, data) {
    // CMG returns null for a team without matches, including a 0-0 ladder team.
    const empty =
      data?.has_reached_limit === true && (data.ladders === null || data.tournaments === null)
    if (
      !empty &&
      !Array.isArray(data?.ladders) &&
      !Array.isArray(data?.tournaments?.enrolled) &&
      !Array.isArray(data?.tournaments?.current)
    )
      throw new Error('Unknown team results')
    const before = team.rows.size
    for (const ladder of array(data.ladders)) {
      const label = clean(ladder.ladder_name)
      // Both Cash and XP matches can award XP. Use CMG's team type.
      const kind =
        team.kind !== 'unknown'
          ? team.kind
          : /\bcash\b/i.test(label)
            ? 'wagers'
            : /\bxp\b/i.test(label)
              ? 'ladders'
              : 'unknown'
      for (const item of array(ladder.matches?.scheduled)) match(team, item, label, true, kind)
      for (const item of array(ladder.matches?.completed)) match(team, item, label, false, kind)
    }
    for (const event of [
      ...array(data.tournaments?.enrolled),
      ...array(data.tournaments?.current),
    ]) {
      for (const item of array(event.matches))
        match(team, item, clean(event.tournament_name), item.is_finalized !== true, 'tournaments')
    }
    const cursor = safeId(data.last_completed_match_id) ? String(data.last_completed_match_id) : ''
    team.more =
      data.has_reached_limit === false &&
      team.rows.size > before &&
      (team.kind === 'tournaments' || (!!cursor && team.cursor !== cursor))
    if (team.kind === 'tournaments') team.offset += 10
    else team.cursor = cursor
  }
  async function loadTeam(state, team) {
    team.state = 'loading'
    try {
      const path =
        '/api/core/team/' +
        team.id +
        '/match-list?team_id=' +
        team.id +
        '&offset=' +
        team.offset +
        '&limit=10' +
        (team.cursor ? '&last_match_id=' + team.cursor : '')
      const data = await get(state, path)
      if (!data?.success) throw new Error('Could not load matches')
      collect(team, data.data)
      team.state = 'ready'
    } catch {
      team.state = 'error'
    }
    if (session === state) update()
  }
  const field = (tag, value, css) => {
    const el = document.createElement(tag)
    el.className = css
    el.textContent = value
    return el
  }
  function row(item) {
    const link = document.createElement('a')
    link.className = 'tv-team-match'
    link.href = item.path || item.team.path
    const cover = field('span', '', 'tv-match-cover')
    const outcome = field('span', '', 'tv-match-outcome')
    if (item.result === 'W' || item.result === 'L') {
      outcome.textContent = item.result
      link.dataset.outcome = item.result
    }
    if (!outcome.textContent) {
      outcome.innerHTML =
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>'
    }
    // A team record supplies a net XP change, never a map or series score.
    const main = field('div', '', 'tv-team-description')
    const game = shortGame(item.team.game)
    cover.dataset.game = gameKey(game)
    const opponent = /^disbanded team$/i.test(item.opponent) ? 'Disbanded team' : item.opponent
    const competition =
      { wagers: 'Cash', ladders: 'XP', tournaments: 'Tournament' }[item.kind] || ''
    const parts = /^(.+?)(?:\s+(Cash|XP))?\s+(Solos|Duos|Trios|Squads)$/i.exec(item.name)
    let format = item.name
    if (
      parts &&
      gameKey(parts[1]) === gameKey(game) &&
      (!parts[2] || parts[2].toLowerCase() === competition.toLowerCase())
    ) {
      format = [competition, parts[3][0].toUpperCase() + parts[3].slice(1).toLowerCase()]
        .filter(Boolean)
        .join(' · ')
    } else if (!format || gameKey(format) === gameKey(game)) format = competition
    else if (competition && !format.toLowerCase().includes(competition.toLowerCase()))
      format = competition + ' · ' + format
    main.append(field('strong', game || item.name || item.team.name, 'tv-match-game'))
    if (game && format) main.append(field('span', format, 'tv-match-competition'))
    const details = field('div', '', 'tv-match-pairing')
    const teams = field('div', '', 'tv-match-teams')
    teams.append(
      field('span', item.team.name, 'tv-team-name'),
      field('span', 'vs', 'tv-match-vs'),
      field('span', opponent || 'Opponent pending', 'tv-opponent'),
    )
    details.append(teams)
    if (item.date) details.append(field('span', item.date, 'tv-match-time'))
    const result = field('span', '', 'tv-team-result')
    if (item.xp) result.append(field('strong', item.xp + ' XP', 'tv-match-xp'))
    result.append(
      field(
        'span',
        item.result === 'W' ? 'Won' : item.result === 'L' ? 'Lost' : item.result,
        'tv-match-state',
      ),
    )
    const arrow = field('span', '→', 'tv-result-arrow')
    arrow.setAttribute('aria-hidden', 'true')
    cover.setAttribute('aria-hidden', 'true')
    cover.append(outcome)
    link.append(cover, main, details, result, arrow)
    link.title = item.path ? 'View match' : 'View ' + item.team.name
    return link
  }
  outcomes.onchange = () => {
    cap = batch
    update()
  }
  games.onchange = () => {
    gameChoice = games.value
    choice = ''
    cap = teamLimit = batch
    update()
  }
  picker.onchange = () => {
    choice = picker.value
    cap = batch
    update()
  }
  retry.onclick = () => {
    if (!session) return
    if (session.status === 'error') directory(session)
    else for (const team of session.teams.values()) if (team.state === 'error') team.state = 'idle'
    update()
  }
  more.onclick = () => {
    cap += batch
    teamLimit += batch
    for (const team of next) team.state = 'idle'
    next = []
    update()
  }
  function sync(mode, game) {
    const id = root.dataset.memberUuid || ''
    if (session && id !== session.id) stop()
    if (
      !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id) ||
      !['all', 'wagers', 'ladders', 'tournaments'].includes(mode)
    ) {
      panel.remove()
      scope = ''
      return false
    }
    if (!session) {
      session = { id, pending: new Set(), teams: new Map() }
      directory(session)
    }
    const state = session
    const key = mode + '|' + gameKey(game)
    if (scope !== key) {
      scope = key
      choice = gameChoice = outcomes.value = ''
      display = null
      cap = teamLimit = batch
    }
    const candidates = [...state.teams.values()].filter(
      team => mode === 'all' || team.kind === mode || team.kind === 'unknown',
    )
    const groupNames = new Map(
      candidates.filter(t => t.game).map(t => [gameKey(t.game), shortGame(t.game)]),
    )
    const groupSignature = JSON.stringify([...groupNames])
    if (groupSignature !== gameOptions) {
      gameOptions = groupSignature
      games.replaceChildren(
        new Option('All games', ''),
        ...[...groupNames].map(([id, name]) => new Option(name, id)),
      )
    }
    games.hidden = !!game || groupNames.size < 2
    games.value = gameChoice
    const filter = gameKey(game) || gameChoice
    const teams = candidates.filter(team => !filter || gameKey(team.game) === filter)
    const menu = teams.map(team => team.id).join(',')
    if (menu !== options) {
      options = menu
      picker.replaceChildren(
        new Option('All teams', ''),
        ...teams.map(team => new Option(team.name, team.id)),
      )
    }
    picker.value = choice
    picker.hidden = teams.length < 2 && !choice
    const pool = choice ? teams.filter(team => team.id === choice) : teams
    const active = pool.slice(0, teamLimit)
    const selected = active.length === 1 ? active[0] : null
    teamLink.hidden = !selected
    if (selected && teamLink.pathname !== selected.path) {
      teamLink.href = selected.path
      teamLink.textContent =
        selected.name + (selected.record ? '\u00a0· ' + selected.record : '') + '\u00a0→'
    }
    // Bound concurrent reads. A tab change stops dispatching the previous tab's queue.
    for (const team of active) {
      if (state.pending.size >= 3) break
      if (team.state === 'idle') loadTeam(state, team)
    }
    const pending =
      state.status === 'loading' ||
      active.some(team => team.state === 'idle' || team.state === 'loading')
    const failed = state.status === 'error' || active.some(team => team.state === 'error')
    const existing = new Set(
      [
        ...root.querySelectorAll('.match-block a[href],.view-match[href]'),
        ...document.querySelectorAll('.tv-schedule a[href]'),
      ]
        .filter(a => a.checkVisibility())
        .map(a => a.pathname.replace(/\/$/, '')),
    )
    const unique = new Map()
    for (const team of active)
      for (const [key, item] of team.rows) {
        if ((mode === 'all' || item.kind === mode) && !existing.has(item.path))
          unique.set(key, item)
      }
    // Dates omit years. Use CMG match IDs for a stable order and display the original dates.
    const result = outcomes.value
    outcomes.hidden = !result && unique.size < 2
    const rows = [...unique.values()]
      .filter(
        item =>
          !result ||
          (result === 'pending'
            ? item.scheduled && item.result !== 'Disputed'
            : item.result === result),
      )
      .sort((a, b) => Number(b.scheduled) - Number(a.scheduled) || b.id - a.id)
    const shown = rows.slice(0, cap)
    const signature = choice + '|' + shown.map(item => item.team.id + ':' + item.id).join('|')
    if (signature !== display) {
      display = signature
      list.replaceChildren(...shown.map(row))
    }
    next =
      rows.length > cap
        ? []
        : active.filter(team => team.more && team.state === 'ready').slice(0, 3)
    retry.hidden = !failed || pending
    more.hidden = pending || !(rows.length > cap || pool.length > active.length || next.length)
    const label = pending
      ? 'Loading team matches…'
      : failed
        ? 'Some team results couldn’t be loaded.'
        : !rows.length && !more.hidden
          ? 'No matches in the results loaded so far.'
          : !rows.length && (choice || gameChoice || result)
            ? 'No results for this selection.'
            : ''
    if (message.textContent !== label) message.textContent = label
    if (!rows.length && !label && more.hidden) {
      panel.remove()
      return false
    }
    if (!panel.isConnected) {
      const anchor = root.parentElement.querySelector('.tv-schedule,.tv-match-notice') || root
      anchor.after(panel)
    }
    return true
  }
  return { sync, destroy: stop }
}
