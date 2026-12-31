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
  exit.textContent = '×'
  const events = new AbortController()
  const destination = accept.closest('a[href]')?.href
  const back = document.createElement('button')
  back.type = 'button'
  back.dataset.tvBack = ''
  back.textContent = '←   Back to matches'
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
  const details = sheet.shadowRoot.querySelector('dl')
  const countdown = sheet.shadowRoot.querySelector('.start')
  const overview = details.parentElement
  const baseCount = details.childElementCount
  let previousTooltip
  function refresh(matches) {
    const start = matches.get(fields.id)?.fields.start
    if (start && countdown.textContent !== start) countdown.textContent = start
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
    while (details.childElementCount > baseCount) details.lastElementChild.remove()
    for (const note of overview.querySelectorAll('p')) note.remove()
    let complete = !info.querySelector(
      'a,button,input,select,textarea,[role=button],img,svg,[tabindex]',
    )
    for (const rule of tooltip.childNodes) {
      if (rule.nodeType === Node.COMMENT_NODE) continue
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
          details.before(note)
        }
        continue
      }
      const pair = details.appendChild(document.createElement('div'))
      pair.appendChild(document.createElement('dt')).textContent = value.slice(0, split).trim()
      pair.appendChild(document.createElement('dd')).textContent = value.slice(split + 1).trim()
    }
    info.toggleAttribute('data-tv-summarized', complete && details.childElementCount > baseCount)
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
    back.remove()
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
  shell.dataset.tvBehind = ''
  if (!shell.open) shell.show()
  // The backdrop already catches pointer events. Changing inert on a
  // cross-process frame can swallow the first click after Escape in Brave.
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
  row.append(sheet, exit, back)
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
        const items = [...row.querySelectorAll(controls)].filter(
          el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length,
        )
        if (
          (event.shiftKey && event.target === items[0]) ||
          (!event.shiftKey && event.target === items.at(-1))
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
      if (
        !row.contains(event.target) ||
        event.target === back ||
        event.target === exit ||
        !valid(snapshot())
      ) {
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

// Match the original openMatchListingDetails structure. Grid items share the
// row's layout with CMG's native actions without moving those controls.
function matchBriefing(fields) {
  const host = document.createElement('div')
  host.dataset.tvBrief = ''
  const root = host.attachShadow({ mode: 'open' })
  const css = new CSSStyleSheet()
  css.replaceSync(briefingCSS)
  root.adoptedStyleSheets = [css]
  root.innerHTML = `
    <style>
      :host{--sans:"TV Instrument",system-ui,sans-serif;--display:"TV Barlow",sans-serif}
      *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
      .modal.listing-match-sheet{display:contents;color:#f3f5ef;font:400 16px/1.5 var(--sans);text-align:left}
      .dialog-header{grid-area:heading;display:flex;align-items:center}
      .listing-match-identity{grid-area:hero}
      .listing-briefing-rules :is(dd,dt){overflow-wrap:anywhere}
      .listing-briefing-rules{grid-area:rules;margin:28px var(--pad) 0}
      .listing-briefing-entry{grid-area:team;margin:28px var(--pad) 0 0}
      .entry-team-summary>*{display:block}
      .match-rules-overview dl{display:grid}
      .match-rules-overview p{margin:10px 0;overflow-wrap:anywhere}
      .match-rules-overview a{display:inline-block;padding:12px 0;color:inherit;text-underline-offset:4px;overflow-wrap:anywhere;max-width:100%}
      .match-rules-overview a:focus-visible{outline:2px solid var(--tv-focus);outline-offset:2px}
      .match-rules-overview h3{display:flex;justify-content:space-between}
      .match-rules-overview small{color:#b5b9b1}
      .match-support-channel{display:flex;align-items:center;gap:8px}
      /* The site's light selectors cannot cross the briefing's shadow root. */
      :host-context(html[data-tv-theme=light]) .modal.listing-match-sheet {
        color:var(--tv-ink);
        & > .dialog-header{background:var(--tv-panel)!important;border-color:var(--tv-line)}
        & > .dialog-header h2{color:var(--tv-ink)}
        & > .dialog-header h2::before{filter:brightness(.16)}
        & .listing-match-identity{background:var(--tv-soft);border-color:var(--tv-line)}
        & .listing-match-identity::before{opacity:.12}
        & :is(.listing-match-context h3,.listing-match-size,.listing-entry-value){color:var(--tv-ink)}
        & :is(.eyebrow,.listing-match-ladder,.listing-match-context p,.listing-entry-label,.listing-entry-unit,
              .match-support-channel,.entry-roster-explanation,.match-rules-overview dt,small){color:var(--tv-muted)}
        & :is(.listing-entry-cost,.listing-briefing-entry,.match-rules-overview dl > div){border-color:var(--tv-line)}
      }
      @media(max-width:700px){
        .modal .listing-briefing-rules{margin-top:16px}
        .modal .listing-briefing-entry{margin:6px var(--pad) 0;padding-top:14px}
        .modal.listing-match-sheet .entry-team-summary--briefing>.eyebrow{margin-bottom:4px}
        .modal.listing-match-sheet .entry-team-summary--briefing>.entry-roster-explanation{margin-top:6px}
        .modal.listing-match-sheet .match-rules-overview>dl>div{padding:8px 0}
        .modal .listing-match-identity{padding:16px 20px;gap:12px}
        .modal.listing-match-sheet .listing-match-context{gap:8px}
        .modal .listing-entry-cost{padding-top:10px}
      }
    </style>
    <div class="modal experience-dialog listing-match-sheet">
      <header class="dialog-header"><h2>Match details</h2></header>
      <div class="listing-match-identity">
        <header class="listing-match-context">
          <span class="eyebrow"><span class="game-name"></span><span class="listing-match-ladder"></span></span>
          <h3></h3>
          <p><strong class="listing-match-size"></strong><span class="region"></span><span class="series"></span></p>
        </header>
        <div class="listing-entry-cost">
          <div><span class="listing-entry-label"></span><strong class="listing-entry-value"></strong><span class="listing-entry-unit"></span></div>
          <span class="match-support-channel"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 4h16v13H9l-5 4zM8 9h8M8 12h5"/></svg><span></span></span>
        </div>
      </div>
      <section class="listing-briefing-rules"><div class="match-rules-overview">
        <h3>Match rules</h3>
        <dl><div><dt>Platform</dt><dd class="platform"></dd></div>
          <div><dt>Skill level</dt><dd class="skill"></dd></div>
          <div><dt>Series</dt><dd class="format"></dd></div>
          <div><dt>Start time</dt><dd class="start"></dd></div></dl>
      </div></section>
      <aside class="listing-briefing-entry"><div class="entry-team-summary entry-team-summary--briefing">
        <span class="eyebrow">Your lineup</span><strong></strong>
        <p class="entry-roster-explanation"></p>
      </div></aside>
    </div>`
  const set = (selector, text) => {
    root.querySelector(selector).textContent = text
  }
  const xp = fields.entry === 'XP'
  set('.game-name', currentListing.name)
  set('.platform', currentListing.platform)
  set('.listing-match-ladder', xp ? 'XP Matches' : 'Cash Matches')
  set('.listing-match-context h3', fields.mode)
  set('.listing-match-size', fields.size)
  set(
    '.region',
    { NA: 'North America', EU: 'Europe', WORLDWIDE: 'Worldwide' }[fields.region] || fields.region,
  )
  set('.series', fields.series)
  set('.listing-entry-label', xp ? 'Ladder match' : 'Entry')
  set('.listing-entry-value', fields.entry)
  set('.listing-entry-unit', xp ? 'No cash entry' : '')
  set('.match-support-channel span', fields.support)
  set('.skill', fields.skill)
  set('.format', fields.series)
  set('.start', fields.start)
  const count = Number(fields.size.split('v')[0])
  set('.entry-team-summary strong', count === 1 ? 'Singles match' : count + ' players per team')
  set(
    '.entry-roster-explanation',
    xp
      ? 'Check the match rules before accepting.'
      : 'Check the rules and entry fee before accepting. CMG handles payment.',
  )
  return host
}
