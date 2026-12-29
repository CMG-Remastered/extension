// Only collapse redundant plain text. Any extra condition, link, other mode
// or unfamiliar invitation keeps the complete original title and description.
function tvParseOffer(text, heading) {
  const invite =
    /^Play in our (.+?) (?:@|at)\s*(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap]m) ([a-z]{2,5})[!.]?$/i.exec(
      text,
    )
  if (!invite || (heading && invite[1].toLowerCase() !== heading.toLowerCase())) return
  const match =
    /^(\$[\d,]+(?:\.\d{2})?) GUARANTEED (\d{1,2}v\d{1,2}) (?:\*([^*]{1,70})\* )?(CONSOLE ONLY )?(?:(BLACK OPS (?:I{1,3}|IV|[1-7])|MODERN WARFARE [1-4]|MW[1-4]) )?(?:SND|S&D|SEARCH (?:AND|&) DESTROY) (?:BEST OF |BO ?)(\d+)$/i.exec(
      invite[1],
    )
  const timing = {
    time: invite[2] + ':' + (invite[3] || '00') + ' ' + invite[4].toLowerCase(),
    zone: invite[5].toUpperCase(),
  }
  // Keep unfamiliar titles intact. The chat list can still align their times.
  if (!match) return heading === undefined ? { ...timing, raw: invite[1] } : undefined
  const [, prize, size, skill, consoleOnly, title, series] = match
  const game = title
    ?.toUpperCase()
    .replace('BLACK OPS', 'Black Ops')
    .replace('MODERN WARFARE', 'Modern Warfare')
  return {
    name: size.toLowerCase() + ' Search & Destroy',
    prize,
    ...timing,
    skill: /^(novice(?: amateur)?|amateur|expert)$/i.test(skill)
      ? skill
          .toLowerCase()
          .split(' ')
          .map(word => word[0].toUpperCase() + word.slice(1))
          .join(' / ')
      : skill?.replace(/^no paid golds in\b/i, 'No paid golds in'),
    platform: consoleOnly ? 'Console only' : '',
    format: [game, 'Best of ' + series].filter(Boolean).join(' · '),
  }
}

function tvOfferBrief(heading, copy) {
  if (!heading.textContent.trim() || heading.children.length || copy.children.length) return
  const clean = node => node.textContent.trim().replace(/\s+/g, ' ')
  const offer = tvParseOffer(clean(copy), clean(heading))
  if (!offer) return
  const brief = document.createElement('div')
  brief.className = 'tv-promo-brief'
  function line(type, text) {
    const node = document.createElement(type === 'name' ? 'h2' : 'div')
    node.className = 'tv-promo-' + type
    node.textContent = text
    brief.append(node)
  }
  line('prize', offer.prize + ' guaranteed')
  line('name', offer.name)
  line('start', offer.time + ' ' + offer.zone)
  if (offer.skill) line('skill', offer.skill)
  line('format', [offer.platform, offer.format].filter(Boolean).join(' · '))
  return brief
}

function tvPromotions() {
  const selector =
    '#pop-up-vue .promotional-popup-dialog-container > dialog.cmg-dialog.popup-dialog[open]'
  const active = new Map()
  function reset(dialog) {
    const state = active.get(dialog)
    if (!state) return
    state.observer.disconnect()
    state.brief?.remove()
    dialog.removeAttribute('data-tv-promo')
    active.delete(dialog)
  }
  function render(dialog) {
    reset(dialog)
    if (!dialog.matches(selector) || !dialog.isConnected) return
    const content = dialog.querySelector(':scope > .popup-dialog-content')
    const title = content?.querySelector(':scope > .dialog-title')
    const copy = content?.querySelector(':scope > p')
    const actions = content?.querySelector(':scope > .dialog-actions')
    if (!title || !copy || !actions) return
    const image = dialog.querySelector(':scope > .popup-dialog-image')?.style.backgroundImage
    dialog.dataset.tvPromo =
      image && !/^(none|url\(["']?(?:null|undefined)?["']?\))$/i.test(image) ? 'poster' : 'text'
    const brief = tvOfferBrief(title, copy)
    if (brief) actions.before(brief)
    // Vue can update an open offer in place. Leave its nodes and handlers intact.
    const observer = new MutationObserver(() => render(dialog))
    observer.observe(dialog, { subtree: true, childList: true, characterData: true })
    const poster = dialog.querySelector(':scope > .popup-dialog-image')
    if (poster) observer.observe(poster, { attributes: true, attributeFilter: ['style'] })
    active.set(dialog, { brief, observer })
  }
  function sync() {
    for (const dialog of active.keys())
      if (!dialog.isConnected || !dialog.matches(selector)) reset(dialog)
    for (const dialog of document.querySelectorAll(selector))
      if (!active.has(dialog)) render(dialog)
  }
  // Limit global work to dialog state changes, including a late Vue mount.
  const watcher = new MutationObserver(records => {
    if (
      records.some(
        r =>
          r.type === 'attributes' ||
          r.target.closest?.('#pop-up-vue') ||
          [...r.addedNodes, ...r.removedNodes].some(
            n => n.nodeType === 1 && (n.id === 'pop-up-vue' || n.querySelector('#pop-up-vue')),
          ),
      )
    )
      sync()
  })
  watcher.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['open'],
  })
  sync()
  return () => {
    watcher.disconnect()
    for (const dialog of active.keys()) reset(dialog)
  }
}

// A chat announcement can be a link itself or contain CMG's own link.
// Never split one destination into separate (and misleading) registration links.
function tvChatSchedule(single) {
  const cta = single.querySelector('a')
  if (
    single.querySelectorAll('a').length > 1 ||
    (cta && !/^join now$/i.test(cta.textContent.trim())) ||
    single.querySelector(':not(a,br,b,strong,i,span,p,em,u)')
  )
    return
  const linked = single.matches('a[href]')
  const text = single.textContent.trim().replace(/\s+/g, ' ')
  if (cta && (!/join now$/i.test(text) || linked)) return
  const invite = linked || cta ? text.replace(/\s*join now$/i, '').trim() : text
  const entries = invite.split(/\s*&\s*(?=Play in our )/i).map(line => tvParseOffer(line))
  const first = entries[0]
  if (entries.some(item => !item)) return
  const shared = entries.every(
    item =>
      !item.raw &&
      item.name === first.name &&
      item.format === first.format &&
      item.skill === first.skill,
  )
  const guaranteed = entries.every(item => !!item.prize)
  const samePrize = guaranteed && entries.every(item => item.prize === first.prize)
  const schedule = document.createElement('div')
  schedule.className = 'tv-chat-schedule'
  function add(parent, key, text) {
    const span = document.createElement('span')
    span.className = 'tv-chat-' + key
    span.textContent = text
    parent.append(span)
    return span
  }
  add(
    schedule,
    'event-title',
    shared ? first.name : entries.length === 1 ? 'Tournament' : 'Tournaments',
  )
  if (shared) add(schedule, 'eligibility', [first.skill, first.format].filter(Boolean).join(' · '))
  for (const event of entries) {
    const row = add(schedule, 'event', '')
    const time = add(row, 'time', event.time)
    add(time, 'zone', ' ' + event.zone)
    if (shared && event.platform) add(row, 'platform', event.platform)
    if (event.prize && !samePrize)
      add(row, 'amount', event.prize + (guaranteed ? '' : ' guaranteed'))
    if (!shared)
      add(
        row,
        'description',
        event.raw ||
          [event.name, event.skill, event.platform, event.format].filter(Boolean).join(' · '),
      )
  }
  if (guaranteed)
    add(schedule, 'guarantee', samePrize ? first.prize + ' guaranteed' : 'Guaranteed prizes')
  if (linked)
    add(
      schedule,
      'join',
      /join now$/i.test(text) ? 'Join now' : 'View event' + (entries.length > 1 ? 's' : ''),
    )
  // Preserve CMG's exact text, formatting and CTA node when the panel closes.
  const original = document.createElement('span')
  original.hidden = true
  const nodes = [...single.childNodes]
  const parent = cta?.parentNode,
    next = cta?.nextSibling
  original.append(...nodes)
  single.append(original, schedule)
  if (cta) single.append(cta)
  return () => {
    schedule.remove()
    if (original.parentNode !== single) return
    if (cta?.parentNode === single) {
      const target = parent === single ? original : parent
      target.insertBefore(cta, next?.parentNode === target ? next : null)
    }
    original.replaceWith(...original.childNodes)
  }
}

function tvChatOffers(chat) {
  const active = new Map()
  function restore(item) {
    const { attrs, close, undo } = active.get(item)
    for (const [key, value] of attrs) {
      if (value === null) close.removeAttribute(key)
      else close.setAttribute(key, value)
    }
    undo?.()
    active.delete(item)
  }
  function sync() {
    for (const [item, record] of active) {
      if (
        !chat.contains(item) ||
        !item.contains(record.close) ||
        !item.contains(record.single) ||
        record.single.textContent !== record.text
      )
        restore(item)
    }
    for (const item of chat.querySelectorAll('.chat-header .chat-notification-container > div')) {
      if (active.has(item)) continue
      const single = item.querySelector(':scope > .chat-notification-single')
      const close = item.querySelector(':scope > .chat-notification-close')
      if (!single || !close) continue
      const attrs = ['role', 'aria-label', 'title', 'tabindex'].map(k => [k, close.getAttribute(k)])
      close.setAttribute('role', 'button')
      close.tabIndex = 0
      close.title = 'Dismiss announcement'
      close.setAttribute('aria-label', close.title)
      const undo = tvChatSchedule(single)
      active.set(item, { single, close, attrs, undo, text: single.textContent })
    }
  }
  return {
    sync,
    dispose() {
      for (const item of active.keys()) restore(item)
    },
  }
}
