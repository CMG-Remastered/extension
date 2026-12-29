// Cover only routes registered in the manifest, before CMG paints its header.
// Never hide the source DOM: Matchfinder needs the rendered text and geometry.
const teamViewArrival = (() => {
  const root = document.documentElement
  // Apply display choices before the navigation frame's first paint.
  const preference = 'team-view:theme'
  const displayKey = 'team-view:display'
  const keys = ['compact', 'reduce', 'hideBalance']
  let display = {},
    unsaved = {}
  function syncDisplay(key, value) {
    let stored = display
    try {
      stored = JSON.parse(localStorage.getItem(displayKey) || '{}')
    } catch {}
    const updated = keys.includes(key) && typeof value === 'boolean'
    // Reads can succeed after a quota error. Keep this page's unsaved
    // choices, especially the balance mask, until a write succeeds.
    if (updated) unsaved[key] = value
    display = {}
    for (const name of keys) {
      display[name] = unsaved[name] ?? stored?.[name] === true
      root.toggleAttribute(
        'data-tv-' + (name === 'hideBalance' ? 'hide-balance' : name),
        display[name],
      )
    }
    if (updated) {
      try {
        localStorage.setItem(displayKey, JSON.stringify(display))
        unsaved = {}
      } catch {
        return false
      }
    }
    return !Object.keys(unsaved).length
  }
  syncDisplay()
  function theme() {
    try {
      return localStorage.getItem(preference) === 'light' ? 'light' : 'dark'
    } catch {
      return root.dataset.tvTheme === 'light' ? 'light' : 'dark'
    }
  }
  root.dataset.tvTheme = theme()
  let pending = true
  root.setAttribute('data-tv-loading', '')
  // A slow extension frame may still be preparing. Release the cover on
  // schedule, leaving the frame's own cancellation and cleanup to openHome.
  const timer = setTimeout(finish, 3000)
  function finish() {
    if (!pending) return
    pending = false
    clearTimeout(timer)
    root.removeAttribute('data-tv-loading')
    window.removeEventListener('keydown', escape, true)
    window.removeEventListener('pagehide', finish)
  }
  function escape(event) {
    if (event.key === 'Escape') finish()
  }
  window.addEventListener('keydown', escape, true)
  window.addEventListener('pagehide', finish, { once: true })
  return {
    finish,
    theme,
    preference,
    displayKey,
    syncDisplay,
    get display() {
      return display
    },
    get pending() {
      return pending
    },
  }
})()
