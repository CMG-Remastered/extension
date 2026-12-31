// CMG owns the rosters, dialogs and page changes. Enhance only the controls
// inside these panels, including rows Vue replaces after a page change.
function tvEventPeople(page) {
  const roots =
    '#tournament_details_support, #tournament_details_teams, #tournament_details_free_agents'
  const arrow = '.pagination-arrows i[mi-name]'
  const expand = '.tournament-team-info .expand-container'
  const target = arrow + ', ' + expand
  const edits = new Map()
  let staffPage = 1
  let staffSize
  const counts = new Map()

  function set(el, name, value) {
    if (el.getAttribute(name) === value) return
    if (!edits.has(el)) edits.set(el, new Map())
    const attributes = edits.get(el)
    if (!attributes.has(name)) attributes.set(name, el.getAttribute(name))
    el.setAttribute(name, value)
  }

  // Some staff pagers receive no size even though the table is already
  // paginated. Both counters then read "1 - 0 of N", including the last
  // page. Never dispatch a fake change (CMG persists that preference).
  function staffRange(root) {
    const rows = root.querySelectorAll('tbody tr:has(.staff-details-col)').length
    const first = root.querySelector('[mi-name="chevron_left"]')?.classList.contains('disabled')
    if (first) staffPage = 1
    for (const pager of root.querySelectorAll('.pagination-component')) {
      const counter = pager.querySelector('.pagination-count')
      const select = pager.querySelector('.pagination-select')
      // Preserve the text node Vue patches when a page size becomes available.
      if (
        !select ||
        counter?.childNodes.length !== 1 ||
        counter.firstChild.nodeType !== Node.TEXT_NODE
      )
        continue
      const text = counter.firstChild.data
      const previous = counts.get(counter)
      const source = previous?.shown === text ? previous.source : text
      const match = source.match(/^\s*1\s*[-–]\s*0(\s+\D+?\s+)(\d+)\s*$/)
      const next = pager.querySelector('[mi-name="chevron_right"]')
      if (!match || !rows) {
        counts.delete(counter)
        next?.removeAttribute('data-tv-last-page')
        continue
      }
      const total = Number(match[2])
      staffSize ||=
        Number(select.value) || (first && rows < total ? rows : Number(select.options[0]?.value))
      if (!staffSize) continue
      if (!select.value) {
        select.value = String(staffSize)
        select.dataset.tvStaffSize = select.value
      }
      const offset = (staffPage - 1) * staffSize
      const end = Math.min(total, offset + rows)
      if (offset >= end) continue
      const shown = String(offset + 1) + '–' + end + match[1] + total
      if (text !== shown) counter.firstChild.data = shown
      counts.set(counter, { source, shown })
      next?.toggleAttribute('data-tv-last-page', end >= total)
    }
  }
  function refresh() {
    for (const el of edits.keys()) if (!page.contains(el)) edits.delete(el)
    for (const el of counts.keys()) if (!page.contains(el)) counts.delete(el)
    for (const root of page.querySelectorAll(roots)) {
      if (root.id === 'tournament_details_support') staffRange(root)
      for (const select of root.querySelectorAll('select.pagination-select')) {
        if (!select.hasAttribute('aria-label'))
          set(
            select,
            'aria-label',
            select.previousElementSibling?.textContent.trim() || 'Rows per page',
          )
      }
      for (const el of root.querySelectorAll(target)) {
        set(el, 'role', 'button')
        if (el.matches(expand)) {
          set(el, 'tabindex', '0')
          set(el, 'aria-expanded', String(!!el.querySelector('.cmgico-expand-less')))
        } else {
          const disabled = el.matches('.disabled,[data-tv-last-page]')
          set(el, 'aria-disabled', String(disabled))
          set(el, 'tabindex', disabled ? '-1' : '0')
          set(
            el,
            'aria-label',
            el.getAttribute('mi-name') === 'chevron_left' ? 'Previous page' : 'Next page',
          )
        }
      }
      for (const table of root.querySelectorAll('.tournament-teams-block table')) {
        if (root.id !== 'tournament_details_free_agents') continue
        const headers = table.querySelectorAll('thead th')
        for (const row of table.querySelectorAll('tbody tr')) {
          if (row.cells.length !== headers.length) continue
          for (const cell of row.cells)
            set(cell, 'data-tv-column', headers[cell.cellIndex].textContent.trim())
        }
      }
    }
  }
  function onClick(e) {
    const el = e.target.closest(arrow)
    if (!el?.closest('#tournament_details_support')) return
    if (el.matches('.disabled,[data-tv-last-page]')) {
      e.preventDefault()
      e.stopPropagation()
    } else {
      staffPage += el.getAttribute('mi-name') === 'chevron_left' ? -1 : 1
    }
  }
  function onChange(e) {
    if (!e.target.matches('#tournament_details_support .pagination-select')) return
    staffPage = 1
    staffSize = Number(e.target.value)
    for (const select of page.querySelectorAll('#tournament_details_support .pagination-select')) {
      select.removeAttribute('data-tv-staff-size')
      select.value = e.target.value
    }
    queueMicrotask(refresh)
  }
  function onKey(e) {
    if (!e.target.matches(target) || !e.target.closest(roots) || !['Enter', ' '].includes(e.key))
      return
    e.preventDefault()
    if (!e.repeat && e.target.getAttribute('aria-disabled') !== 'true') e.target.click()
  }
  const observer = new MutationObserver(records => {
    if (
      records.some(
        r =>
          r.target.parentElement?.closest(roots) ||
          r.target.closest?.(roots) ||
          [...r.addedNodes].some(n => n.matches?.(roots) || n.querySelector?.(roots)),
      )
    )
      refresh()
  })
  observer.observe(page, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['class'],
  })
  page.addEventListener('click', onClick, true)
  page.addEventListener('change', onChange)
  page.addEventListener('keydown', onKey)
  refresh()
  return () => {
    observer.disconnect()
    page.removeEventListener('click', onClick, true)
    page.removeEventListener('change', onChange)
    page.removeEventListener('keydown', onKey)
    for (const [el, attributes] of edits) {
      for (const [name, value] of attributes)
        if (value === null) el.removeAttribute(name)
        else el.setAttribute(name, value)
    }
    for (const [el, { source, shown }] of counts)
      if (el.firstChild?.data === shown) el.firstChild.data = source
    for (const select of page.querySelectorAll('[data-tv-staff-size]')) {
      if (select.value === select.dataset.tvStaffSize) select.selectedIndex = -1
      select.removeAttribute('data-tv-staff-size')
    }
    for (const el of page.querySelectorAll('[data-tv-last-page]'))
      el.removeAttribute('data-tv-last-page')
  }
}
