// Runs in the extension's isolated world. Only the status goes back to the worker.
function toggleArena(url, kind) {
  if (location.href !== url) return 'NAV'
  if (globalThis.teamViewCleanup) {
    globalThis.teamViewCleanup()
    return ''
  }
  const clean = node =>
    node.textContent
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/\u2212/g, '-')
  const markers = new Map()
  const watched = []
  const additions = []
  const sizes = new Map()
  function add(parent, tag, role, text, position = 'append') {
    const node = document.createElement(tag)
    node.dataset.tvStat = role
    node.textContent = text
    additions.push(() => parent[position](node))
    inserted.push(node)
    return node
  }
  const inserted = []
  if (kind === 'lobby') {
    // Match the captured English idle lobby without reading account or invite fields.
    const unique = nodes => (nodes.length === 1 ? nodes[0] : null)
    const titles = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
    const title = label => unique(titles.filter(h => clean(h).toLowerCase() === label))
    const ready = title('ready to find a match')
    const own = title('your team')
    const enemy = title('enemy team')
    const selects = [...document.querySelectorAll('select')]
    const select = labels =>
      unique(selects.filter(s => [...s.options].map(clean).join('|').toLowerCase() === labels))
    const platform = select('choose platform|pc allowed|console only')
    const region = select('choose region|north america|europe')
    const join = unique(
      [...document.querySelectorAll('button[type="button"]')].filter(
        b => clean(b).toLowerCase() === 'join queue',
      ),
    )
    if (!ready || !own || !enemy || !platform || !region || !join) return 'L1'
    for (const node of [platform, region, join]) {
      if (!(ready.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)) return 'L2'
    }
    markers.set(ready, 'ready')
    markers.set(own, 'own')
    markers.set(enemy, 'enemy')
    markers.set(platform, 'choice')
    markers.set(region, 'choice')
    markers.set(join, 'join')
    for (const label of ['how it works', 'playlist', 'your stats', 'your strikes']) {
      const node = title(label)
      if (node) markers.set(node, 'section')
    }
    watched.push(ready, own, enemy, join, platform, region)
  } else {
    const room =
      document.querySelector('#skill-play-match-vue .skill-play-match-content') || document
    // Participants see relative team names. Public match links use numbers.
    // Only pair names from the same convention and preserve CMG's order.
    const headings = [...room.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(h =>
      /^(?:Team [12]|(?:Your|Enemy) Team)\b/i.test(clean(h)),
    )
    const results = headings.map(h =>
      /^(Team [12]|(?:Your|Enemy) Team)(?:\s*\(HOST\))?(?:\s*\(([WL])\))?$/i.exec(clean(h)),
    )
    if (results.length !== 2 || !results.every(Boolean)) return 'A1'
    const sides = results
      .map(r => r[1].toLowerCase())
      .sort()
      .join('|')
    if (sides !== 'team 1|team 2' && sides !== 'enemy team|your team') return 'A1'
    const outcomes = results.map(r => r[2]?.toUpperCase())
    const pending = outcomes.every(value => !value)
    if (!pending && (!outcomes.every(Boolean) || outcomes[0] === outcomes[1])) return 'A2'

    const layouts = new Map()
    const required = ['user', 'gamertag']
    const allowed = new Set([
      ...required,
      'win/loss',
      'rank',
      'skill level',
      'xp',
      'elo',
      '+/-',
      'social',
      'country',
      'region',
    ])
    const tables = [...room.querySelectorAll('table')].filter(table => {
      const header = table.rows[0]
      if (!header || [...header.cells].some(cell => cell.colSpan !== 1 || cell.rowSpan !== 1))
        return false
      const names = [...header.cells].map(cell =>
        clean(cell)
          .toLowerCase()
          .replace(/\s*\/\s*/g, '/'),
      )
      // The badge layout supplies a division and a change, not a numeric rating.
      const badge = names.includes('skill level')
      const ratings = names.filter(name => name === 'xp' || name === 'elo')
      if (
        new Set(names).size !== names.length ||
        names.some(name => !allowed.has(name)) ||
        (badge
          ? ratings.length || names.includes('rank')
          : ratings.length !== 1 || !names.includes('rank')) ||
        (!names.includes('win/loss') && !(pending && badge)) ||
        !required.every(name => names.includes(name)) ||
        (!pending && !names.includes('+/-')) ||
        (names.includes('country') && names.includes('region'))
      )
        return false
      layouts.set(table, new Map(names.map((name, index) => [name, index])))
      return true
    })
    const type = table => ['elo', 'xp', 'skill level'].find(name => layouts.get(table).has(name))
    if (tables.length !== 2 || type(tables[0]) !== type(tables[1])) return 'A3'
    const badge = type(tables[0]) === 'skill level'
    const rating = badge ? 'elo' : type(tables[0])
    const unit = rating === 'elo' ? 'Elo' : 'XP'
    const follows = (a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
    if (
      !follows(headings[0], tables[0]) ||
      !follows(tables[0], headings[1]) ||
      !follows(headings[1], tables[1])
    )
      return 'A4'

    const teams = []
    const format = n => n.toLocaleString('en-US')
    const rate = (w, l) => ((100 * w) / (w + l)).toFixed(1) + '%'
    for (const [i, table] of tables.entries()) {
      const layout = layouts.get(table)
      const [header, ...rows] = table.rows
      sizes.set(table, table.rows.length)
      for (const row of rows) sizes.set(row, row.cells.length)
      if (
        !rows.length ||
        rows.some(
          row =>
            row.cells.length !== header.cells.length ||
            [...row.cells].some(cell => cell.colSpan !== 1 || cell.rowSpan !== 1),
        )
      )
        return 'A5'
      markers.set(headings[i], outcomes[i] || 'pending')
      markers.set(table, 'roster')
      markers.set(header, 'columns')
      watched.push(header)
      const team = {
        wins: 0,
        losses: 0,
        scores: [],
        records: 0,
        players: rows.length,
        strength: [],
        places: new Map(),
        changes: [],
        members: [],
      }
      teams.push(team)
      for (const row of rows) {
        const cell = name => row.cells[layout.get(name)]
        const place = cell('country') || cell('region')
        if (place) {
          markers.set(place, 'place')
          watched.push(place)
          const label = place.innerText.trim()
          if (
            label.length <= 40 &&
            /\p{L}/u.test(label) &&
            !/^(unknown|private|hidden|n\/a)$/i.test(label)
          ) {
            team.places.set(label, (team.places.get(label) || 0) + 1)
          }
        }
        const score = cell(rating)
        const delta = cell('+/-')
        const record = cell('win/loss')
        if (badge) markers.set(cell('skill level'), 'division')
        else {
          markers.set(score, 'numeric')
          markers.set(cell('rank'), 'numeric')
          watched.push(score)
        }
        if (record) markers.set(record, 'numeric')
        markers.set(cell('user'), 'player')
        const player = cell('user').querySelector('a.skill-play-match-username[href]')
        const id =
          player?.origin === location.origin && /^\/profile\/(\d+)\//.exec(player.pathname)?.[1]
        if (id) team.members.push(id)
        if (record) watched.push(record)
        if (delta) watched.push(delta)
        const change =
          delta &&
          /^([+-]?)\s*((?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?)\s*(XP|Elo)$/i.exec(clean(delta))
        if (change && change[3].toLowerCase() !== rating) return 'A6'
        const sign = change?.[1]
        if (rating === 'elo' && change && (sign || /^0(?:\.0+)?$/.test(change[2])))
          team.changes.push((sign === '-' ? '−' : sign) + change[2] + ' Elo')
        if (pending && delta && !/^(?:-|\u2014|\u2013)?$/.test(clean(delta))) return 'A6'
        if (sign) markers.set(delta, sign === '+' ? 'gain' : 'loss')
        const number = /^(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2})$/
        const parse = text => (number.test(text) ? Number(text.replaceAll(',', '')) : NaN)
        const value = score ? clean(score) : ''
        const suffix = /(XP|Elo)$/i.exec(value)
        if (suffix && suffix[1].toLowerCase() !== rating) return 'A6'
        const points = parse(value.replace(/\s*(XP|Elo)$/i, ''))
        if (Number.isFinite(points)) team.scores.push(points)
        if (!record) continue
        // CMG nests the signed-in player's reset action (and sometimes
        // its dialog) in this cell. Only the score belongs in the record.
        const scoreOnly = record.querySelector('.skill-play-stat-reset')
          ? record.cloneNode(true)
          : record
        if (scoreOnly !== record)
          scoreOnly.querySelectorAll('.skill-play-stat-reset').forEach(node => node.remove())
        const parts = clean(scoreOnly).split(/\s*\/\s*/)
        if (parts.length !== 2) continue
        const [w, l] = parts.map(parse)
        if (!Number.isFinite(w + l)) continue
        team.wins += w
        team.losses += l
        team.records++
        if (w + l) add(record, 'span', 'rate', rate(w, l))
        // Ten neutral games per player reduce overconfidence in small samples.
        if (w + l) {
          if (w + l < 10) team.limited = true
          team.strength.push((w + 5) / (w + l + 10))
        }
      }
    }
    // Keep the observed forecast in this document only. Match by roster, not
    // by which team CMG happens to put on the left after reporting.
    const ids = teams.flatMap(t => t.members)
    const keys =
      ids.length === 8 &&
      new Set(ids).size === 8 &&
      teams.every(t => t.members.length === 4 && t.players === 4)
        ? teams.map(t => t.members.sort().join(','))
        : null
    const saved = toggleArena.forecast
    let estimate,
      inputs,
      basis = pending ? 'live' : 'records',
      limited = teams.some(t => t.limited)
    if (
      !pending &&
      keys &&
      saved?.path === location.pathname &&
      keys.every(k => saved.teams.has(k))
    ) {
      inputs = keys.map(k => saved.teams.get(k))
      estimate = inputs.map(t => t.chance)
      basis = 'pre-match'
      limited = saved.limited
    } else if (teams.every(t => t.players === 4 && t.strength.length === 4)) {
      const [a, b] = teams.map(t => t.strength.reduce((sum, v) => sum + v, 0) / 4)
      const first = Math.round((100 * a * (1 - b)) / (a * (1 - b) + b * (1 - a)))
      estimate = [first, 100 - first]
      // Keep the inputs beside the prediction. Final records may already
      // include this match by the time the result is displayed.
      inputs = teams.map((t, i) => ({
        chance: estimate[i],
        record: format(t.wins) + 'W / ' + format(t.losses) + 'L',
        adjusted: ((i ? b : a) * 100).toFixed(1) + '%',
      }))
      if (pending && keys)
        toggleArena.forecast = {
          path: location.pathname,
          teams: new Map(keys.map((k, i) => [k, inputs[i]])),
          limited,
        }
    }
    for (const [i, t] of teams.entries()) {
      if (!layouts.get(tables[i]).has('win/loss')) continue
      const bar = add(headings[i], 'div', 'summary', '', 'after')
      if (!pending && t.players === 4 && t.changes.length === 4 && new Set(t.changes).size === 1) {
        const shared = add(bar, 'strong', 'elo', t.changes[0])
        shared.title = 'Elo change for each player on this team'
        shared.dataset.direction = t.changes[0].startsWith('−')
          ? 'loss'
          : t.changes[0].startsWith('+')
            ? 'gain'
            : 'even'
      }
      const complete = t.records === t.players
      const total = complete
        ? format(t.wins) + 'W / ' + format(t.losses) + 'L'
        : t.records + '/' + t.players + ' available'
      add(bar, 'span', 'metric', 'Combined player records')
      add(bar, 'strong', 'total', total)
      if (complete && t.wins + t.losses)
        add(bar, 'span', 'metric', rate(t.wins, t.losses) + ' wins')
      if (t.scores.length === t.players) {
        const average = Math.round(t.scores.reduce((sum, n) => sum + n, 0) / t.players)
        add(bar, 'span', 'metric', format(average) + ' avg ' + unit)
      }
      if (t.places.size) {
        const places = [...t.places].map(([name, count]) => name + ' x ' + count)
        add(bar, 'span', 'places', places.join(' / '))
      }
      if (estimate) {
        const percent = (estimate[i] === 100 ? '>99' : estimate[i] === 0 ? '<1' : estimate[i]) + '%'
        const label =
          basis === 'pre-match'
            ? 'pre-match estimate'
            : basis === 'records'
              ? 'win chance by record'
              : 'estimated win chance'
        const odds = add(bar, 'strong', 'estimate', '')
        odds.dataset.basis = basis
        odds.dataset.record = inputs[i].record
        odds.dataset.adjusted = inputs[i].adjusted
        if (limited) odds.dataset.limited = ''
        odds.style.setProperty('--tv-probability', estimate[i] + '%')
        odds.title =
          (basis === 'records'
            ? 'Based on the records shown now. No pre-match estimate was captured.'
            : 'Estimated from the eight player records before the result.') +
          (limited ? ' Limited data. Records under ten games are weighted toward 50%.' : '')
        add(odds, 'b', 'percent', percent)
        add(odds, 'span', 'label', ' ' + label)
      }
    }
    watched.push(...headings)
  }
  const attr = 'data-tv-arena'
  if (document.querySelector('[' + attr + ']')) return 'BUSY'
  for (const [node, value] of markers) node.setAttribute(attr, value)
  for (const insert of additions) insert()
  function cleanup() {
    for (const node of inserted) node.remove()
    observer.disconnect()
    for (const node of markers.keys()) node.removeAttribute(attr)
    delete globalThis.teamViewCleanup
  }
  globalThis.teamViewCleanup = cleanup
  const labels = watched.map(clean)
  const observer = new MutationObserver(() => {
    if (
      location.href !== url ||
      [...sizes].some(([node, count]) => (node.rows || node.cells).length !== count) ||
      watched.some((node, i) => clean(node) !== labels[i]) ||
      [...markers.keys(), ...inserted].some(node => !node.isConnected)
    )
      cleanup()
  })
  observer.observe(document.body, { childList: true, subtree: true })
  for (const node of watched) {
    observer.observe(node, { childList: true, characterData: true, subtree: true })
  }
  return 'ON'
}
