// CMG's My Matches loads only the current Arena room. The separate game page
// renders a table for the signed-in member. Use only text and verified room URLs.
function tvArenaResults(html) {
  const template = document.createElement('template')
  template.innerHTML = html
  const area = template.content.querySelector(
    '.skill-play-matches-content .skill-play-matches-table',
  )
  const table = area?.querySelector('table')
  if (!table) {
    const message = area?.querySelector('.skill-play-matches-empty')?.textContent.trim() || ''
    if (/^no (?:arena )?matches\b/i.test(message)) return []
    throw new Error('Arena results unavailable')
  }
  return tvArenaRows(table)
}

function tvArenaRows(table) {
  const text = cell => cell?.textContent.replace(/\s+/g, ' ').trim() || ''
  const headers = Array.from(table.querySelectorAll('thead th'), cell => text(cell).toLowerCase())
  const matches = new Map()
  for (const tr of table.querySelectorAll('tbody tr')) {
    const href = [...tr.querySelectorAll('a[href]')]
      .map(a => a.getAttribute('href'))
      .find(
        value =>
          value.startsWith('/cmg-arena/matches/') ||
          value.startsWith(location.origin + '/cmg-arena/matches/'),
      )
    if (!href) continue
    const url = new URL(href, location.origin)
    if (
      url.origin !== location.origin ||
      !/^\/cmg-arena\/matches\/[a-z0-9-]+\/?$/i.test(url.pathname)
    )
      continue
    const path = url.pathname.replace(/\/$/, '')
    const cells = Array.from(tr.cells, (cell, i) => ({
      label: headers[i] || '',
      value: text(cell).slice(0, 160),
    }))
    const get = re => cells.find(entry => re.test(entry.label))?.value || ''
    const status = get(/^status$/)
    const result =
      get(/^(?:result|outcome)$/) ||
      text(tr.querySelector('[class*="skill-play-match-result--"]')) ||
      status
    const mode = get(/^(?:game )?mode$/),
      playlist = get(/^playlist$/),
      size = get(/^(?:team size|format|size)$/)
    const title = [size, mode || playlist].filter(Boolean).join(' ') || 'Modern Warfare 4'
    const played = get(
      /^(?:date|time|played|created|started|completed|ended|match date|start time)\b/,
    )
    const score = get(/^(?:final |match )?score$/)
    const map = get(/^map$/)
    // The map usually changes between rounds while the playlist stays the same.
    const namedMap = map && !/^(?:[-–—]+|n\/a|unknown|tbd|to be decided)$/i.test(map)
    const info = [
      namedMap && title,
      mode && playlist,
      !namedMap && map,
      get(/^opponents?$/),
      get(/^region$/),
    ].filter(Boolean)
    if (!info.length && !played) {
      for (const { label, value } of cells) {
        if (
          !value ||
          [title, result, score, size, mode, playlist].includes(value) ||
          /action|link|id\b/.test(label)
        )
          continue
        if (!/^(?:view|open|details|view match|match details)$/i.test(value)) info.push(value)
      }
    }
    matches.set(path, {
      path,
      title: namedMap ? map : title,
      detail: [...new Set(info)].join(' · '),
      played,
      score,
      result,
      map,
      status,
    })
  }
  if (!matches.size && table.querySelector('tbody tr')) throw new Error('Unrecognized Arena rows')
  return [...matches.values()]
}

function tvArenaOutcome(match) {
  if (/pending|disput|cancel|in[\s_-]+progress|void/i.test(match.status || '')) return ''
  if (/^(w|win|won|victory)$/i.test(match.result)) return 'won'
  if (/^(l|loss|lost|defeat)$/i.test(match.result)) return 'lost'
  return ''
}

function tvArenaForm(decided, label) {
  const form = document.createElement('nav')
  form.className = 'tv-arena-form'
  form.setAttribute('aria-label', label)
  const wins = decided.filter(match => tvArenaOutcome(match) === 'won').length
  form.innerHTML = '<strong></strong><span></span>'
  form.firstElementChild.textContent = wins + 'W ' + (decided.length - wins) + 'L'
  const percent = Math.round((100 * wins) / decided.length) + '%'
  form.lastElementChild.textContent = percent + ' wins'
  form.style.setProperty('--tv-win-rate', percent)
  const links = form.appendChild(document.createElement('div'))
  for (const match of decided) {
    const link = document.createElement('a')
    link.href = match.path
    link.dataset.result = tvArenaOutcome(match)
    link.textContent = link.dataset.result === 'won' ? 'W' : 'L'
    link.title = [match.result, match.score, match.title, match.detail, match.played]
      .filter(Boolean)
      .join(' · ')
    link.setAttribute('aria-label', link.title)
    links.append(link)
  }
  return form
}

// The signed-in drawer supplies this link. A public link elsewhere on the page
// (for example an opponent's profile) must never select the schedule.
function tvOwnProfile() {
  const link = document.querySelector(
    '.cmg-drawer .user-block-username .username a[href],.cmg-drawer .sidebar-profile-link[href]',
  )
  return link?.origin === location.origin && /^\/profile\/\d+\/[^/]+\/?$/.test(link.pathname)
    ? link.pathname
    : ''
}

function tvProfileSchedule(html, member, profile) {
  const template = document.createElement('template')
  template.innerHTML = html
  const owner = template.content.querySelector('#profile-page-container.user-profile')
  const schedule = owner?.querySelector('#scheduled-matches')
  if (!schedule || owner.dataset.memberUuid !== member) throw new Error('Schedule unavailable')
  const rows = []
  for (const card of schedule.querySelectorAll('.match-block:not(.arena-match-block)')) {
    if (card.closest('[hidden],[v-cloak],template')) continue
    const text = selector =>
      card.querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim().slice(0, 160) || ''
    const title = text('.match-block-header') || text('.upper-text')
    if (!title) continue
    const link = card.querySelector(
      'a.view-match[href],.buttons-container a[href],a[href]:has(.match-block-header)',
    )
    const href = link?.getAttribute('href')
    let path = profile + '#scheduled-matches'
    if (href && URL.canParse(href, location.origin)) {
      const url = new URL(href, location.origin)
      if (
        url.origin === location.origin &&
        /(?:^|\/)match(?:es)?[/-]/i.test(url.pathname) &&
        !/accept|cancel|delete|join|report|create/i.test(url.pathname + url.search)
      )
        path = url.pathname + url.search
    }
    const detail = [text('.upper-text'), text('.game-info')]
      .filter(value => value && value !== title)
      .join(' · ')
    rows.push({ path, title, detail, result: text('.lower-text:not(.countdown)'), score: '' })
  }
  if (!rows.length && schedule.querySelector('.match-block:not(.arena-match-block),.view-match'))
    throw new Error('Unknown match format')
  return rows
}

function tvMatchList(root, update, source) {
  const schedule = source === 'schedule'
  const section = document.createElement('section')
  section.className = 'tv-match-history tv-' + source
  section.innerHTML = `<header><h2></h2><a></a></header>
    <div class="tv-history-rows"></div><p role="status"></p><button type="button">Try again</button>`
  section.querySelector('h2').textContent = schedule ? 'Schedule' : 'Recent Arena matches'
  const more = section.querySelector('header a')
  if (schedule) more.textContent = 'View profile →'
  else more.remove()
  const list = section.querySelector('.tv-history-rows'),
    note = section.querySelector('p'),
    retry = section.querySelector('button')
  let path = ''
  let member = '',
    state = 'idle',
    request,
    rows = [],
    shown = ''
  function clear() {
    request?.abort()
    request = null
    section.remove()
    member = shown = ''
    state = 'idle'
    list.replaceChildren()
    rows = []
  }
  async function load() {
    const controller = new AbortController()
    request = controller
    state = 'loading'
    const timer = setTimeout(() => controller.abort(), 10000)
    try {
      const response = await fetch(path, {
        mode: 'same-origin',
        credentials: 'same-origin',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        redirect: 'error',
        signal: controller.signal,
      })
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html'))
        throw new Error('Arena unavailable')
      const html = await response.text()
      if (request !== controller) return
      rows = schedule ? tvProfileSchedule(html, member, path) : tvArenaResults(html)
      state = 'ready'
    } catch {
      if (request === controller) state = 'error'
    } finally {
      clearTimeout(timer)
      if (request === controller) {
        request = null
        update()
      }
    }
  }
  retry.onclick = () => {
    if (!request) {
      load()
      update()
    }
  }
  function showForm(decided) {
    const header = section.querySelector('header')
    header.querySelector('.tv-arena-form')?.remove()
    if (!decided.length) return
    const form = tvArenaForm(decided, 'Recent Arena form')
    // Pending matches appear in the list but never in the form strip. A
    // decision can also be older than the last visible row. Pair by URL.
    const visible = new Map(Array.from(list.children, row => [row.pathname, row]))
    for (const mark of form.querySelectorAll('a')) {
      const row = visible.get(mark.pathname)
      if (!row) continue
      for (const [target, peer] of [
        [mark, row],
        [row, mark],
      ]) {
        target.onpointerenter = () => peer.toggleAttribute('data-peer-hover', true)
        target.onpointerleave = () => peer.removeAttribute('data-peer-hover')
        target.onfocus = () => peer.toggleAttribute('data-peer-focus', true)
        target.onblur = () => peer.removeAttribute('data-peer-focus')
      }
    }
    header.append(form)
  }
  function row(match) {
    const link = document.createElement('a')
    link.href = match.path
    link.className = 'tv-history-match'
    link.innerHTML =
      '<span class="tv-history-main"><strong></strong><small></small></span><span class="tv-history-result"><b></b><span></span></span><span aria-hidden="true">→</span>'
    link.querySelector('strong').textContent = match.title
    link.querySelector('small').textContent = match.detail
    if (match.played) {
      const played = document.createElement('span')
      played.className = 'tv-history-date'
      played.textContent = match.played
      link.lastElementChild.before(played)
    }
    link.querySelector('b').textContent = match.score
    link.querySelector('.tv-history-result span').textContent = match.result
    const result = tvArenaOutcome(match)
    if (result) link.dataset.result = result
    return link
  }
  function sync(enabled) {
    const id = root.dataset.memberUuid || ''
    const next = schedule ? tvOwnProfile() : '/cmg-arena/call-of-duty-modern-warfare-4/matches'
    if (member !== id || path !== next) clear()
    if (!enabled || !next || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) {
      if (schedule && member) clear()
      section.remove()
      return ''
    }
    path = next
    member = id
    if (schedule && more.pathname !== path) more.href = path + '#scheduled-matches'
    if (state === 'idle') load()
    const live = new Set(
      [...root.querySelectorAll('.match-block a[href],a.view-match')]
        .filter(a => a.checkVisibility())
        .map(a => a.pathname.replace(/\/$/, '')),
    )
    const unique = rows.filter(item => !live.has(item.path))
    const recent = schedule ? unique : unique.slice(0, 5)
    if (state === 'ready' && !recent.length) {
      section.remove()
      return ''
    }
    // Retain CMG's order. Pending and disputed games stay in the list but
    // do not count toward the five most recent decisions.
    const decided = schedule ? [] : unique.filter(tvArenaOutcome).slice(0, 5)
    const signature =
      state + JSON.stringify([recent.map(item => item.path), decided.map(item => item.path)])
    if (shown !== signature) {
      shown = signature
      list.replaceChildren(...recent.map(row))
      if (!schedule) showForm(decided)
      retry.hidden = state !== 'error'
      const label = schedule ? 'the profile schedule' : 'Arena history'
      note.textContent =
        state === 'loading'
          ? 'Checking ' + label + '…'
          : state === 'error'
            ? 'Couldn’t load ' + label + '.'
            : ''
    }
    if (!section.isConnected) {
      const other = root.nextElementSibling
      if (!schedule && other?.matches('.tv-schedule')) other.after(section)
      else root.after(section)
    }
    return state
  }
  return { sync, destroy: clear }
}

// A failed legacy request can discard the other two successful categories on
// All. Observe only the completion status of CMG's own requests. Do not replay
// private API calls, read request headers, or issue any account actions.
function tvMatchFeeds(root, update) {
  const kinds = { TOURNAMENT: 'tournaments', WAGER: 'wagers', LADDER: 'ladders' }
  let member = root.dataset.memberUuid
  const results = new Map()
  const notice = document.createElement('div')
  notice.className = 'tv-match-notice'
  notice.setAttribute('role', 'status')
  notice.innerHTML = '<span></span><button type="button">Reload matches</button>'
  function observe(entries) {
    let changed = false
    for (const entry of entries) {
      if (
        !['xmlhttprequest', 'fetch'].includes(entry.initiatorType) ||
        typeof entry.responseStatus !== 'number'
      )
        continue
      const url = new URL(entry.name)
      if (url.origin !== location.origin) continue
      const found = /^\/api\/core\/matches\/([^/]+)\/(TOURNAMENT|WAGER|LADDER)\/?$/.exec(
        url.pathname,
      )
      if (!found || found[1] !== root.dataset.memberUuid) continue
      const key = kinds[found[2]]
      if ((results.get(key)?.time ?? -1) > entry.startTime) continue
      results.set(key, {
        time: entry.startTime,
        failed: entry.responseStatus === 0 || entry.responseStatus >= 400,
      })
      changed = true
    }
    return changed
  }
  observe(performance.getEntriesByType('resource'))
  const observer = new PerformanceObserver(list => {
    if (observe(list.getEntries())) update()
  })
  observer.observe({ type: 'resource', buffered: true })
  function sync(mode, modes, hasRows) {
    if (member !== root.dataset.memberUuid) {
      member = root.dataset.memberUuid
      results.clear()
    }
    const failed = [...results].filter(
      ([key, value]) => value.failed && (mode === 'all' || mode === key),
    )
    const missingMember = root.hasAttribute('data-member-uuid') && !root.dataset.memberUuid
    let message = ''
    if (missingMember && !hasRows) {
      message = document.querySelector('a[href="/login"]')
        ? 'Sign in to see your matches.'
        : 'CMG could not identify your account.'
    } else if (failed.length) {
      const labels = failed
        .map(([key]) => (key === 'tournaments' ? 'tournaments' : modes[key].label + ' matches'))
        .join(', ')
      message = 'Couldn’t load ' + labels + '.'
      if (mode === 'all' && failed.length < 3)
        message += ' Other competitions may still load in their own tabs.'
    }
    if (!message) {
      notice.remove()
      return false
    }
    notice.querySelector('span').textContent = message
    const signIn = missingMember && document.querySelector('a[href="/login"]')
    const button = notice.querySelector('button')
    button.textContent = signIn ? 'Sign in' : 'Reload matches'
    button.onclick = () => (signIn ? signIn.click() : location.reload())
    if (!notice.isConnected) root.after(notice)
    return true
  }
  return {
    sync,
    destroy() {
      observer.disconnect()
      notice.remove()
    },
  }
}
