// The pairing flow belongs to CMG. Keep its Vue selects and event links in place.
function tvSwitcharoo() {
  const root = document.querySelector('#switcharoo-tournaments-page-container:not([v-cloak])')
  const heading = root?.querySelector(':scope > h1')
  const controls = root?.querySelectorAll('.content-row .mdl-custom-select-dropdown > select')
  if (!heading || controls.length !== 3 || [...controls].some(el => el.hasAttribute('v-model')))
    return null

  const labels = ['Region', 'Team size', 'Game']
  const added = new Map()
  controls.forEach((select, i) => {
    if (select.labels.length || select.matches('[aria-label],[aria-labelledby]')) return
    select.setAttribute('aria-label', labels[i])
    added.set(select, labels[i])
  })
  const back = document.createElement('a')
  back.className = 'tv-switcharoo-back'
  back.href = '/tournaments'
  back.textContent = 'All tournaments'
  heading.before(back)

  // The live page can show an empty row with no explanation. Leave any
  // loader, error, or populated state to CMG as soon as it fills the row.
  const empty = document.createElement('p')
  empty.className = 'tv-switcharoo-empty'
  empty.textContent = 'No Switcharoo events to show.'
  controls[0].parentElement.after(empty)
  return {
    root,
    destroy() {
      back.remove()
      empty.remove()
      for (const [select, label] of added)
        if (select.getAttribute('aria-label') === label) select.removeAttribute('aria-label')
    },
  }
}
