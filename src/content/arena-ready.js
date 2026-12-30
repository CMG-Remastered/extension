// The one-shot choice belongs to a real user gesture in this lobby. Only the
// two presentation preferences may come from site storage or another tab.
function tvArenaReady(root) {
  const lobby = '/cmg-arena/call-of-duty-modern-warfare-4'
  const current = () => root.isConnected && location.pathname.replace(/\/$/, '') === lobby
  if (!current()) return
  const key = 'team-view:arena-alerts'
  const selector =
    'dialog.cmg-dialog.standard-dialog.skill-play-dialog[open][aria-labelledby="skill-play-ready-title"]'
  const group = document.createElement('section')
  group.className = 'tv-ready-settings'
  group.setAttribute('aria-label', 'Match ready alerts')
  const control = (
    name,
    label,
    icon,
    detail = '',
  ) => `<button class="tv-ready-switch" type="button" role="switch" aria-checked="false"
      aria-label="${label}" data-ready="${name}" ${detail ? 'aria-describedby="tv-ready-auto tv-ready-note"' : ''}>
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>
    <span><b>${label}</b>${detail ? '<small id="tv-ready-auto" aria-live="off">' + detail + '</small>' : ''}</span>
    <i aria-hidden="true"><svg width="14" height="14" viewBox="0 0 14 14" fill="none"
      stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">
      <path d="m3 7 2.7 2.7L11 4.5"/></svg></i>
  </button>`
  group.innerHTML =
    control(
      'auto',
      'Auto-accept',
      '<path d="M4 10a8 8 0 0 1 13-4l2 2m0-5v5h-5M20 14a8 8 0 0 1-13 4l-2-2m0 5v-5h5"/><path d="m9 11.5 2 2 4-4"/>',
      'Next match only',
    ) +
    '<p id="tv-ready-note" role="status"></p>' +
    control('mute', 'Mute ready sound', '<path d="M3 9h4l5-4v14l-5-4H3zM16.5 9.5l5 5m0-5-5 5"/>') +
    control(
      'title',
      'Tab title alert',
      '<path d="M21 11v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h8M3 10h10"/><circle cx="19" cy="6" r="2.5" fill="currentColor" stroke="none"/>',
    )
  const [auto, mute, title] = group.querySelectorAll('button')
  let activeHint, hintTimer
  function hideHint() {
    clearTimeout(hintTimer)
    if (activeHint?.matches(':popover-open')) activeHint.hidePopover()
    activeHint = null
  }
  function explain(button, message) {
    const hint = document.createElement('span')
    hint.className = 'tv-ready-hint'
    hint.id = 'tv-ready-hint-' + button.dataset.ready
    hint.textContent = message
    const description = button.getAttribute('aria-describedby')
    button.setAttribute('aria-describedby', [description, hint.id].filter(Boolean).join(' '))
    // Touch users should be able to read the explanation before switching anything on.
    if (matchMedia('(hover: none)').matches || !CSS.supports('position-area: bottom')) {
      button.querySelector('span').append(hint)
      return
    }
    button.style.anchorName = '--' + hint.id
    hint.style.positionAnchor = '--' + hint.id
    hint.popover = 'manual'
    hint.setAttribute('role', 'tooltip')
    group.append(hint)
    function show(delay) {
      hideHint()
      activeHint = hint
      hintTimer = setTimeout(() => {
        if (button.isConnected && hint.isConnected && current()) hint.showPopover()
      }, delay)
    }
    button.onpointerenter = event => {
      if (event.pointerType !== 'touch') show(350)
    }
    button.onfocus = () => {
      if (button.matches(':focus-visible')) show(0)
    }
    button.onblur = button.onpointerdown = hideHint
    // Allow the pointer to cross the small gap and rest on the explanation.
    button.onpointerleave = hint.onpointerleave = () => {
      if (activeHint !== hint || button.matches(':focus-visible')) return
      clearTimeout(hintTimer)
      hintTimer = setTimeout(hideHint, 150)
    }
    hint.onpointerenter = () => clearTimeout(hintTimer)
  }
  explain(auto, 'Accepts one match in this tab. Expires after 10 minutes or when you cancel.')
  explain(mute, 'Silences only the match-ready chime.')
  explain(title, 'Adds “Match ready” to the start of this browser tab’s title.')
  const detail = auto.querySelector('small').firstChild
  const status = group.querySelector('p')
  const checked = button => button.getAttribute('aria-checked') === 'true'
  const set = (button, on) => button.setAttribute('aria-checked', String(on))
  let tick
  let originalTitle,
    held,
    request,
    expires,
    timer,
    searching = false,
    handled = '',
    closed = false
  const observer = new MutationObserver(changes => {
    if (
      changes.some(
        c =>
          c.target.matches?.(selector + ',.skill-play-ready-accept') ||
          c.target.tagName === 'DIALOG' ||
          (c.type === 'childList' &&
            [...c.addedNodes, ...c.removedNodes].some(
              n =>
                n.nodeType === 1 &&
                (n.matches('dialog,.skill-play-ready-accept') ||
                  n.querySelector('dialog,.skill-play-ready-accept')),
            )),
      )
    )
      update()
  })
  function watch() {
    observer.disconnect()
    if (!closed && (held || checked(title)))
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['open', 'disabled', 'aria-disabled'],
      })
  }
  function announce(show) {
    if (show && originalTitle === undefined) {
      originalTitle = document.title
      document.title = 'Match ready · ' + originalTitle
    } else if (!show && originalTitle !== undefined) {
      if (document.title === 'Match ready · ' + originalTitle) document.title = originalTitle
      originalTitle = undefined
    }
  }
  // The existing ten-minute deadline governs acceptance even in a background tab.
  // Refresh only the visible label and keep the live region for one-off feedback.
  function showTime() {
    clearTimeout(tick)
    if (!held || document.hidden) return
    const remaining = expires - Date.now()
    if (remaining <= 0) return disarm('Auto-accept expired. Confirm manually.')
    const seconds = Math.ceil(remaining / 1000)
    detail.data =
      Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') + ' remaining'
    tick = setTimeout(showTime, remaining % 1000 || 1000)
  }
  function disarm(message = '') {
    request = null
    clearTimeout(timer)
    clearTimeout(tick)
    if (held) detail.data = 'Next match only'
    held?.()
    held = null
    searching = false
    set(auto, false)
    status.textContent = message
    watch()
  }
  function arm() {
    if (!navigator.locks || document.querySelector(selector) || !current()) return
    const ticket = (request = {})
    navigator.locks
      .request('cmg-remastered:next-ready', { ifAvailable: true }, lock => {
        if (request !== ticket || closed || !current()) return
        if (!lock) return disarm('Auto-accept is already on in another Arena tab.')
        if (document.querySelector(selector))
          return disarm('A match is already ready. Confirm it manually.')
        return new Promise(release => {
          held = release
          expires = Date.now() + 600000
          timer = setTimeout(() => disarm('Auto-accept expired. Confirm manually.'), 600000)
          set(auto, true)
          status.textContent = ''
          showTime()
          watch()
          attach()
        })
      })
      .catch(() => {
        if (request === ticket) disarm('Unable to reserve this tab. Confirm manually.')
      })
  }
  function activeButton(dialog) {
    if (
      !current() ||
      !dialog?.matches(':modal') ||
      !/^skill-play-ready-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(dialog.id)
    )
      return
    const content = dialog.querySelector(':scope > .popup-container > .ready-dialog-content')
    if (
      !content ||
      !dialog.querySelector('#skill-play-ready-title') ||
      !/\bmodern warfare 4\b/i.test(content.querySelector('.ready-match__game')?.textContent || '')
    )
      return
    const button = dialog.querySelector(
      ':scope > .popup-container > .dialog-actions > button.skill-play-ready-accept[type=button]:enabled',
    )
    if (
      button &&
      !button.closest('[hidden],[inert],[aria-disabled=true],[aria-busy=true]') &&
      button.checkVisibility({ visibilityProperty: true }) &&
      button.getClientRects().length
    )
      return button
  }
  function update() {
    const dialogs = document.querySelectorAll(selector)
    const dialog = dialogs.length === 1 && dialogs[0]
    const button = dialog && activeButton(dialog)
    announce(checked(title) && !!button && dialog.id !== handled)
    if (!held || !dialogs.length) return
    // Spend the choice before firing the original control. A failed response,
    // a duplicate mount or a different kind of prompt must never cause a retry.
    if (
      !button ||
      dialog.id === handled ||
      !searching ||
      Date.now() >= expires ||
      !group.isConnected ||
      !auto.isConnected ||
      !document.documentElement.matches('[data-tv-view=native]') ||
      document.querySelector('dialog:modal:not([aria-labelledby=skill-play-ready-title])')
    ) {
      disarm('Auto-accept is off. Check the match manually.')
      return
    }
    handled = dialog.id
    disarm('Sent your acceptance. Check the match if the prompt stays open.')
    announce(false)
    button.click()
  }
  function attach() {
    const panel = root.querySelector('.queue-panel')
    // Vue mounts the empty panel before it knows whether this member can play.
    // Avoid moving the stats below the fold or arming from a skeleton screen.
    if (
      !panel?.querySelector('#skill-play-join-queue,.progress-ring__time') ||
      panel.querySelector('.skill-play-sign-in') ||
      !current()
    ) {
      hideHint()
      if (held || request) disarm()
      group.remove()
      auto.remove()
      return
    }
    // Keep a single switch in the tab order immediately before CMG's own button.
    // Vue may replace that button or briefly leave only the search timer.
    const action = panel.querySelector('#skill-play-join-queue')
    if (action?.parentElement === panel || action?.parentElement.matches('.queue-panel__body')) {
      if (action.previousElementSibling !== auto) action.before(auto)
    } else if (auto.parentElement !== panel) panel.append(auto)
    if (panel.nextElementSibling !== group) panel.after(group)
    if (!held) return
    if (panel.querySelector('.progress-ring__time,#skill-play-join-queue.button--outline'))
      searching = true
    else if (
      searching &&
      panel.querySelector('#skill-play-join-queue.button--green') &&
      !document.querySelector(selector)
    )
      disarm()
  }
  function manual(event) {
    const action = event.target.closest?.('button')
    if (!action || !event.isTrusted) return
    if (action.matches('#skill-play-join-queue.button--outline') && (held || request)) disarm()
    if (!action.matches('.skill-play-ready-accept')) return
    const dialog = action.closest(selector)
    if (dialog) {
      handled = dialog.id
      announce(false)
      if (held || request) disarm()
    }
  }
  function shortcut(event) {
    if (event.key === 'Escape') hideHint()
    if (
      !event.isTrusted ||
      event.defaultPrevented ||
      event.isComposing ||
      event.repeat ||
      event.key !== 'Enter' ||
      !event.shiftKey ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey
    )
      return
    const dialog = event.target.closest?.(selector)
    if (
      !dialog ||
      event.target.matches('input,textarea,select,[contenteditable]') ||
      dialog.id === handled
    )
      return
    const button = activeButton(dialog)
    if (!button || event.target !== button) return
    event.preventDefault()
    handled = dialog.id
    if (held || request) disarm()
    announce(false)
    button.click()
  }
  function apply() {
    document.documentElement.toggleAttribute('data-tv-mute-ready', checked(mute))
    watch()
    update()
  }
  function restore(event) {
    if (event?.type === 'storage' && event.key !== null && event.key !== key) return
    let saved
    try {
      saved = JSON.parse(localStorage.getItem(key))
    } catch {}
    set(mute, saved?.mute === true)
    set(title, saved?.title === true)
    apply()
  }
  auto.onclick = group.onclick = event => {
    const button = event.target.closest('button[role=switch]')
    if (!event.isTrusted || !button || !current()) return
    if (button === auto) return request ? disarm() : arm()
    set(button, !checked(button))
    try {
      localStorage.setItem(key, JSON.stringify({ mute: checked(mute), title: checked(title) }))
    } catch {
      status.textContent = 'Alert changes apply to this page only.'
    }
    apply()
  }
  function leave() {
    hideHint()
    disarm()
    announce(false)
  }
  auto.disabled = !navigator.locks
  if (auto.disabled) status.textContent = 'Auto-accept is unavailable in this browser.'
  document.addEventListener('visibilitychange', showTime)
  window.addEventListener('storage', restore)
  window.addEventListener('pagehide', leave)
  window.addEventListener('pageshow', restore)
  document.addEventListener('click', manual, true)
  document.addEventListener('keydown', shortcut)
  restore()
  return {
    attach,
    destroy() {
      closed = true
      leave()
      group.remove()
      auto.remove()
      document.removeEventListener('visibilitychange', showTime)
      document.documentElement.removeAttribute('data-tv-mute-ready')
      window.removeEventListener('storage', restore)
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('pageshow', restore)
      document.removeEventListener('click', manual, true)
      document.removeEventListener('keydown', shortcut)
    },
  }
}
