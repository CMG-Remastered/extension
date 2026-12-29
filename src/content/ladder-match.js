// All match controls, rule links, map hosts and team rows belong to CMG.
// Keep the original text nodes so live Vue updates can replace their values.
function tvLadderMatch() {
  const root = document.querySelector('#match-details-page.match-details-page:not([v-cloak])')
  if (
    !root?.querySelector('.match-info-container .match-info-header .competition-name') ||
    !root.querySelector('.match-info-container .match-details-blocks-container')
  )
    return null
  const edits = new Map()
  const facts = new Set()
  const icons = new Map([
    ['match start', 'time'],
    ['clan tag', 'tag'],
    ['support type', 'support'],
    ['support', 'support'],
    ['pc players', 'pc'],
    ['allowed input', 'input'],
  ])
  function syncFacts() {
    for (const block of facts)
      if (!root.contains(block)) {
        block.removeAttribute('data-tv-fact')
        facts.delete(block)
      }
    for (const block of root.querySelectorAll(
      '.match-details-blocks-container > .match-details-block',
    )) {
      const label = block.firstElementChild?.textContent
        .trim()
        .toLowerCase()
        .replace(/[_\s]+/g, ' ')
        .replace(/:$/, '')
      const kind = icons.get(label)
      if (kind) {
        if (block.dataset.tvFact !== kind) block.dataset.tvFact = kind
        facts.add(block)
      } else if (facts.delete(block)) block.removeAttribute('data-tv-fact')
    }
  }
  const mapSelector = '.maps-info-container .map-item:not(.vetoed) > span'
  const resultSelector =
    '.teams-info-container .team-info-item .winner-or-loser > :is(.winner,.loser)'
  function restore(text, { original, value, title, result, series }) {
    if (text.data === value) text.data = original
    title?.remove()
    result?.remove()
    series?.remove()
    edits.delete(text)
  }
  function sync() {
    syncFacts()
    for (const [text, edit] of edits) {
      if (
        !root.contains(text) ||
        text.data !== edit.value ||
        (edit.series &&
          (text.nextSibling !== edit.series || !text.parentElement.matches('.competition-name'))) ||
        (edit.result &&
          (text.previousSibling !== edit.result ||
            !text.parentElement.matches(resultSelector) ||
            text.parentElement.matches('.winner') !== edit.won)) ||
        (edit.title &&
          (text.nextSibling !== edit.title || !text.parentElement.matches(mapSelector)))
      )
        restore(text, edit)
    }
    const name = root.querySelector('.match-info-header .competition-name')
    if (name?.childNodes.length === 1 && name.firstChild.nodeType === Node.TEXT_NODE) {
      const text = name.firstChild
      const match = /^(.+?)\s+(best of \d+)$/i.exec(text.data.trim())
      if (match) {
        const series = document.createElement('span')
        series.className = 'tv-series'
        series.textContent = ' ' + match[2]
        const value = match[1]
        edits.set(text, { original: text.data, value, series })
        text.data = value
        text.after(series)
      }
    }
    for (const badge of root.querySelectorAll(resultSelector)) {
      const text = badge.firstChild
      if (badge.childNodes.length !== 1 || text.nodeType !== Node.TEXT_NODE) continue
      const match = /^\s*\(([WL])\)\s*([+−-]?\d[\d,]*\s*XP)\s*$/i.exec(text.data)
      const won = badge.classList.contains('winner')
      if (!match || won !== (match[1].toUpperCase() === 'W')) continue
      const result = document.createElement('span')
      result.className = 'tv-outcome'
      result.textContent = won ? 'Won ' : 'Lost '
      edits.set(text, { original: text.data, value: match[2], result, won })
      text.data = match[2]
      text.before(result)
    }
    for (const label of root.querySelectorAll(
      '.match-details-block > :first-child,.match-details-block .modifiers',
    )) {
      const text = label.firstChild
      if (
        label.childNodes.length !== 1 ||
        text.nodeType !== Node.TEXT_NODE ||
        !text.data.includes('_')
      )
        continue
      const value = text.data.replaceAll('_', ' ')
      edits.set(text, { original: text.data, value })
      text.data = value
    }
    for (const row of root.querySelectorAll(mapSelector)) {
      const text = row.firstChild
      if (
        text?.nodeType !== Node.TEXT_NODE ||
        !text.nextSibling?.matches?.('br') ||
        row.querySelector('a,button,input')
      )
        continue
      const match = /^\s*(.+?):\s+(.+?)\s*$/.exec(text.data)
      if (!match) continue
      const title = document.createElement('strong')
      title.className = 'tv-map-name'
      title.textContent = match[2]
      edits.set(text, { original: text.data, value: match[1], title })
      text.data = match[1]
      text.after(title)
    }
  }
  const observer = new MutationObserver(sync)
  sync()
  observer.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['class'],
  })
  return {
    root,
    destroy() {
      observer.disconnect()
      for (const block of facts) block.removeAttribute('data-tv-fact')
      for (const [text, edit] of edits) restore(text, edit)
    },
  }
}
