// Keep CMG's catalog nodes, prices, renewal terms and transaction controls in place.
// Filter only a recognizable, fully named list. Never filter other sections of the page.
function tvStore() {
  // The Vue bundle mounts by ID while CMG's catalog CSS uses .store-page.
  const root = document.querySelector(':is(#store-page-container,.store-page):not([v-cloak])')
  if (
    !root?.querySelector(
      '.packages-container,.my-purchased-items-container,.store-credits,.deposit-cash-block,.elite-packages-container,.elite-packages-container-elite',
    ) ||
    root.closest('[v-cloak]') ||
    root.querySelector(
      '[id^="checkout-"],input[autocomplete^="cc-"],form[action*="/checkout"],iframe[src*="stripe.com"]',
    )
  )
    return null
  const filters = new Map()
  const normalize = value => value.trim().toLowerCase().replace(/\s+/g, ' ')
  const hidden = 'data-tv-store-filtered'
  function create(list) {
    const tools = document.createElement('div')
    tools.className = 'tv-store-filter'
    const field = document.createElement('label')
    const input = document.createElement('input')
    input.type = 'search'
    input.autocomplete = 'off'
    input.placeholder = 'Find an item'
    input.setAttribute('aria-label', 'Filter store items by name')
    const count = document.createElement('span')
    count.setAttribute('role', 'status')
    field.append(input)
    tools.append(field, count)
    list.before(tools)
    const filter = {
      tools,
      items: [],
      refresh(items) {
        const query = normalize(input.value)
        const terms = query.split(' ')
        let matches = 0
        for (const { node, name } of items) {
          const words = normalize(name.textContent).split(/[\s/-]+/)
          const match = terms.every(term => words.some(word => word.startsWith(term)))
          node.toggleAttribute(hidden, !match)
          if (match) matches++
        }
        if (filter.items !== items) {
          const current = new Set(items.map(item => item.node))
          for (const { node } of filter.items) if (!current.has(node)) node.removeAttribute(hidden)
        }
        filter.items = items
        const total = items.length
        const message = query
          ? matches
            ? matches + ' of ' + total + ' items'
            : 'No matching items'
          : total + ' items'
        if (count.textContent !== message) count.textContent = message
      },
      destroy() {
        for (const { node } of filter.items) node.removeAttribute(hidden)
        tools.remove()
      },
    }
    input.oninput = () => filter.refresh(filter.items)
    filters.set(list, filter)
    return filter
  }
  function sync() {
    const seen = new Set()
    for (const list of root.querySelectorAll('.packages-container,.packages-container > .row')) {
      if (
        list.closest('[v-cloak],[hidden],form') ||
        list.querySelector(':scope > .tv-store-filter')
      )
        continue
      const items = []
      for (const node of list.children) {
        const product = node.matches('.packages-item-container')
          ? node
          : node.matches('[class*="col-"],.purchased-item-container') &&
            node.querySelector(':scope > .packages-item-container')
        if (!product) continue
        const name = product.querySelector('.packages-item-name')
        if (!name?.textContent.trim() || product.closest('[v-for]') || node.hidden) {
          items.length = 0
          break
        }
        items.push({ node, name })
      }
      if (items.length < 4) continue
      seen.add(list)
      const filter = filters.get(list)
      if (filter && filter.tools.nextElementSibling !== list) filter.destroy()
      const active = filter?.tools.isConnected ? filter : create(list)
      active.refresh(items)
    }
    for (const [list, filter] of filters)
      if (!seen.has(list)) {
        filter.destroy()
        filters.delete(list)
      }
  }
  sync()
  const observer = new MutationObserver(changes => {
    if (
      changes.some(
        ({ target }) =>
          !(target.nodeType === 1 ? target : target.parentElement)?.closest(
            '.expiration-counter-container,.tv-store-filter',
          ),
      )
    )
      sync()
  })
  observer.observe(root, { childList: true, subtree: true, characterData: true })
  return {
    root,
    destroy() {
      observer.disconnect()
      for (const filter of filters.values()) filter.destroy()
      filters.clear()
    },
  }
}
