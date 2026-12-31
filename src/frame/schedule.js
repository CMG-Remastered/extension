// CMG filters the whole schedule from the URL. Text search can only
// inspect the events CMG has loaded on the current page.
function scheduleControls(main, search, preference) {
  const toolbar = main.querySelector('.tournament-filter-toolbar')
  const categories = main.querySelector('.tournament-category-strip')
  const local = [...toolbar.querySelectorAll('select')].map(select => select.parentElement)
  const expand = document.createElement('button')
  expand.className = 'quiet-button tv-adjust'
  expand.setAttribute('aria-controls', 'schedule-filters')
  expand.setAttribute('aria-expanded', 'false')
  const filters = document.createElement('div')
  filters.id = 'schedule-filters'
  filters.hidden = true
  const active = document.createElement('div')
  active.className = 'tv-active-filters'
  const apply = document.createElement('button')
  apply.textContent = 'Apply filters'
  apply.className = 'quiet-button'
  const standings = document.createElement('button')
  standings.className = 'quiet-button tv-standings'
  standings.innerHTML = icon('chart') + 'Leaderboards'
  const pages = document.createElement('nav')
  pages.className = 'tv-schedule-pages'
  pages.setAttribute('aria-label', 'Tournament pages')
  pages.innerHTML =
    '<button class="quiet-button">Previous</button><span role="status"></span><button class="quiet-button">Next</button>'
  pages.hidden = true
  const perPage = document.createElement('label')
  perPage.append('Rows per page')
  const size = perPage.appendChild(document.createElement('select'))
  size.onchange = () => send({ page: size.value })
  pages.prepend(perPage)
  main.querySelector('.tournament-list').after(pages)
  const [prev, next] = pages.querySelectorAll('button')
  let current, key, requested
  const show = open => {
    filters.hidden = !open
    expand.setAttribute('aria-expanded', String(open))
    if (!open)
      for (const input of filters.querySelectorAll('input')) input.checked = input.defaultChecked
  }
  expand.onclick = () => {
    show(filters.hidden)
    if (!filters.hidden) toolbar.scrollIntoView({ block: 'start' })
  }
  filters.onkeydown = e => {
    if (e.key === 'Escape') {
      show(false)
      expand.focus()
    }
  }
  function navigate(groups) {
    const query = new URLSearchParams()
    for (const { key, selected } of groups) if (selected.length) query.set(key, selected.join(','))
    preference('query', '')
    go(current.base + (query.size ? '?' + query : ''))
  }
  apply.onclick = () => {
    const fields = [...filters.querySelectorAll('input:checked')]
    const groups = current.filters.map(({ key }) => ({
      key,
      selected: fields
        .filter(input => input.name === key && (!input.disabled || input.defaultChecked))
        .map(input => input.value),
    }))
    navigate(groups)
  }
  function buildFilters(groups) {
    filters.replaceChildren()
    active.replaceChildren()
    let count = 0
    for (const { key, title, options, selected } of groups) {
      const group = document.createElement('fieldset')
      group.appendChild(document.createElement('legend')).textContent = title
      for (const { code, label, disabled } of options) {
        const choice = group.appendChild(document.createElement('label'))
        const box = choice.appendChild(document.createElement('input'))
        box.type = 'checkbox'
        box.disabled = disabled
        box.name = key
        box.value = code
        box.defaultChecked = selected.includes(code)
        choice.append(label)
        if (!box.defaultChecked) continue
        count++
        const remove = active.appendChild(document.createElement('button'))
        remove.type = 'button'
        remove.disabled = disabled
        remove.setAttribute('aria-label', 'Remove ' + label + ' from ' + title.toLowerCase())
        remove.textContent = label
        remove.onclick = () =>
          navigate(
            groups.map(g =>
              g.key === key ? { ...g, selected: selected.filter(c => c !== code) } : g,
            ),
          )
      }
      filters.append(group)
    }
    expand.textContent = count ? 'Filters (' + count + ')' : 'Filters'
    filters.append(apply)
  }
  for (const [button, direction] of [
    [prev, 'prev'],
    [next, 'next'],
  ])
    button.onclick = () => {
      requested = current.pager.label
      send({ page: direction })
    }
  return {
    update(data) {
      if (!data) return
      current = data
      if (data.rankings && !standings.isConnected) {
        main.querySelector('.page-heading').append(standings)
        standings.onclick = () => send({ tournament: current.base + '/leaderboards' })
      }
      if (!data.rankings) standings.remove()
      if (data.filters.length) {
        if (!expand.isConnected) {
          main.classList.add('tv-schedule')
          categories.remove()
          for (const label of local) label.remove()
          toolbar.append(expand)
          toolbar.after(active, filters)
          search.placeholder = 'Search this page'
        }
        const nextKey = JSON.stringify(data.filters)
        if (nextKey !== key) buildFilters(data.filters)
        key = nextKey
      } else if (expand.isConnected) {
        show(false)
        key = null
        expand.remove()
        active.replaceChildren()
        active.remove()
        filters.remove()
        main.classList.remove('tv-schedule')
        toolbar.before(categories)
        toolbar.append(...local)
        search.placeholder = 'Search events'
      }
      pages.hidden = !data.pager
      if (data.pager) {
        const { sizes, selected } = data.pager
        perPage.hidden = sizes.length < 2 || !sizes.includes(selected)
        if (sizes.join() !== [...size.options].map(option => option.value).join())
          size.replaceChildren(...sizes.map(value => new Option(value, value)))
        size.value = selected || ''
        prev.disabled = !data.pager.prev
        next.disabled = !data.pager.next
        pages.querySelector('span').textContent = data.pager.label
        if (requested && requested !== data.pager.label) {
          requested = null
          toolbar.scrollIntoView({ block: 'start' })
          search.focus({ preventScroll: true })
        }
      }
    },
    get enabled() {
      return expand.isConnected
    },
    get active() {
      return !!active.childElementCount
    },
    get range() {
      return current?.pager?.label
    },
    get loading() {
      return !!current?.loading
    },
    clear() {
      navigate([])
    },
  }
}
