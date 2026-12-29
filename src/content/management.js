// Match the entire edition, since the base game and Zombies have different art.
// A team name is user-provided. Only read the game label supplied by CMG.
function tvTeamCover(card, label) {
  const game = label
    .trim()
    .split(/[|·\n]/, 1)[0]
    .trim()
    .replace(/^call of duty:?\s+/i, '')
  const base = /^(?:black ops\s*([467])|modern warfare\s*([34]))$/i.exec(game)
  const key = /^black ops\s*7 zombies$/i.test(game)
    ? 'bo7z'
    : base
      ? base[1]
        ? 'bo' + base[1]
        : 'mw' + base[2]
      : ''
  if (!key) delete card.dataset.tvRosterArt
  else if (card.dataset.tvRosterArt !== key) card.dataset.tvRosterArt = key
}

function tvDirectoryCovers(mount) {
  function sync() {
    for (const card of mount.querySelectorAll('.team-panel')) {
      if (card.closest('[v-for]')) continue
      tvTeamCover(card, card.querySelector('.game-and-platform')?.textContent || '')
    }
  }
  const observer = new MutationObserver(sync)
  observer.observe(mount, { subtree: true, childList: true, characterData: true })
  sync()
  return () => {
    observer.disconnect()
    for (const card of mount.querySelectorAll('[data-tv-roster-art]'))
      delete card.dataset.tvRosterArt
  }
}

// Leave Vue in charge of tabs, selection, validation and all roster actions.
// A marker on the mount keeps the styling live when CMG replaces a panel.
function tvManagement(kind) {
  const directory = kind === 'teams'
  if (!directory && kind !== 'manage') return null
  const mount = document.querySelector(
    directory ? '#my-teams-page-container,#my-teams-page' : '#team-create-page,#manage-roster-vue',
  )
  if (!mount) return null
  const mode = directory ? 'directory' : mount.id === 'team-create-page' ? 'create' : 'roster'
  const proof = {
    directory: '.my-teams-page-flex,.team-panels-container,.my-teams-page-container .tabs',
    create: '.create-team-button-container,#team-name-randomize,form input',
    roster: '.manage-roster-row,.roster-row,.player-roles-block,.action-row',
  }
  if (!mount.querySelector(proof[mode])) return null
  const root = mount.closest('#team-manage-page') || mount
  const previous = root.getAttribute('data-tv-management')
  root.dataset.tvManagement = mode
  const stopCovers = directory && tvDirectoryCovers(mount)
  const stopGenerator = mode === 'create' && tvTeamGenerator(mount)
  return {
    root,
    destroy() {
      if (stopCovers) stopCovers()
      if (stopGenerator) stopGenerator()
      if (previous === null) root.removeAttribute('data-tv-management')
      else root.dataset.tvManagement = previous
    },
  }
}

// CMG renders the generator as a span with a Vue click listener.
function tvTeamGenerator(mount) {
  let trigger
  function keydown(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    if (!event.repeat) trigger.click()
  }
  function release() {
    if (!trigger) return
    trigger.removeEventListener('keydown', keydown)
    trigger.removeAttribute('role')
    trigger.removeAttribute('tabindex')
  }
  function sync() {
    if (trigger && mount.contains(trigger)) return
    release()
    trigger = mount.querySelector('#team-name-randomize > span.mdl-button:not([role],[tabindex])')
    if (!trigger) return
    trigger.setAttribute('role', 'button')
    trigger.tabIndex = 0
    trigger.addEventListener('keydown', keydown)
  }
  const observer = new MutationObserver(sync)
  observer.observe(mount, { childList: true, subtree: true })
  sync()
  return () => {
    observer.disconnect()
    release()
  }
}
