// Preserve CMG's document and links. Only the index is extension-owned.
function tvLegal(path) {
  const selector =
    path === '/terms' ? '.terms-of-service' : path === '/privacy' ? '.privacy-policy' : null
  if (!selector) return null
  const root = document.querySelector('main .page-content > .container-fluid' + selector)
  if (!root?.querySelector(':scope > h1')) return null
  const headings = [...root.querySelectorAll(':scope > .row > .col-xs-12 > h6')]
  if (!headings.length) return null
  const index = document.createElement('details')
  index.className = 'tv-legal-index'
  index.innerHTML = '<summary>On this page</summary><nav aria-label="Document sections"></nav>'
  const nav = index.querySelector('nav')
  const wide = matchMedia('(min-width:1000px)')
  const resize = () => {
    index.open = wide.matches
  }
  for (const heading of headings) {
    // Skip introductory warnings and jurisdiction statements. Derive the
    // numbers from CMG, including any gaps or repeated section names.
    const match = heading.textContent
      .trim()
      .replace(/\s+/g, ' ')
      .match(/^(\d+)\.\s+(.+)$/)
    if (!match) continue
    const jump = document.createElement('button')
    jump.type = 'button'
    const number = document.createElement('span')
    number.textContent = match[1] + '.'
    jump.append(number, match[2])
    jump.onclick = () => {
      if (!wide.matches) index.open = false
      const temporary = !heading.hasAttribute('tabindex')
      if (temporary) heading.tabIndex = -1
      heading.focus({ preventScroll: true })
      heading.scrollIntoView({ block: 'start', behavior: 'instant' })
      if (temporary) heading.removeAttribute('tabindex')
    }
    nav.append(jump)
  }
  if (!nav.childElementCount) return { root }
  resize()
  wide.addEventListener('change', resize)
  root.querySelector(':scope > h1').after(index)
  return {
    root,
    destroy() {
      wide.removeEventListener('change', resize)
      index.remove()
    },
  }
}
