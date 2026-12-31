// Extract only text and validated roster paths here. No roster lookups.
// The separate identity photo check only accepts the linked CMG account.
function tvChatDetails(root, type) {
  const lines = []
  const recent = Array.from(root.querySelectorAll('h3.profile-page-recent-matches > span'), s =>
    s.textContent.trim(),
  ).slice(0, 5)
  if (recent.length && recent.every(result => /^[WL]$/.test(result))) {
    const strip = document.createElement('span')
    strip.className = 'tv-chat-form'
    strip.textContent = 'Recent matches'
    const results = document.createElement('span')
    for (const result of recent) {
      const mark = document.createElement('span')
      mark.dataset.result = result
      mark.textContent = result
      mark.title = result === 'W' ? 'Win' : 'Loss'
      results.append(mark)
    }
    strip.append(results)
    lines.push(strip)
  }
  if (type !== 'team') return lines
  const seen = new Set()
  const roster = document.createElement('details')
  roster.className = 'tv-chat-roster'
  const players = document.createElement('span')
  for (const anchor of root.querySelectorAll('.roster-item .roster-info a[href]')) {
    const path = anchor
      .getAttribute('href')
      .match(
        /^(?:https:\/\/(?:www\.)?checkmategaming\.com)?(\/(?:[a-z]{2}\/)?profile\/([1-9]\d{0,15})\/[\w.-]{1,80}\/?)$/,
      )
    const name = anchor.textContent.trim()
    if (!path || seen.has(path[2]) || !name || name.length > 64 || /\/\.{1,2}\/?$/.test(path[1]))
      continue
    seen.add(path[2])
    const link = document.createElement('a')
    link.href = location.origin + path[1]
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    const label = document.createElement('span')
    label.className = 'tv-chat-label'
    // Prefer a word boundary in a handle like NorthStarGamingClub. The
    // optional breaks leave its exact text intact for copying.
    for (const part of name.split(/(?<=[a-z0-9])(?=[A-Z])/)) {
      if (label.hasChildNodes()) label.append(document.createElement('wbr'))
      label.append(part)
    }
    link.append(label)
    link.setAttribute('aria-label', 'Open ' + name + ' · CMG Player in a new tab')
    players.append(link)
    if (seen.size === 8) break
  }
  if (seen.size) {
    const heading = document.createElement('summary')
    heading.textContent = 'Roster'
    const count = document.createElement('span')
    count.textContent = seen.size + (seen.size === 1 ? ' player' : ' players')
    heading.append(count)
    roster.append(heading, players)
    lines.push(roster)
  }
  return lines
}

function tvChatGame(title, format) {
  const game = document.createElement('span')
  game.className = 'tv-chat-game'
  if (/^(?:Call of Duty:? )?Modern Warfare 4$/i.test(title)) game.dataset.game = 'mw4'
  const name = document.createElement('span')
  name.textContent = title
  game.append(name)
  if (format) {
    const mode = document.createElement('span')
    mode.textContent = format
    game.append(mode)
  }
  return game
}

function tvChatTournament(fragment, id) {
  const event = tvChatEvent(fragment, id)
  if (!event?.name) throw Error('Missing tournament')
  const lines = []
  if (event.game || event.format)
    lines.push(tvChatGame(event.game || event.format, event.game && event.format))
  const date = event.start && new Date(Number(event.start) * 1000)
  const start =
    date && Number.isFinite(date.valueOf())
      ? date.toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          timeZoneName: 'short',
        })
      : ''
  for (const [label, value] of [
    ['Starts', start],
    ['Entry', event.entry],
    ['Prize', event.prize],
  ]) {
    if (!value) continue
    const line = document.createElement('span')
    line.className = 'tv-chat-' + label.toLowerCase()
    const amount = document.createElement('strong')
    amount.textContent = value
    line.append(label + ' ', amount)
    lines.push(line)
  }
  return { name: event.name, lines }
}
