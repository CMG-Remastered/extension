const matchRoute = currentListing && ['cash', 'xp'].includes(currentListing.kind)
const originalPath = location.pathname
const read = element => element.innerText.trim().replace(/\s+/g, ' ')
const ids = new WeakMap()
let sequence = 0

// Only interpret clocks explicitly marked as a duration. Keep native offer
// text intact for matching the row and let CMG supply every time update.
function offerCountdown(start, previous, now = Date.now()) {
  const duration = /^starts? in (.+)$/i.exec(start)?.[1]
  if (!duration) return
  const units = /^(\d+) (min|sec|hr)$/i.exec(duration)
  let label = duration,
    remaining
  if (units) {
    remaining = Number(units[1]) * { sec: 1, min: 60, hr: 3600 }[units[2].toLowerCase()]
  } else {
    if (!/^\d+(:[0-5]\d){1,2}$/.test(duration)) return
    const [seconds, minutes, hours = 0] = duration.split(':').reverse().map(Number)
    remaining = hours * 3600 + minutes * 60 + seconds
    if (hours)
      label = [hours + 'h', minutes && minutes + 'm', seconds && seconds + 's']
        .filter(Boolean)
        .join(' ')
    else if (minutes && seconds) label = minutes + 'm ' + seconds + 's'
    else label = minutes ? minutes + ' min' : seconds + ' sec'
  }
  if (!remaining || remaining >= 86400) return { label }
  // CMG can round to minutes. Don't let a slightly delayed tick flip the
  // estimated clock across a minute boundary, but follow a changed start.
  const estimate = now + remaining * 1000
  const at = Math.abs(previous?.at - estimate) < 2000 ? previous.at : estimate
  const local = new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return { label, at, local }
}

// CMG's phone rows collapse the desktop columns, leaving only the mode and
// price visible. Read the labelled cells of this specific component so the
// expanded phone view, tooltip, countdown and duplicate actions cannot be
// misinterpreted as extra matches.
function liveOffer(row) {
  const cell = selector => row.querySelector(':scope > ' + selector)
  const value = selector => cell(selector)?.textContent.trim().replace(/\s+/g, ' ') || ''
  const entry = value('.wager-cost')
  const size = value('.wager-team-size')
  const parts = value('.wager-game-mode').split(/\s*\|\s*/)
  const skill = value('.wager-elo-level'),
    support = value('.wager-support-type'),
    start = value('.start-time')
  const action = cell('.wager-actions')
  const controls = action?.querySelectorAll('button.match-accept-link,a.match-accept-link[href]')
  if (
    !row.getClientRects().length ||
    row.closest('[hidden],[aria-hidden=true]') ||
    controls?.length !== 1 ||
    !/^accept$/i.test(controls[0].textContent.trim()) ||
    controls[0].closest('[hidden],[aria-hidden=true]') ||
    !/^(\d+)v\1$/i.test(size) ||
    !(currentListing.kind === 'xp' ? /^XP$/i : /^\$[\d,]+(?:\.\d{1,2})?$/).test(entry) ||
    parts.length !== 3 ||
    !parts.every(Boolean) ||
    !/^Best of \d+$/i.test(parts[2]) ||
    !skill ||
    !support ||
    !start ||
    start.length > 80
  )
    return
  const accept = controls[0]
  if (
    !accept.getClientRects().length &&
    !(action.matches('.hidden-xs.hidden-sm') && matchMedia('(max-width:991px)').matches)
  )
    return
  for (let el = accept; el !== row; el = el.parentElement) {
    if (
      el.inert ||
      el.style.display === 'none' ||
      el.style.visibility === 'hidden' ||
      (el !== action && getComputedStyle(el).display === 'none')
    )
      return
  }
  const [region, mode, series] = parts
  return { entry, size, region, mode: mode.replace(/^CMG +/i, ''), series, skill, support, start }
}
function listingPager() {
  const scope = document.querySelector('#matchfinder-container')
  const pagers = scope?.querySelectorAll('.feed-block .live-wager-row.center-arrows')
  if (pagers?.length !== 1 || !pagers[0].getClientRects().length) return
  const root = pagers[0]
  const button = direction =>
    root.querySelector(
      '.live-wager-next > button:has([mi-name="keyboard_arrow_' + direction + '"])',
    )
  const prev = button('up'),
    next = button('down')
  if (!prev || !next || prev === next || prev.form || next.form) return
  const label = root.querySelector('.live-wager-count')?.textContent.trim().replace(/\s+/g, ' ')
  return { prev, next, state: { label, prev: !prev.disabled, next: !next.disabled } }
}
function snapshot() {
  const rows = new Map()
  // CMG can render the same list as a table or as nested, responsive columns.
  // Locate the competition text, then take the smallest ancestor with a single offer.
  const scope =
    document.querySelector('.page-content') || document.querySelector('main') || document.body
  const seen = new Set()
  function include(row, fields) {
    const { start, ...identity } = fields
    // A ticking countdown is a field update. Replacing the row or changing
    // any competition terms is a new offer, invalidating a pending review.
    const key = JSON.stringify(/^starts? in\b/i.test(start) ? identity : fields)
    if (ids.get(row)?.key !== key) ids.set(row, { key, id: ++sequence })
    const offer = ids.get(row)
    // Reopening details or a mutation elsewhere must not restart the clock.
    if (offer.start !== start) {
      offer.countdown = offerCountdown(start, offer.countdown)
      offer.start = start
    }
    const { id, countdown } = offer
    rows.set(id, { row, fields: { id, ...fields, countdown } })
  }
  for (const row of scope.querySelectorAll(
    '.live-wager-block > .live-wager-row:not(.live-wager-row-mobile)',
  )) {
    const fields = liveOffer(row)
    if (fields) include(row, fields)
  }
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    if (!/best of/i.test(walker.currentNode.data)) continue
    if (walker.currentNode.parentElement.closest('.live-wager-block')) continue
    for (
      let row = walker.currentNode.parentElement;
      row && row !== scope;
      row = row.parentElement
    ) {
      if (
        seen.has(row) ||
        row.matches('script,style,template') ||
        row.closest('[hidden],[aria-hidden=true],dialog,[role=dialog]')
      )
        break
      seen.add(row)
      if (!row.getClientRects().length) continue
      const text = read(row)
      if (text.length > 420 || (text.match(/best of +\d+/gi) || []).length > 1) break
      const match =
        /(?:^|\s)(XP|\$[\d,]+(?:\.\d{1,2})?)\s+(\d+v\d+)\s+([^|]{1,45}?)\s*\|\s*(?:CMG +)?([^|]{1,90}?)\s*\|\s*(Best of \d+)\s+(.{1,70}?)\s+(Live Support|Tickets?)\s+(.{1,70}?)\s+(?:Info(?:_outline)?\s+)?Accept\b/i.exec(
          text,
        )
      if (!match || (match[1].toUpperCase() === 'XP') !== (currentListing.kind === 'xp')) continue
      const [, entry, size, region, mode, series, skill, support, start] = match
      include(row, { entry, size, region, mode, series, skill, support, start })
      break
    }
  }
  return rows
}
function board() {
  let review
  return {
    type: currentListing.kind === 'xp' ? 'ladder' : 'wager',
    watch(send, close) {
      let previous, timer
      function refresh() {
        if (location.pathname !== originalPath) return close()
        const matches = snapshot()
        if (review && !review.valid(matches)) review.dismiss()
        if (review) review.refresh(matches)
        const rows = [...matches.values()].map(({ fields }) => fields)
        const canCreate = !!tvCreateControl()
        const pager = listingPager()?.state
        // A board-level Settings & Rules link may be outside the live feed.
        // Only offer the link CMG actually provides for this platform/game.
        const [, , platform, game] = originalPath.split('/')
        const rules = [
          ...document.querySelectorAll('.matchfinder-actions a.matchfinder-action-button[href]'),
        ].find(
          a =>
            a.origin === location.origin &&
            !a.username &&
            !a.password &&
            a.pathname.replace(/\/$/, '') === '/ladder/' + platform + '/' + game + '/rules',
        )?.pathname
        const key = JSON.stringify([rows, canCreate, pager, rules])
        if (key !== previous) send(rows, { canCreate, pager, rules })
        previous = key
      }
      const observer = new MutationObserver(() => {
        if (!timer)
          timer = setTimeout(() => {
            timer = null
            refresh()
          }, 120)
      })
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['class', 'hidden', 'style', 'href', 'disabled'],
      })
      refresh()
      return () => {
        observer.disconnect()
        clearTimeout(timer)
        review?.dismiss(false)
      }
    },
    page(direction) {
      if (review || location.pathname !== originalPath || !['prev', 'next'].includes(direction))
        return
      const button = listingPager()?.[direction]
      if (button?.matches(':enabled:not([aria-disabled=true])') && button.getClientRects().length)
        button.click()
    },
    review(id, close) {
      const current = snapshot().get(id)
      if (review || !current || location.pathname !== originalPath) return
      review = reviewNativeOffer(
        current,
        () => {
          review = null
        },
        close,
      )
      if (review) return
      close()
      current.row.scrollIntoView({ block: 'center' })
      const hint = '3px solid #8fff85'
      const reduced =
        document.documentElement.hasAttribute('data-tv-reduce') ||
        matchMedia('(prefers-reduced-motion:reduce)').matches
      current.row.animate(
        [{ outline: hint }, { outline: reduced ? hint : '3px solid transparent' }],
        reduced ? 1500 : 2200,
      )
    },
  }
}
function toggle() {
  if (location.pathname === originalPath)
    return openHome(matchRoute ? board() : tournamentSource(originalPath))
}
chrome.runtime.onMessage.addListener(message => {
  if (message === 'toggle') toggle()
})
if (teamViewArrival.pending && toggle() !== 'ON') teamViewArrival.finish()
