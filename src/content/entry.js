// Vue owns the form, including validation, roster refreshes and the final action.
function tvEntry() {
  const create = /^\/matchfinder-ladder-\d+,create-match\/?$/.test(location.pathname)
  if (!create && !/^\/matchfinder-\d+-ladder-\d+,accept-match\/?$/.test(location.pathname))
    return null
  const root = document.getElementById(create ? 'match-create-container' : 'match-accept-container')
  const settings = create ? '.match-settings-block' : '.setting-block'
  if (
    !root ||
    root.hasAttribute('v-cloak') ||
    !root.querySelector(
      settings + ',.pickup-roster-component,.button-pickup-roster-continue,.entry-component',
    )
  )
    return null

  // Repair only known untranslated display strings. An option without an
  // explicit value submits its text, so it must stay untouched.
  const labels = new Map([
    ['PC_Players', 'PC players'],
    ['Allowed_Input', 'Allowed input'],
    ['Controller_Only', 'Controller only'],
    ['Keyboard_Only', 'Keyboard only'],
    ['Mouse_And_Keyboard', 'Mouse and keyboard'],
  ])
  const edits = new Map()
  function update(node) {
    const parent = node.parentElement
    if (
      !parent ||
      !parent.closest(settings) ||
      parent.closest('dialog,textarea,script,style,[contenteditable],option:not([value])')
    )
      return
    const current = node.data
    if (edits.get(node)?.value === current) return
    edits.delete(node)
    let value = current
    if (
      current.trim() === 'Available now' &&
      parent.matches('.available-now-info > span:first-child') &&
      parent.parentElement.previousElementSibling?.matches('select,label:has(select)')
    ) {
      value = ''
    } else if (current.includes('%minutes%') && parent.closest('.available-now-info')) {
      // Never invent a duration. A real countdown or CMG's corrected copy wins.
      value = current
        .replace(
          /This match will remain active for\s+%minutes%\s+minutes or until the match is accepted\./i,
          'This listing expires if no one accepts it.',
        )
        .replace(
          /Once your match is accepted, it will be scheduled for the nearest (\d+) minutes? mark\./i,
          'Accepted matches start at the nearest $1-minute mark.',
        )
        .replace(/%minutes%\s*minutes?/gi, 'a limited time')
    } else if (parent.closest('label,.group-label,.setting-title,.setting-content,option[value]')) {
      const name = current.trim()
      if (labels.has(name)) value = current.replace(name, labels.get(name))
    }
    if (value !== current) {
      edits.set(node, { original: current, value })
      node.data = value
    }
  }
  function scan(element) {
    if (element.nodeType === Node.TEXT_NODE) return update(element)
    if (element.nodeType !== Node.ELEMENT_NODE) return
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) update(walker.currentNode)
  }
  function restore(node, edit) {
    if (node.data === edit.value) node.data = edit.original
    edits.delete(node)
  }
  for (const block of root.querySelectorAll(settings)) scan(block)
  const observer = new MutationObserver(records => {
    for (const [node, edit] of edits) if (!root.contains(node)) restore(node, edit)
    for (const record of records) {
      if (record.type === 'characterData') update(record.target)
      else record.addedNodes.forEach(scan)
    }
  })
  observer.observe(root, { childList: true, subtree: true, characterData: true })
  return {
    root,
    destroy() {
      observer.disconnect()
      for (const [node, edit] of edits) restore(node, edit)
    },
  }
}
