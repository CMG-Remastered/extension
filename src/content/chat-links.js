// CMG's URLParser owns the link and its text. Add controls alongside it so
// copying the message or following the link still uses the original URL.
function tvChatLinks() {
  const cards = new Map()
  const codes = tvChatCodes()
  const auto = tvChatAuto(cards)
  const names = tvChatNames()
  let serial = 0
  const selector =
    '#chat-component :is(.chat-message-content-message,.chat-message-content-translation) a[href],#chat-component .chat-message-content > a[href],#chat-component .chat-message-content > .tv-chat-preview > a[href]'
  const cmg = /^https:\/\/(?:www\.)?checkmategaming\.com$/
  // CMG's URLParser drops www. from href, while the message still contains it.
  // Compare literal paths before normalizing the two known host spellings.
  const displayed = value => value.replace(/^(?:https?:\/\/)?(?:www\.)?/i, '')
  const humanize = value =>
    value
      .split('-')
      .filter(Boolean)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  function identify(a) {
    if (!cmg.test(location.origin) || a.querySelector(':not(span,wbr,b,strong,em,i)')) return
    const raw = a.getAttribute('href')
    if (!raw || raw.length > 480 || a.protocol !== 'https:') return
    const url = a.href
    const path = raw.startsWith(a.origin + '/') ? raw.slice(a.origin.length) : raw
    if (!path.startsWith('/') || url !== a.origin + path) return
    const text = a.textContent.trim().replaceAll('\u200b', '')
    if (text !== raw && displayed(text) !== displayed(url)) return
    const link = (type, caption, name) => ({
      url,
      type,
      caption,
      name,
      label: caption + ' · ' + name,
    })
    // Recognize only direct video/channel paths. No embeds, trackers, remote
    // thumbnails or background lookups, even if a room fills with links.
    if (/^https:\/\/(?:www\.)?twitch\.tv$/.test(a.origin)) {
      const channel = path.match(/^\/([a-z0-9_]{3,25})\/?$/i)
      if (channel) return link('video', 'Twitch.tv', channel[1])
    }
    const video =
      (/^https:\/\/(?:www\.)?youtube\.com$/.test(a.origin) &&
        path.match(/^\/watch\?v=([\w-]{11})$/)) ||
      (a.origin === 'https://youtu.be' && path.match(/^\/([\w-]{11})$/))
    if (video) return link('video', a.hostname.replace(/^www\./, ''), 'Video · ' + video[1])
    if (!cmg.test(a.origin)) return
    // Keep the shared URL intact, but request the default language for stat labels.
    const canonical = path.replace(/^\/[a-z]{2}\//, '/')
    const route = canonical.match(/^\/(team|profile)\/([1-9]\d{0,15})(?:\/([\w.-]{1,80}))?\/?$/)
    if (route) {
      const [, type, id, slug] = route
      const kind = type === 'team' ? 'Team' : 'Player'
      const name = slug || '#' + id
      return {
        url,
        type,
        id,
        kind,
        name,
        label: kind + ' · ' + name,
        caption: 'CMG ' + kind,
        stats: location.origin + canonical,
      }
    }
    const ladder = path.match(/^\/matches-ladder-(\d+)-match-view-(\d+)\/?$/)
    if (ladder) return link('match', 'CMG Ladder ' + ladder[1], 'Match #' + ladder[2])
    const room = path.match(/^\/cmg-arena\/matches\/([a-z0-9-]{6,64})\/?$/i)
    if (room) return link('match', 'CMG Arena', 'Match · ' + room[1].slice(0, 8))
    const event = canonical.match(
      /^\/tournament\/[\w-]+\/([\w-]+)\/([\w-]+)-(\d+)\/?(#(?:info|rules|brackets?|free-agents|teams|admins))?$/,
    )
    if (event) {
      const section = event[4] ? humanize(event[4].slice(1)) : 'Tournament'
      return {
        ...link(
          'event',
          'CMG ' + section + '  ·  #' + event[3],
          humanize(event[2]) || humanize(event[1]),
        ),
        kind: 'Tournament',
        id: event[3],
        stats: location.origin + canonical.split('#')[0],
      }
    }
    if (/^\/store\/?$/.test(path)) return link('store', 'CheckMate Gaming', 'Store')
  }

  // Only a complete, labeled two-way record supports a win percentage.
  function winRate(value) {
    const pair = value.match(/^([\d,]+)\s*W\s*[-–—]\s*([\d,]+)\s*L$/i)
    if (!pair) return
    const totals = pair.slice(1)
    if (!totals.every(n => /^(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2})$/.test(n))) return
    const [wins, losses] = totals.map(n => Number(n.replaceAll(',', '')))
    if (wins + losses) return Number(((100 * wins) / (wins + losses)).toFixed(1)) + '%'
  }

  function summary(html, { type, id }) {
    // Inert template contents never enter the page, even for images or frames.
    const template = document.createElement('template')
    template.innerHTML = html
    if (type === 'event') return tvChatTournament(template.content, id)
    const root = template.content.querySelector(
      type === 'team'
        ? '#team-profile-page[data-team-id="' + id + '"]'
        : '#profile-page-container[data-member-id="' + id + '"]',
    )
    const header = root?.querySelector('.profile-header-name')
    const name = Array.from(header?.childNodes || [])
      .find(n => n.nodeType === Node.TEXT_NODE && n.data.trim())
      ?.data.trim()
    if (!name) throw Error('Missing identity')
    const clean = node => node?.textContent.trim().replace(/\s+/g, ' ').slice(0, 90)
    const lines = []
    const game = type === 'team' && clean(root.querySelector('.profile-header-gamertags'))
    if (game) {
      const [title, ...format] = game.split(/\s*\|\s*/)
      lines.push(tvChatGame(title, format.join(' · ')))
    }
    const numbers = document.createElement('span')
    numbers.className = 'tv-chat-numbers'
    const seen = new Set()
    let rate
    for (const stat of root.querySelectorAll('.stat-contents')) {
      const key = clean(stat.querySelector('.stat-header'))
      const value = clean(stat.querySelector('h3'))
      if (!value || !/^(rank|(?:career )?record)$/i.test(key)) continue
      const kind = key.toLowerCase().split(' ').pop()
      if (seen.has(kind)) continue
      seen.add(kind)
      const statLine = document.createElement('span')
      statLine.className = 'tv-chat-' + kind
      const amount = document.createElement('strong')
      amount.textContent =
        kind === 'rank' ? value.replace(/^#?([\d,]+)(?:st|nd|rd|th)?$/i, '#$1') : value
      // Preserve full ranks and records. Switch the entire group to labeled
      // rows when even a wide bubble can't give each value breathing room.
      if (amount.textContent.length > (kind === 'rank' ? 7 : 15)) numbers.dataset.stacked = ''
      const label = document.createElement('span')
      label.textContent = kind === 'record' ? 'Record' : 'Rank'
      statLine.append(label, amount)
      numbers.append(statLine)
      if (kind === 'record') rate = winRate(value)
      if (seen.size === 2) break
    }
    if (rate) {
      const line = document.createElement('span')
      line.className = 'tv-chat-rate'
      const amount = document.createElement('strong')
      amount.textContent = rate
      const label = document.createElement('span')
      label.textContent = 'Win rate'
      line.append(label, amount)
      numbers.append(line)
    }
    if (numbers.childElementCount) lines.push(numbers)
    lines.push(...tvChatDetails(root, type))
    return { name: name.slice(0, 80), lines, photo: tvChatPhoto(root, type, id) }
  }

  // Only fetch a verified CMG image as part of a requested public preview.
  // Never pass remote markup or URLs to a live <img> in the chat.
  async function loadPhoto(details, options) {
    if (!details.photo) return
    if (details.picture) return details.picture
    const url = new URL(details.photo)
    const image = await fetch(location.origin + url.pathname, options)
    const limit = 512 * 1024
    if (
      !image.ok ||
      !/^image\/(jpeg|png|gif)\b/i.test(image.headers.get('content-type')) ||
      Number(image.headers.get('content-length')) > limit
    )
      return
    const picture = await image.blob()
    if (picture.size && picture.size <= limit) return (details.picture = picture)
  }

  function add(a, info) {
    const mark = document.createElement('span')
    mark.className = 'tv-chat-mark'
    mark.setAttribute('aria-hidden', 'true')
    const emblem = tvChatEmblem(info)
    if (emblem) mark.style.setProperty('--tv-emblem', emblem)
    const nameTag = document.createElement('span')
    nameTag.className = 'tv-chat-name'
    nameTag.setAttribute('aria-hidden', 'true')
    const label = document.createElement('span')
    label.className = 'tv-chat-label'
    nameTag.append(label)
    const original = new Map(
      ['target', 'rel', 'aria-label'].map(attr => [attr, a.getAttribute(attr)]),
    )
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.prepend(mark, nameTag)
    function labelLink(name) {
      label.dataset.name = name
      a.setAttribute('aria-label', 'Open ' + name + ' · ' + info.caption + ' in a new tab')
    }
    labelLink(info.name)
    a.dataset.tvChatLink = info.label
    a.dataset.tvChatKind = info.type
    a.dataset.tvChatCaption = info.caption
    a.dataset.tvChatName = info.name
    // Group the original link and the disclosure as independent targets.
    const wrap = document.createElement('span')
    wrap.className = 'tv-chat-preview'
    a.before(wrap)
    wrap.append(a)
    const card = { url: info.url, mark, nameTag, original, wrap, controller: null }
    cards.set(a, card)
    if (!info.stats) return
    const button = document.createElement('button')
    const noun = info.type === 'event' ? 'details' : 'stats'
    button.type = 'button'
    button.className = 'tv-chat-details'
    button.textContent = info.type === 'event' ? 'Details' : 'Stats'
    button.setAttribute('aria-expanded', 'false')
    const status = document.createElement('span')
    status.className = 'tv-chat-stats'
    status.hidden = true
    status.setAttribute('aria-live', 'polite')
    status.id = 'tv-link-details-' + ++serial
    button.setAttribute('aria-controls', status.id)
    card.button = button
    card.status = status
    const current = () =>
      cards.get(a) === card && a.isConnected && a.matches(selector) && identify(a)?.url === info.url
    a.after(button, status)
    function labelButton() {
      button.setAttribute(
        'aria-label',
        (status.hidden ? 'Show ' : 'Hide ') + noun + ' for ' + a.dataset.tvChatName,
      )
      button.title = button.getAttribute('aria-label')
      a.dataset.tvChatCaption =
        status.hidden && card.metric ? info.caption + ' · ' + card.metric : info.caption
    }
    function reveal(roster) {
      if (status.hidden || !button.closest('#chat-component:popover-open')) return
      const viewport = a.closest('.chat-window-messages')?.getBoundingClientRect()
      const action = (roster?.firstChild || button).getBoundingClientRect()
      if (!viewport || action.bottom <= viewport.top || action.top >= viewport.bottom) return
      // Leave room for both scroll margins when the expanded roster and
      // its stats would otherwise land flush against the conversation edge.
      const target = roster?.open && wrap.offsetHeight + 30 > viewport.height ? roster : wrap
      target.scrollIntoView({
        block: target.offsetHeight > viewport.height ? 'start' : 'nearest',
        inline: 'nearest',
        behavior: 'instant',
      })
    }
    function expand(open) {
      status.hidden = !open
      button.setAttribute('aria-expanded', String(open))
      labelButton()
      if (!open) {
        status.querySelector('.tv-chat-roster[open]')?.removeAttribute('open')
        return
      }
      if (!card.loaded) {
        status.textContent = 'Loading ' + noun + '…'
        card.load(false)
      }
      reveal()
    }
    labelButton()
    button.onclick = event => {
      if (event.isTrusted) expand(status.hidden)
    }
    wrap.onkeydown = event => {
      if (event.key !== 'Escape' || status.hidden) return
      event.preventDefault()
      event.stopPropagation()
      const roster = event.target.closest('.tv-chat-roster[open]')
      if (roster) {
        roster.open = false
        roster.firstChild.focus({ preventScroll: true })
        return
      }
      expand(false)
      button.focus({ preventScroll: true })
    }
    card.load = async automatic => {
      if (card.controller || !current() || card.loaded || (automatic && card.started)) return
      card.started = true
      const controller = new AbortController()
      card.controller = controller
      status.setAttribute('aria-busy', 'true')
      const timer = setTimeout(() => controller.abort(), 10000)
      let response
      try {
        const key = info.type + ':' + info.id
        let details = automatic && auto.cached(key)
        const options = {
          mode: 'same-origin',
          credentials: 'omit',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          signal: controller.signal,
        }
        if (!details) {
          response = await fetch(info.stats, options)
          if (!response.ok || !/^text\/html\b/i.test(response.headers.get('content-type')))
            throw Error('Unavailable')
          details = summary(await response.text(), info)
        }
        if (!current() || (automatic && status.hidden && !auto.visible(a))) return
        if (automatic && !controller.signal.aborted) auto.remember(key, details)
        const { name, lines } = details
        a.dataset.tvChatLink = info.kind + ' · ' + name
        a.dataset.tvChatName = name
        labelLink(name)
        // Keep player and team records inside Stats, including after an
        // automatic preview. The compact identity stays the same height.
        status.replaceChildren(
          ...(lines.length ? lines.map(line => line.cloneNode(true)) : ['No public ' + noun]),
        )
        const roster = status.querySelector('.tv-chat-roster')
        if (roster) roster.ontoggle = () => reveal(roster)
        card.metric = status.querySelector('.tv-chat-entry strong')?.textContent
        card.loaded = true
        labelButton()
        reveal()
        status.removeAttribute('aria-busy')
        auto.refresh()
        if (details.photo) {
          // A missing, invalid or blocked photo never replaces working stats.
          try {
            const photo = await loadPhoto(details, options)
            if (!photo || !current() || controller.signal.aborted) return
            const img = new Image()
            card.photo = URL.createObjectURL(photo)
            img.src = card.photo
            await img.decode()
            if (!current() || controller.signal.aborted) return
            mark.style.setProperty('--tv-photo', 'url("' + card.photo + '")')
            mark.classList.add('has-photo')
            auto.refresh()
          } catch {
            /* Keep the local emblem. */
          }
        }
      } catch {
        if (!current() || status.hidden) return
        const retryable =
          !response ||
          controller.signal.aborted ||
          response.status >= 500 ||
          response.status === 408
        if (!retryable) {
          status.textContent =
            info.type === 'event'
              ? 'Details unavailable. Open the tournament link above.'
              : 'Stats unavailable. Open the ' +
                (info.type === 'team' ? 'team' : 'profile') +
                ' link above.'
          card.loaded = true
          return
        }
        status.textContent = controller.signal.aborted
          ? 'Request timed out.'
          : 'Couldn’t load ' + noun + '.'
        const retry = document.createElement('button')
        retry.type = 'button'
        retry.textContent = 'Retry'
        retry.setAttribute('aria-label', 'Retry ' + noun + ' for ' + info.label)
        retry.onclick = event => {
          if (!event.isTrusted) return
          button.focus({ preventScroll: true })
          expand(true)
        }
        status.append(retry)
      } finally {
        clearTimeout(timer)
        status.removeAttribute('aria-busy')
        card.controller = null
      }
    }
  }

  function remove(a, card) {
    card.controller?.abort()
    if (card.photo) URL.revokeObjectURL(card.photo)
    for (const [attr, value] of card.original) {
      if (value === null) a.removeAttribute(attr)
      else a.setAttribute(attr, value)
    }
    card.mark.remove()
    card.nameTag.remove()
    card.button?.remove()
    card.status?.remove()
    card.wrap.replaceWith(...card.wrap.childNodes)
    delete a.dataset.tvChatLink
    delete a.dataset.tvChatKind
    delete a.dataset.tvChatCaption
    delete a.dataset.tvChatName
    cards.delete(a)
  }
  return {
    sync() {
      for (const [a, card] of cards) {
        if (
          !a.isConnected ||
          !a.matches(selector) ||
          identify(a)?.url !== card.url ||
          a.parentNode !== card.wrap ||
          a.firstChild !== card.mark ||
          card.mark.nextSibling !== card.nameTag ||
          (card.button &&
            (a.nextSibling !== card.button || card.button.nextSibling !== card.status))
        )
          remove(a, card)
      }
      const chat = document.getElementById('chat-component')
      names.sync(chat)
      codes.sync(chat)
      if (!chat) return auto.stop()
      for (const a of chat.querySelectorAll(selector)) {
        if (cards.has(a) || a.closest('.tv-chat-stats')) continue
        const info = identify(a)
        if (info) add(a, info)
      }
      auto.sync()
    },
    stop() {
      names.sync(null)
      auto.stop()
      codes.stop()
      for (const [a, card] of cards) remove(a, card)
    },
  }
}

// Give clipped names the link's own space. No duplicate text or floating
// layer over the adjacent player, original URL or disclosure button.
function tvChatNames() {
  let panel, events, active, timer
  function close() {
    clearTimeout(timer)
    active?.removeAttribute('data-reveal')
    active = null
  }
  function show(event) {
    const link = event.target.closest('a')
    if (!link || link.contains(event.relatedTarget) || event.pointerType === 'touch') return
    const label = link.querySelector('.tv-chat-label')
    if (!label) return
    close()
    if (label.scrollWidth <= label.clientWidth) return
    active = label
    const reveal = () => label.setAttribute('data-reveal', '')
    if (event.type === 'focusin') reveal()
    else timer = setTimeout(reveal, 180)
  }
  function leave(event) {
    const link = active?.closest('a')
    if (link?.contains(event.target) && !link.contains(event.relatedTarget)) close()
  }
  return {
    sync(chat) {
      if (active && (!active.isConnected || !active.getClientRects().length)) close()
      if (chat === panel) return
      close()
      events?.abort()
      panel = chat
      if (!panel) return
      events = new AbortController()
      const listen = (name, handler) =>
        panel.addEventListener(name, handler, { capture: true, signal: events.signal })
      listen('pointerover', show)
      listen('pointerout', leave)
      listen('focusin', show)
      listen('focusout', leave)
      listen('scroll', close)
      listen('pointerdown', close)
      listen('beforetoggle', close)
      listen('keydown', event => {
        if (active && event.key === 'Escape') {
          close()
          event.stopPropagation()
          event.preventDefault()
        }
      })
    },
  }
}

// Every correction belongs to its own sender and message. Never infer which
// code is current, or read a code out of a translation, link or system event.
function tvChatCodes() {
  const controls = new Map()
  const selector =
    '.chat-message > .chat-message-content:is(.message-team-mine,.message-team-others):not(.message-agent) > .chat-message-content-message'
  function thread(chat) {
    if (!chat) return
    const windows = chat.querySelectorAll('.chat-window:not(.chat-panel-closed)')
    if (windows.length !== 1) return
    const active = chat.querySelectorAll('.active-chat-list-item')
    // CMG reuses chat-preview-match for private messages.
    if (active.length) {
      if (
        active.length !== 1 ||
        !active[0].matches('.chat-preview-match:not(.chat-private-item,.chat-direct-message-item)')
      )
        return
    } else if (!windows[0].querySelector('.escalate-buttons-block .escalate-button')) return
    return windows[0].querySelector('.chat-window-messages-wrapper')
  }
  function read(body) {
    const child = body.firstElementChild
    if (
      child &&
      (body.childElementCount !== 1 ||
        child.tagName !== 'SPAN' ||
        child.childElementCount ||
        child.hidden)
    )
      return
    const text = body.textContent.trim()
    // Avoid treating ordinary words, scores, handles and IDs as codes.
    if (/^[A-Z0-9]{5,6}$/.test(text) && /[A-Z]/.test(text) && /\d/.test(text)) return text
    return /^(?:(?:lobby|game|match) )?code\s*:\s*([a-z0-9]{5,8})$/i.exec(text)?.[1]
  }
  function remove(body, entry) {
    clearTimeout(entry.timer)
    entry.button.onclick = null
    entry.button.remove()
    controls.delete(body)
  }
  function add(body, code) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'tv-chat-copy'
    button.setAttribute('aria-label', 'Copy code ' + code)
    button.innerHTML =
      '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">' +
      '<g><rect x="7" y="7" width="10.5" height="11" rx="2"/><path d="M4 13a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2"/></g>' +
      '<path d="M3 10l4.5 4.5L17 5" pathLength="1"/></svg><span role="status">Copy</span>'
    const label = button.lastElementChild
    const entry = { button, code }
    controls.set(body, entry)
    body.after(button)
    const current = () =>
      controls.get(body) === entry &&
      body.nextSibling === button &&
      thread(document.getElementById('chat-component'))?.contains(body) &&
      body.matches(selector) &&
      read(body) === code
    button.onclick = async event => {
      event.stopPropagation()
      if (!event.isTrusted || entry.busy || !current()) return
      clearTimeout(entry.timer)
      entry.busy = true
      button.removeAttribute('data-copied')
      label.textContent = 'Copy'
      let success = false
      try {
        await navigator.clipboard.writeText(code)
        success = true
      } catch {
        /* Manual selection remains available. */
      }
      entry.busy = false
      if (!current()) return
      button.toggleAttribute('data-copied', success)
      label.textContent = success ? 'Copied' : 'Copy failed'
      entry.timer = setTimeout(() => {
        button.removeAttribute('data-copied')
        label.textContent = 'Copy'
      }, 2200)
    }
  }
  return {
    sync(chat) {
      const messages = thread(chat)
      for (const [body, entry] of controls) {
        if (
          !messages?.contains(body) ||
          !body.matches(selector) ||
          body.nextSibling !== entry.button ||
          read(body) !== entry.code
        )
          remove(body, entry)
      }
      for (const body of messages?.querySelectorAll(selector) || []) {
        if (controls.has(body)) continue
        const code = read(body)
        if (code) add(body, code)
      }
    },
    stop() {
      for (const [body, entry] of controls) remove(body, entry)
    },
  }
}
