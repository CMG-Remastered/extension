// Home has no roster of its own. Read Arena's server-rendered snapshot only
// while a signed-in Home is visible. Never join, accept, or poll an invite API.
function tvHomePartySnapshot(html, username) {
  const template = document.createElement('template')
  template.innerHTML = html
  const roots = template.content.querySelectorAll('#skill-play-game-vue[data-initial-state]')
  if (roots.length !== 1) return null
  const { initialState, gameSlug, gameUuid } = roots[0].dataset
  const state = JSON.parse(initialState)
  const uuid = value =>
    typeof value === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value)
  if (
    gameSlug !== 'call-of-duty-modern-warfare-4' ||
    !uuid(gameUuid) ||
    state?.game?.uuid !== gameUuid ||
    state.game.slug !== gameSlug ||
    !uuid(state.member_uuid)
  )
    return null
  const {
    member_uuid: self,
    party,
    queue_entry: queue,
    current_match: match,
    member_profiles: profiles,
  } = state
  const nameOf = player => {
    const profile = profiles?.[player.uuid]
    if (profile?.uuid && profile.uuid !== player.uuid) return ''
    const value = profile?.name || player.name
    return typeof value === 'string' && value.length <= 64 ? value.trim() : ''
  }
  if (
    party &&
    (party.game_uuid !== gameUuid ||
      !uuid(party.uuid) ||
      !Array.isArray(party.members) ||
      !party.members.length ||
      party.members.length > 4)
  )
    return null
  const members = party?.members || [{ uuid: self }]
  const ids = new Set(members.map(member => member?.uuid))
  if (ids.size !== members.length || !ids.has(self) || !members.every(member => uuid(member?.uuid)))
    return null
  const myName = nameOf(members.find(member => member.uuid === self))
  if (myName && myName.toLowerCase() !== username.toLowerCase()) return null
  if (
    queue &&
    (queue.game_uuid !== gameUuid || (queue.party_uuid && queue.party_uuid !== party?.uuid))
  )
    return null
  if (match && (match.game_uuid !== gameUuid || !uuid(match.match_uuid))) return null
  const phase = match
    ? 'match'
    : queue?.status === 'locked'
      ? 'ready'
      : queue?.status === 'searching' || (!queue && party?.status === 'searching')
        ? 'searching'
        : 'open'
  if (phase === 'open' && members.length === 1) return null
  // Pass display fields only, with no account IDs or untrusted image URLs.
  return {
    phase,
    members: members.map(player => ({
      self: player.uuid === self,
      name: player.uuid === self ? 'You' : nameOf(player) || 'Teammate',
      leader: player.uuid === party?.leader_member_uuid,
    })),
  }
}

function tvWatchHomeParty(publish) {
  const events = new AbortController()
  let enabled = false,
    username = '',
    pending,
    timer,
    lastRead = 0,
    previous = ''
  function member() {
    if (!enabled) return ''
    const drawer = tvAccountControls().drawer
    const label =
      drawer?.querySelector('.sidebar-authorized-username[data-username]')?.dataset.username ||
      drawer?.querySelector('.sidebar-loaded-authorized .user-block-username .username')
        ?.textContent
    return label?.trim() || ''
  }
  function update(party) {
    const key = JSON.stringify(party)
    if (key === previous) return
    previous = key
    publish(party)
  }
  async function refresh() {
    clearTimeout(timer)
    if (events.signal.aborted || document.hidden || !username || pending) return
    const request = (pending = new AbortController())
    const account = username
    lastRead = Date.now()
    let party = null
    try {
      const response = await fetch('/cmg-arena/call-of-duty-modern-warfare-4', {
        mode: 'same-origin',
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
      })
      if (response.ok && response.headers.get('content-type')?.includes('text/html'))
        party = tvHomePartySnapshot(await response.text(), account)
    } catch {
      /* Leave the normal Arena entry available if the snapshot fails. */
    }
    if (pending !== request || events.signal.aborted) return
    pending = null
    if (member() !== account) return sync()
    update(party)
    if (!document.hidden) timer = setTimeout(refresh, party ? 20000 : 60000)
  }
  function sync(watch = enabled) {
    enabled = watch
    if (events.signal.aborted) return
    const active = member()
    if (username === active) return
    pending?.abort()
    pending = null
    clearTimeout(timer)
    if (username) update(null)
    username = active
    if (active) refresh()
  }
  function resume() {
    if (document.hidden) return clearTimeout(timer)
    if (member() !== username) return sync()
    if (!username || pending) return
    clearTimeout(timer)
    timer = setTimeout(refresh, Math.max(0, lastRead + 5000 - Date.now()))
  }
  document.addEventListener('visibilitychange', resume, { signal: events.signal })
  window.addEventListener('focus', resume, { signal: events.signal })
  return {
    sync,
    stop() {
      events.abort()
      pending?.abort()
      clearTimeout(timer)
    },
  }
}
