// Enhance the rendered Vue lobby. All changes to party and queue state still
// go through CMG's original controls and event handlers.
function tvParty(root) {
  const find = selector => root.querySelector(selector)
  const ready = typeof tvArenaReady === 'function' && tvArenaReady(root)
  let input, form, heading
  const playlist = find('.sidebar > .playlist-panel')
  const meta = find('.queue-panel .queue-meta')
  const home = document.createComment('playlist')
  if (playlist && meta && !playlist.querySelector('[v-for]')) {
    playlist.before(home)
    meta.prepend(playlist)
  }

  // The queue's accessible description lives outside the lobby. Expose
  // CMG's own reason here without changing which actions are available.
  const reason = document.createElement('p')
  reason.className = 'tv-queue-reason'
  reason.setAttribute('role', 'status')
  let tip
  const tipObserver = new MutationObserver(syncReason)
  // Vue can mount the tooltip after the controls or replace it independently.
  const tooltipHost = root.closest('#skill-play-game-vue')
  const hostObserver = new MutationObserver(() => {
    if (!tip?.isConnected || document.getElementById('skill-play-queue-tooltip') !== tip)
      syncReason()
  })
  if (tooltipHost) hostObserver.observe(tooltipHost, { childList: true })
  function syncReason() {
    const button = find(
      'button#skill-play-join-queue.button--green:is(:disabled,[aria-disabled=true])',
    )
    const next = button && document.getElementById('skill-play-queue-tooltip')
    if (next !== tip) {
      tipObserver.disconnect()
      tip = next
      if (tip) tipObserver.observe(tip, { subtree: true, childList: true, characterData: true })
    }
    const text = tip?.textContent.trim().replace(/\s+/g, ' ') || ''
    if (
      !text ||
      text.includes('<%') ||
      /^(?:Start searching for a match|Cancel the current search)\.?$/i.test(text)
    ) {
      reason.remove()
      return
    }
    if (reason.textContent !== text) reason.textContent = text
    if (button.nextElementSibling !== reason) button.after(reason)
  }

  const edit = document.createElement('button')
  edit.type = 'button'
  edit.className = 'tv-preferences'
  edit.setAttribute('aria-controls', 'skill-play-region skill-play-platform')
  edit.setAttribute('aria-expanded', 'false')
  edit.onclick = () =>
    edit.setAttribute('aria-expanded', String(edit.getAttribute('aria-expanded') !== 'true'))
  function preferences() {
    const region = meta?.querySelector('#skill-play-region select:enabled')
    const platform = meta?.querySelector('#skill-play-platform select:enabled')
    if (!region?.value || !platform?.value || !meta.closest('.paused')) {
      edit.remove()
      return
    }
    const summary = region.selectedOptions[0].text + ' \u00b7 ' + platform.selectedOptions[0].text
    if (edit.textContent !== summary) edit.textContent = summary
    if (!meta.contains(edit)) meta.append(edit)
  }
  meta?.addEventListener('change', preferences)

  const toggle = document.createElement('button')
  toggle.type = 'button'
  toggle.className = 'tv-party-invite'
  toggle.setAttribute('aria-label', 'Invite to party')
  const suffix = document.createElement('span')
  suffix.textContent = ' to party'
  toggle.append('Invite', suffix)
  toggle.setAttribute('aria-controls', 'skill-play-invite-controls')
  function expand(open) {
    toggle.setAttribute('aria-expanded', String(open))
    form.toggleAttribute('data-tv-collapsed', !open)
  }
  function show() {
    expand(true)
    input.focus()
  }
  function invalid() {
    expand(true)
  }
  // CMG replaces the invite form and team header on role/queue changes.
  // Rebind the controls to the new nodes without resetting a live draft.
  function bindInvite() {
    const field = find('.invite-panel #skill-play-username:not([v-model])')
    const owner = field?.closest('form')
    const title = find('.roster-side--team .roster-heading')
    if (
      input === field &&
      form === owner &&
      heading === title &&
      (!form || !title || title.contains(toggle))
    )
      return
    const expanded = form && !form.hasAttribute('data-tv-collapsed')
    form?.removeEventListener('invalid', invalid, true)
    form?.removeAttribute('data-tv-collapsed')
    heading?.querySelector('h2')?.removeAttribute('data-tv-seats')
    toggle.remove()
    input = field
    form = owner
    heading = title
    if (heading && form) {
      heading.append(toggle)
      expand(!!(expanded || input.value || form.contains(document.activeElement)))
      form.addEventListener('invalid', invalid, true)
    }
  }
  toggle.onclick = () => (form.hasAttribute('data-tv-collapsed') ? show() : expand(false))

  // Use only a complete Arena record. Vue can replace the numbers separately,
  // and the guest lobby has dashes in all three cells.
  function syncRecord(clear = false) {
    const panel = find('.sidebar > .stats-panel')
    const heading = panel?.querySelector(':scope > h2')
    if (!heading) return
    const row = panel.querySelector(
      ':scope > .stats-row:not(.stats-row--single-column,.stats-row--two-columns,.stats-row--streaks)',
    )
    const cells = row?.querySelectorAll(':scope > div > strong')
    let games = '',
      split = ''
    if (!clear && cells?.length === 3) {
      const [wins, losses, rate] = Array.from(cells, cell => cell.textContent.trim())
      const count = text =>
        /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text) ? Number(text.replaceAll(',', '')) : NaN
      const won = count(wins),
        total = won + count(losses)
      const percent = (100 * won) / total
      if (Number.isSafeInteger(total) && total > 0 && rate === Math.round(percent) + '%') {
        games = total.toLocaleString('en-US') + (total === 1 ? ' game' : ' games')
        split = percent + '%'
      }
    }
    if (games) {
      if (heading.dataset.tvGames !== games) heading.dataset.tvGames = games
      if (panel.style.getPropertyValue('--tv-win-split') !== split)
        panel.style.setProperty('--tv-win-split', split)
    } else if (
      heading.hasAttribute('data-tv-games') ||
      panel.style.getPropertyValue('--tv-win-split')
    ) {
      heading.removeAttribute('data-tv-games')
      panel.style.removeProperty('--tv-win-split')
    }
  }

  // The queue clock lives in the main column, outside the stats sidebar.
  const mainColumn = find(':scope > .main-column')
  function sync(changes) {
    if (changes?.length === 1 && changes[0].target.parentElement?.id === 'tv-ready-auto') return
    if (ready) ready.attach()
    if (!changes || !mainColumn || changes.some(change => !mainColumn.contains(change.target)))
      syncRecord()
    bindInvite()
    syncReason()
    preferences()
    const canInvite =
      root.contains(toggle) &&
      !input.matches(':disabled,[aria-disabled="true"],[readonly]') &&
      !input.closest('[inert],[aria-disabled="true"]')
    toggle.hidden = !canInvite
    if (root.contains(toggle) && form.querySelector('[aria-invalid=true],[role=alert]'))
      expand(true)
    let filled = 0,
      total = 0
    for (const slot of root.querySelectorAll('.roster-panel .players > .player')) {
      const name = slot.querySelector(':scope > .player__avatar + span')
      const opponent = slot.closest('.roster-side--enemy')
      const vacant =
        name?.textContent.trim() === (opponent ? 'Opponent' : 'Open slot') &&
        !slot.querySelector(
          'a,button:not(.tv-slot-invite),img,input,.player__leader,.player--invited',
        )
      slot.toggleAttribute('data-tv-vacant', vacant)
      if (!opponent) {
        total++
        if (!vacant && !slot.querySelector('.player--invited')) filled++
      }
      if (vacant && !opponent) slot.dataset.tvSlot = String(total).padStart(2, '0')
      else delete slot.dataset.tvSlot
      const existing = slot.querySelector('.tv-slot-invite')
      if (!vacant || opponent || !canInvite) existing?.remove()
      else if (!existing) {
        const button = document.createElement('button')
        button.className = 'tv-slot-invite'
        button.type = 'button'
        button.innerHTML =
          '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7.5" r="3.75"/><path d="M2 20v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1m3-14v6m-3-3h6"/></svg><span>Invite<span> player</span></span>'
        button.setAttribute('aria-label', 'Invite player')
        button.setAttribute('aria-controls', 'skill-play-invite-controls')
        button.onclick = show
        slot.append(button)
      }
    }
    const title = heading?.querySelector('h2')
    if (title) {
      if (total) title.dataset.tvSeats = filled + ' / ' + total
      else delete title.dataset.tvSeats
    }
  }
  const observer = new MutationObserver(sync)
  observer.observe(root, {
    childList: true,
    characterData: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      'disabled',
      'aria-disabled',
      'aria-invalid',
      'class',
      'inert',
      'readonly',
      'v-model',
    ],
  })
  sync()
  return () => {
    if (ready) ready.destroy()
    observer.disconnect()
    syncRecord(true)
    hostObserver.disconnect()
    tipObserver.disconnect()
    reason.remove()
    meta?.removeEventListener('change', preferences)
    edit.remove()
    if (home.parentNode && meta?.contains(playlist)) home.replaceWith(playlist)
    else home.remove()
    form?.removeEventListener('invalid', invalid, true)
    form?.removeAttribute('data-tv-collapsed')
    heading?.querySelector('h2')?.removeAttribute('data-tv-seats')
    toggle.remove()
    root.querySelectorAll('.tv-slot-invite').forEach(button => button.remove())
    root.querySelectorAll('[data-tv-slot]').forEach(slot => delete slot.dataset.tvSlot)
    root
      .querySelectorAll('[data-tv-vacant]')
      .forEach(slot => slot.removeAttribute('data-tv-vacant'))
  }
}
