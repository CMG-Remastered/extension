// Show the existing row in the browser top layer. Its parent, form, event
// listeners and any disabled state continue to belong to CMG.
function reviewNativeOffer({ row, fields }, release, closeBoard) {
  const shell = document.querySelector(
    'dialog[data-team-view-home]:is(:modal,[open][data-tv-inline])',
  )
  const frame = shell?.querySelector('iframe')
  const controls = 'button,a[href],[role=button],.match-accept-link'
  const responsive = row.matches('.live-wager-block > .live-wager-row') && !!liveOffer(row)
  // On compact screens CMG keeps the same desktop action in a collapsed
  // column. Expose only that column during review, retaining disabled state.
  const native = responsive ? row.querySelector(':scope > .wager-actions .match-accept-link') : null
  const candidates = [...row.querySelectorAll(controls)].filter(
    el => el.getClientRects().length && /^accept$/i.test(read(el)),
  )
  const accept = native || candidates.find(el => candidates.every(other => other.contains(el)))
  if (
    !frame ||
    !accept ||
    !row.showPopover ||
    row.hasAttribute('popover') ||
    row.matches('a,button,form,[role=button]') ||
    row.closest('a,button')
  )
    return null
  // CMG nests the actions inside responsive components. Identify each
  // visible field before styling and keep every original node in its parent.
  const visible = [...row.querySelectorAll('*')].filter(
    el => responsive || el.getClientRects().length,
  )
  const info = visible.find(
    el =>
      el.matches('.wager-info,.match-info,[aria-label="Info" i],[title="Info" i]') ||
      (el.matches(controls) && /^info$/i.test(read(el))),
  )
  const slots = { accept, info }
  for (const name of ['entry', 'size', 'skill', 'support', 'start']) {
    slots[name] = visible.find(el => read(el) === fields[name])
  }
  slots.mode = visible.find(el => {
    const text = read(el)
    return (
      text.startsWith(fields.region) && text.includes(fields.mode) && text.endsWith(fields.series)
    )
  })
  if (responsive) {
    for (const [name, selector] of Object.entries({
      entry: '.wager-cost',
      mode: '.wager-game-mode',
      size: '.wager-team-size',
      skill: '.wager-elo-level',
      support: '.wager-support-type',
      start: '.start-time',
    })) {
      slots[name] = row.querySelector(':scope > ' + selector)
    }
  }
  if (!slots.entry || !slots.mode || !slots.size) return null
  const marked = new Set()
  function mark(el, name) {
    el.dataset.tvSlot = name
    marked.add(el)
  }
  const sheet = matchBriefing(fields)
  const exit = document.createElement('button')
  exit.type = 'button'
  exit.dataset.tvClose = ''
  exit.setAttribute('aria-label', 'Close match details')
  exit.title = 'Back to matches'
  const events = new AbortController()
  const destination = accept.closest('a[href]')?.href
  const valid = matches =>
    matches.get(fields.id)?.row === row &&
    row.contains(accept) &&
    accept.getClientRects().length &&
    accept.closest('a[href]')?.href === destination &&
    location.pathname === originalPath
  // CMG creates these details only while the pointer is on its Info icon.
  // Keep the accessible briefing available on touch screens, even after
  // pointer exit. Collapse the tooltip again when the review closes.
  const icon = responsive && info?.querySelector('i[mi-name=info]')
  const hovered = icon && !info.querySelector('.wager-tooltip')
  const overview = sheet.shadowRoot.querySelector('.rules')
  const topics = overview.querySelector('.topics')
  const gameplay = topics.querySelector('.gameplay dl')
  const additional = topics.querySelector('.additional')
  const countdown = sheet.shadowRoot.querySelector('.start')
  let previousTooltip
  function refresh(matches) {
    const current = matches.get(fields.id)?.fields
    if (current && countdown.dataset.start !== current.start) setBriefingStart(countdown, current)
    // Only use rules destinations supplied by this listing. Keep the review
    // open in its original tab while the player reads the full rules.
    const source = [...row.querySelectorAll('a[href]')].find(
      a =>
        a.origin === location.origin &&
        a.protocol === 'https:' &&
        !a.username &&
        !a.password &&
        /\/rules\/?$/i.test(a.pathname),
    )
    const tooltip = icon && info.querySelector('.wager-tooltip')
    const existing = overview.querySelector('a')
    if (source && existing?.href !== source.href) {
      const link = existing || document.createElement('a')
      link.href = source.href
      link.target = '_blank'
      link.rel = 'noopener'
      link.textContent = source.textContent.trim() || 'View rules'
      if (!existing) overview.append(link)
    } else if (!source && tooltip) existing?.remove()
    if (!tooltip || previousTooltip === tooltip.innerHTML) return
    previousTooltip = tooltip.innerHTML
    gameplay.replaceChildren()
    additional.replaceChildren()
    for (const note of overview.querySelectorAll('p')) note.remove()
    // The briefing already exposes this exact rules destination. Retain
    // native Info whenever the tooltip contains anything else interactive.
    const mirrored = source?.parentElement === tooltip && !source.childElementCount ? source : null
    const actions = info.querySelectorAll(
      'a,button,input,select,textarea,[role=button],img,svg,[tabindex]',
    )
    let complete = [...actions].every(action => action === mirrored)
    let ruleCount = 0
    for (const rule of tooltip.childNodes) {
      if (rule.nodeType === Node.COMMENT_NODE || rule === mirrored) continue
      const value = rule.textContent.trim()
      if (!value) continue
      const split = value.indexOf(':')
      if (
        rule.nodeName !== 'SPAN' ||
        split <= 0 ||
        split === value.length - 1 ||
        value.length > 300
      ) {
        complete = false
        if (rule !== source) {
          const note = document.createElement('p')
          note.textContent = value
          topics.before(note)
        }
        continue
      }
      const pair = document.createElement('div')
      const label = value.slice(0, split).trim()
      const setting = value.slice(split + 1).trim()
      if (/^snipers?$/i.test(label)) pair.className = 'snipers'
      else if (/^map veto$/i.test(label)) pair.className = 'veto'
      // Narrow screens flatten the groups back into CMG's original order.
      pair.style.order = ++ruleCount
      pair.appendChild(document.createElement('dt')).textContent = label
      pair.append(' ')
      const description = pair.appendChild(document.createElement('dd'))
      description.textContent = setting
      if (pair.className) {
        if (/^(allowed|not allowed|enabled|disabled|banned)$/i.test(setting)) {
          description.className = 'status'
        }
        gameplay.append(pair)
      } else additional.append(pair)
    }
    info.toggleAttribute('data-tv-summarized', complete && ruleCount > 0)
  }
  let finished = false
  function dismiss(restore = true) {
    if (finished) return
    finished = true
    events.abort()
    if (hovered && icon.isConnected) icon.dispatchEvent(new MouseEvent('mouseleave'))
    info?.removeAttribute('data-tv-summarized')
    if (row.matches(':popover-open')) row.hidePopover()
    sheet.remove()
    exit.remove()
    row.removeAttribute('popover')
    row.removeAttribute('data-tv-review')
    for (const el of marked) el.removeAttribute('data-tv-slot')
    accept.removeAttribute('data-tv-accept')
    shell.removeAttribute('data-tv-behind')
    shell.removeAttribute('aria-hidden')
    frame.removeAttribute('tabindex')
    release()
    if (restore && shell.isConnected && shell.open) {
      if (!shell.hasAttribute('data-tv-inline')) {
        shell.close()
        shell.showModal()
      }
      frame.focus({ preventScroll: true })
    }
  }
  // A modal makes every native control outside it inert. Retain the frame,
  // including its filters and scroll position, while reviewing the real row.
  if (shell.matches(':modal')) shell.close()
  shell.dataset.tvBehind = 'review'
  if (!shell.open) shell.show()
  // Changing inert on a cross-process frame can swallow the first click
  // after Escape in Brave. Block pointer events on the iframe with CSS.
  // Keep the frame mounted, outside the tab order and accessibility tree.
  frame.tabIndex = -1
  row.dataset.tvReview = ''
  for (const [name, el] of Object.entries(slots)) {
    if (!el) continue
    mark(el, name)
    for (let parent = el.parentElement; parent && parent !== row; parent = parent.parentElement) {
      mark(parent, 'wrapper')
    }
  }
  for (const el of visible) {
    if (
      !marked.has(el) &&
      (el.parentElement === row || el.parentElement.dataset.tvSlot === 'wrapper')
    ) {
      if (
        (responsive && el.matches('.wager-mobile-info,.live-wager-arrow')) ||
        el.matches('.game-cover-block') ||
        (!read(el) && !el.querySelector(controls))
      )
        mark(el, 'art')
    }
  }
  row.setAttribute('popover', 'manual')
  accept.dataset.tvAccept = ''
  row.append(sheet, exit)
  try {
    row.showPopover()
  } catch {
    dismiss(false)
    return null
  }
  if (!row.matches(':popover-open') || !valid(snapshot())) {
    dismiss(false)
    return null
  }
  if (hovered) icon.dispatchEvent(new MouseEvent('mouseover'))
  refresh(snapshot())
  exit.focus({ preventScroll: true })
  shell.setAttribute('aria-hidden', 'true')
  const capture = { capture: true, signal: events.signal }
  document.addEventListener(
    'keydown',
    event => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
        dismiss()
      } else if (event.key === 'Tab') {
        // The rules link is inside the open shadow root. Keep its place
        // in the tab order even when CMG disables the Accept button.
        const items = [...row.querySelectorAll(controls + ',[data-tv-brief]')]
          .map(el => (el === sheet ? overview.querySelector('a[href]') : el))
          .filter(
            el => el && el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length,
          )
        const focused = sheet.shadowRoot.activeElement || event.target
        if (
          (event.shiftKey && focused === items[0]) ||
          (!event.shiftKey && focused === items.at(-1))
        ) {
          event.preventDefault()
          items[event.shiftKey ? items.length - 1 : 0]?.focus()
        }
      }
    },
    capture,
  )
  document.addEventListener(
    'click',
    event => {
      if (!row.contains(event.target) || event.target === exit || !valid(snapshot())) {
        event.preventDefault()
        event.stopImmediatePropagation()
        dismiss()
        return
      }
      if (!event.target.closest(controls + ',i,svg,[title],[aria-label],[data-tv-slot=info]'))
        return
      // Let the user's original click finish. Never synthesize a submission.
      // Native modal dialogs can stay above the board. Otherwise reveal CMG
      // so its navigation, errors and custom confirmations cannot be covered.
      setTimeout(() => {
        if (finished) return
        const modal = document.querySelector('dialog:modal')
        if (!modal) {
          closeBoard()
          return
        }
        dismiss(false)
        modal.addEventListener(
          'close',
          () => {
            if (shell.isConnected && shell.open && !shell.hasAttribute('data-tv-inline')) {
              shell.close()
              shell.showModal()
            }
          },
          { once: true },
        )
      }, 0)
    },
    capture,
  )
  return { valid, dismiss, refresh }
}

function setBriefingStart(element, { start, countdown }) {
  const duration = countdown?.label
  const available = /^available now$/i.test(start)
  element.dataset.start = start
  element.classList.toggle('countdown', !!duration)
  element.classList.toggle('compact', duration?.length > 7)
  element.classList.toggle('available', available)
  element.querySelector('span').textContent = duration
    ? 'Starts in'
    : available
      ? 'Status'
      : 'Start time'
  element.querySelector('strong').textContent = duration || start
  element.querySelector('small').textContent = countdown?.local ? '(' + countdown.local + ')' : ''
}

// Shadow content shares the row's grid with the original CMG actions.
function matchBriefing(fields) {
  const host = document.createElement('div')
  host.dataset.tvBrief = ''
  const root = host.attachShadow({ mode: 'open' })
  const css = new CSSStyleSheet()
  css.replaceSync(briefingCSS)
  root.adoptedStyleSheets = [css]
  root.innerHTML = `
    <header class="identity" aria-label="Match details">
      <div class="competition"><span class="game"></span><span class="ladder"></span></div>
      <h2></h2>
      <div class="format">
        <span class="size"></span><span class="series"></span>
        <span class="region"></span><span class="support"></span>
      </div>
    </header>
    <div class="entry">
      <div class="cost"><span></span> <strong></strong></div>
      <div class="start"><span></span> <div class="when"><strong></strong> <small title="Estimated start in your local time"></small></div></div>
    </div>
    <section class="rules">
      <h3>Match rules</h3>
      <div class="topics">
        <div class="eligibility">
          <h4>Who can play</h4>
          <dl>
            <div class="platform"><dt>Platform</dt><dd></dd></div>
            <div class="skill"><dt>Skill level</dt><dd></dd></div>
          </dl>
        </div>
        <div class="gameplay"><h4>Gameplay</h4><dl></dl></div>
        <dl class="additional"></dl>
      </div>
    </section>`
  const set = (selector, text) => {
    root.querySelector(selector).textContent = text
  }
  const xp = currentListing.kind === 'xp'
  set('.game', currentListing.name)
  set('.ladder', xp ? 'XP Matches' : 'Cash Matches')
  const title = root.querySelector('h2')
  if (/^search (and|&) destroy$/i.test(fields.mode)) {
    title.setAttribute('aria-label', fields.mode)
    title.innerHTML = 'Search <span>&amp;</span> Destroy'
  } else {
    title.textContent = fields.mode
    if (fields.mode.length > 28) title.classList.add('long')
  }
  set('.size', fields.size)
  const count = Number(fields.size.split(/v/i)[0])
  root.querySelector('.size').title = count === 1 ? 'Singles match' : count + ' players per team'
  set('.series', fields.series)
  set(
    '.region',
    { NA: 'North America', EU: 'Europe', WORLDWIDE: 'Worldwide' }[fields.region] || fields.region,
  )
  set('.cost span', xp ? 'Entry' : 'Entry fee')
  set('.cost strong', xp ? 'Free' : fields.entry)
  const cost = root.querySelector('.cost')
  if (xp) cost.classList.add('free')
  else {
    cost.title = 'CMG handles payment.'
    if (fields.entry.length > 6) cost.classList.add('long')
  }
  setBriefingStart(root.querySelector('.start'), fields)
  set('.support', fields.support)
  set('.platform dd', currentListing.platform)
  set('.skill dd', fields.skill)
  return host
}
