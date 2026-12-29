// The host stores the three booleans. The frame owns the controls, including
// keyboard handling and focus restoration through the native modal dialog.
let displayOptions = {},
  displaySaved = true
function paintDisplay(options, saved) {
  displayOptions = options
  if (saved !== undefined) displaySaved = saved
  document.documentElement.toggleAttribute('data-tv-reduce', options.reduce)
  const dialog = $('dialog.tv-display')
  if (!dialog) return
  dialog.querySelector('[value=standard]').checked = !options.compact
  dialog.querySelector('[value=compact]').checked = options.compact
  for (const input of dialog.querySelectorAll('input[type=checkbox]'))
    input.checked = options[input.name]
  dialog.querySelector('[role=status]').textContent = displaySaved
    ? ''
    : 'Site storage is unavailable. Changes apply to this page only.'
}

function openDisplay() {
  if ($('dialog[open]') || overlay.childElementCount) return
  const dialog = document.createElement('dialog')
  dialog.className = 'tv-display'
  dialog.setAttribute('aria-labelledby', 'tv-display-title')
  const density = (label, rows) => `<label>
    <input type="radio" name="density" value="${label.toLowerCase()}">
    <span aria-hidden="true">${'<i></i>'.repeat(rows)}</span>
    <b>${label}</b>
  </label>`
  dialog.innerHTML = `<header><div><small>CMG Remastered</small><h2 id="tv-display-title">Display settings</h2></div>
    <button type="button" aria-label="Close" autofocus>
      <svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m5 5 14 14M19 5 5 19"/></svg>
    </button></header>
    <fieldset><legend>Arena roster spacing</legend>
      <div>${density('Standard', 2)}${density('Compact', 3)}</div>
    </fieldset>
    <label><span><b>Hide balances</b><small id="tv-balance-note">Mask cash and credits in the header, dashboard and menus. Bank and checkout stay visible.</small></span>
      <input type="checkbox" role="switch" name="hideBalance" aria-label="Hide balances" aria-describedby="tv-balance-note"></label>
    <label><span><b>Reduce motion</b><small id="tv-motion-note">Skip transitions and match celebrations. System settings still apply.</small></span>
      <input type="checkbox" role="switch" name="reduce" aria-label="Reduce motion" aria-describedby="tv-motion-note"></label>
    <p role="status"></p>`
  const version = globalThis.chrome?.runtime?.getManifest?.().version
  if (version) dialog.querySelector('header small').append(' · v' + version)
  dialog.onchange = ({ target }) => {
    const change =
      target.name === 'density'
        ? { key: 'compact', value: target.value === 'compact' }
        : { key: target.name, value: target.checked }
    send({ displayChange: change })
  }
  dialog.querySelector('button').onclick = () => dialog.close()
  dialog.onclose = () => dialog.remove()
  dialog.onclick = event => {
    if (event.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close()
  }
  document.body.append(dialog)
  paintDisplay(displayOptions)
  dialog.showModal()
}
