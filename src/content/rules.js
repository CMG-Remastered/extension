// Use only the book CMG supplied for this competition. Never import settings
// from another ladder or replace a rule with an extension-written summary.
function tvLadderRules() {
  const root = document.querySelector('#ladder-rules-vue:not([v-cloak])')
  if (!root?.querySelector('.ladder-rules-container .accordion-row .accordion-content')) return null
  return { root, destroy: tvRulesReader(root, 'ladder') }
}

function tvLobbyTopic(label) {
  return /^lobby settings(?: (?:and|&) hosting)?$/i.test(label.trim().replace(/\s+/g, ' '))
}

function tvRuleSource(root, kind) {
  const arena = kind === 'arena',
    event = kind === 'event'
  const host = arena
    ? root
    : root.querySelector(event ? '#rules #tournament_details_rules' : '.games-page')
  if (!host) return
  const selector = arena
    ? '.skill-play-rules-section'
    : event
      ? '#tournament-rules-tab-container .single-category'
      : '.ladder-rules-container .accordion-table'
  const groups = [...host.querySelectorAll(selector)]
  if (!groups.length || host.querySelector('accordion-row,[v-cloak]')) return
  const books = []
  for (const group of groups) {
    const title = group.querySelector('.rule-name,.category-header h5,h2')?.textContent.trim()
    // Tournament notices may be siblings of the header. CMG also emits
    // empty paragraphs before and after them when Vue renders the book.
    const description = [
      ...group.querySelectorAll(
        event ? ':scope > .category-header p,:scope > p' : '.category-header p',
      ),
    ]
      .map(p => p.textContent.trim())
      .filter(Boolean)
      .join('\n')
    const topics = []
    const rows = group.querySelectorAll(
      arena
        ? 'details.skill-play-rule'
        : '.accordion-row,.tournament-details-tab-rules-item:not(.accordion-row *)',
    )
    for (const row of rows) {
      // Vue uses a tournament-specific heading in place of .accordion-item.
      const heading = arena
        ? row.querySelector('summary')
        : row.querySelector(
            '.accordion-item,.tournament-details-tab-rules-item,:scope.tournament-details-tab-rules-item > .col-xs-11',
          )
      const label = (
        heading?.querySelector('.col-xs-11,[data-title]') || heading
      )?.textContent.trim()
      const source = row.querySelector(
        arena ? '.skill-play-rule-content' : '.accordion-content,.match-host-content',
      )
      // Never hide a partially mounted book, interactive widget or media.
      if (
        !label ||
        !source?.textContent.trim() ||
        source.querySelector(
          'img,picture,video,audio,iframe,form,button,input,table,canvas,object,embed,script,style',
        )
      )
        return
      const id = arena ? row.id : row.closest('[id^=accordion-]')?.id
      topics.push({ label, source, id: /^(?:rule|accordion)-[\w-]+$/.test(id) ? id : '' })
    }
    if (!title || !topics.length) return
    books.push({ title, description, topics })
  }
  const sources = [
    ...host.querySelectorAll(
      arena
        ? ':scope > .tall-header,:scope > .rules-search-form,:scope > .skill-play-rules-section'
        : event
          ? ':scope > .rules-search-form,:scope > #tournament-rules-tab-container'
          : ':scope > .tall-header,.rules-search-form,.ladder-rules-container > .single-category',
    ),
  ]
  if (!sources.length || !groups.every(group => sources.some(el => el.contains(group)))) return
  return { host, books, sources }
}

// CMG's editor splits a single line over arbitrary nested spans. Read the
// original paragraph and list boundaries before identifying setting/value rows.
function tvRuleBody(topic) {
  const body = document.createElement('div')
  body.className = 'tv-policy'
  const settings = /settings|hosting|banned|restricted/i.test(topic.label)
  let line = document.createElement('p')
  function flush(parent) {
    const text = line.textContent.trim().replace(/\s+/g, ' ')
    if (!text) {
      line.replaceChildren()
      return
    }
    const pair =
      settings &&
      text.length < 140 &&
      !line.querySelector('a') &&
      text.match(/^(.{1,76}?)\s+[-–]\s+(.{1,54})$/)
    const bold = [...line.querySelectorAll('strong')].map(el => el.textContent.trim()).join(' ')
    if (pair) {
      const value = document.createElement('strong')
      value.textContent = pair[2]
      line.className = 'tv-setting'
      if (/^banned$/i.test(pair[2])) value.className = 'tv-prohibited'
      line.replaceChildren(pair[1] + ' ', value)
    } else if (text.length <= 72 && text === bold && !line.querySelector('a')) {
      line = document.createElement('h4')
      line.textContent = text
    }
    parent.append(line)
    line = document.createElement('p')
  }
  function walk(node, parent, bold = false, href = '') {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.data.trim() && !line.hasChildNodes()) return
      if (!bold && !href) return line.append(node.data)
      const text = document.createElement(href ? 'a' : 'strong')
      text.textContent = node.data
      if (href) {
        text.href = href
        text.target = '_blank'
        text.rel = 'noopener noreferrer'
      }
      line.append(text)
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return
    if (node.matches('br,hr')) return flush(parent)
    const block = node.matches('div,p,li,ul,ol,h1,h2,h3,h4,h5,h6,blockquote,section')
    if (block) flush(parent)
    if (node.matches('ul,ol,li')) {
      const list = document.createElement(node.localName)
      if (node.matches('ol[start]')) list.start = node.start
      if (node.matches('li[value]')) list.value = node.value
      parent.append(list)
      parent = list
    }
    if (node.matches('a[href]') && /^https?:$/.test(node.protocol)) href = node.href
    bold =
      bold ||
      node.matches('b,strong,h1,h2,h3,h4,h5,h6') ||
      /bold|^[6-9]00$/.test(node.style.fontWeight)
    for (const child of node.childNodes) walk(child, parent, bold, href)
    if (block) flush(parent)
  }
  for (const node of topic.source.childNodes) walk(node, body)
  flush(body)
  return body
}

function tvRuleIcon(key) {
  const paths = {
    search: 'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
    book: 'M12 6c-4-3-7-2-10-2v15c3 0 6-1 10 2 4-3 7-2 10-2V4c-3 0-6-1-10 2v15',
    next: 'M5 12h14m-6-6 6 6-6 6',
    back: 'M19 12H5m6 6-6-6 6-6',
    link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5',
    close: 'M6 6l12 12M18 6 6 18',
    up: 'M6 14l6-6 6 6',
    down: 'M6 10l6 6 6-6',
    list: 'M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1',
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  path.setAttribute('d', paths[key])
  svg.append(path)
  return svg
}

// Search familiar match terminology without rewriting the published rule.
function tvRulePattern(term) {
  if (!term) return null
  if (/^(?:s(?:\s*&\s*|n)d|search\s+(?:and|&)\s+destroy)$/i.test(term))
    return /\b(?:s(?:\s*&\s*|n)d|search\s+(?:and|&)\s+destroy)\b/gi
  return new RegExp(
    term
      .replace(/[.*+?^$()|[\]\\]/g, '\\$&')
      .replace(/no[- ]?show/gi, 'no[- ]?show')
      .replace(/\s+/g, '\\s+'),
    'gi',
  )
}

function tvBuildReader({ books, sources }, kind) {
  const events = new AbortController()
  const listen = (target, event, fn) =>
    target.addEventListener(event, fn, { signal: events.signal })
  function create(tag, css, text) {
    const el = document.createElement(tag)
    if (css) el.className = css
    if (text) el.textContent = text
    return el
  }
  function button(label, action, icon, css = '') {
    const el = create('button', css)
    el.type = 'button'
    el.setAttribute('aria-label', label)
    if (icon) {
      el.append(tvRuleIcon(icon))
      el.title = label
    } else el.textContent = label
    el.onclick = action
    return el
  }
  const reader = create('section', 'tv-reader')
  reader.dataset.kind = kind
  reader.setAttribute('aria-label', 'Competition rules')
  const head = create('div', 'tv-reader-bar')
  const title = create(kind === 'event' ? 'h2' : 'h1', 'tv-reader-name')
  const picker = create('div', 'tv-books')
  const formats =
    kind === 'ladder' &&
    books.length === 2 &&
    /^Modern Warfare 4 Settings and Rules$/i.test(books[0].title) &&
    /^Modern Warfare 4 Kill Race Rules$/i.test(books[1].title)
      ? ['Multiplayer', 'Kill Race']
      : null
  const field = create('div', 'tv-rule-search')
  const query = create('input')
  query.type = 'search'
  query.autocomplete = 'off'
  query.maxLength = 100
  query.placeholder = 'Search rules and settings'
  query.setAttribute('aria-label', 'Search this rulebook')
  query.setAttribute('aria-keyshortcuts', '/')
  const key = create('kbd', '', '/')
  const clear = button('Clear search', reset, 'close')
  field.append(tvRuleIcon('search'), query, key, clear)
  const frame = create('div', 'tv-rule-frame')
  const index = create('nav', 'tv-rule-index')
  index.setAttribute('aria-label', 'Rule topics')
  const topics = create('div', 'tv-topic-list')
  const sections = create('div', 'tv-rule-sections')
  const heading = create('div', 'tv-index-label', 'Topics')
  heading.prepend(tvRuleIcon('list'))
  heading.append(button('Search rules (/)', focusSearch, 'search'))
  const original = button('Original view', () => switchView(true), null, 'tv-original')
  const restore = button('Use rules reader', () => switchView(false), 'book', 'tv-show-reader')
  restore.append('Use rules reader')
  restore.hidden = true
  const full = button('Full rulebook', () => choose(-1), 'book', 'tv-entire')
  full.append('Full rulebook')
  const back = button(
    'Back to results',
    () => {
      query.value = lastQuery
      render(selected)
      index.scrollTop = 0
      if (!hits[lastHit]) return focusSearch()
      // A reader may have followed a result several screens down.
      query.focus({ preventScroll: true })
      query.select()
      showHit(lastHit)
    },
    'back',
    'tv-back-to-results',
  )
  back.append('Back to results')
  index.append(back, heading, topics, full, original)
  const reading = create('div', 'tv-reading')
  const status = create('div', 'tv-rule-status')
  status.setAttribute('role', 'status')
  const results = create('div', 'tv-rule-results')
  const searchTerm = button('Edit search', focusSearch, 'search', 'tv-edit-search')
  const phrase = create('span')
  searchTerm.append(phrase)
  results.append(
    searchTerm,
    status,
    button('Previous match', () => step(-1), 'up'),
    button('Next match', () => step(1), 'down'),
  )
  const content = create('div', 'tv-rule-articles')
  reading.append(results, content)
  frame.append(index, reading)
  head.append(title, field)
  reader.append(head, picker, frame)
  const articles = books.map(book => book.topics.map(topic => tvRuleBody(topic)))
  let book,
    bookIndex,
    selected = 0,
    hits = [],
    cursor = -1,
    lastQuery = '',
    lastHit = -1
  let bookmark,
    sectionTargets = [],
    currentSection = -1
  const onScreen = () => reader.isConnected && reader.getClientRects().length > 0
  function focusSearch() {
    if (!query.value && content.getBoundingClientRect().top < 0) {
      // Dedicated books scroll the page. Tournament tabs can scroll inside
      // CMG's layout instead. Save the reading position before moving focus.
      const offsets = []
      for (let node = content.parentElement; node; node = node.parentElement)
        if (node.scrollTop) offsets.push([node, node.scrollTop])
      const lines = [...content.querySelectorAll('h3,h4,p')]
      const line = lines.findIndex(el => el.getBoundingClientRect().bottom > innerHeight * 0.35)
      bookmark = { offsets, line }
    }
    query.focus({ preventScroll: true })
    query.select()
    head.scrollIntoView({ block: 'start', inline: 'nearest' })
  }
  function switchView(native) {
    reader.hidden = native
    restore.hidden = !native
    for (const node of sources) node.toggleAttribute('data-tv-rule-source', !native)
    if (native) restore.focus()
    else query.focus()
  }
  function step(direction) {
    if (!hits.length) return
    showHit(
      cursor < 0
        ? direction < 0
          ? hits.length - 1
          : 0
        : (cursor + direction + hits.length) % hits.length,
    )
  }
  function showHit(position) {
    hits[cursor]?.removeAttribute('data-current')
    cursor = position
    hits[cursor].dataset.current = ''
    topics.querySelector('[aria-current]')?.removeAttribute('aria-current')
    const topic = hits[cursor].closest('article[data-topic]')
    if (topic) {
      topics.children[topic.dataset.topic].setAttribute('aria-current', 'true')
      showTopic()
    }
    hits[cursor].scrollIntoView({ block: 'center', inline: 'nearest' })
    status.textContent =
      cursor + 1 + ' of ' + hits.length + ' ' + (hits.length === 1 ? 'match' : 'matches')
  }
  function reveal(el) {
    el.tabIndex = -1
    el.focus({ preventScroll: true })
    const top =
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tv-top')) || 0
    if (
      el.getBoundingClientRect().top < top ||
      el.getBoundingClientRect().bottom > innerHeight - 40
    )
      el.scrollIntoView({ block: 'start', inline: 'nearest' })
  }
  function highlight(root, pattern) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const texts = []
    while (walker.nextNode()) texts.push(walker.currentNode)
    const found = []
    for (const text of texts) {
      const value = text.data,
        fragment = document.createDocumentFragment()
      let i = 0
      for (const match of value.matchAll(pattern)) {
        const mark = create('mark', '', match[0])
        found.push(mark)
        fragment.append(value.slice(i, match.index), mark)
        i = match.index + match[0].length
      }
      if (i) {
        fragment.append(value.slice(i))
        text.replaceWith(fragment)
      }
    }
    return found
  }
  function reset() {
    query.value = ''
    render(selected)
    if (!bookmark) return query.focus()
    const { offsets, line } = bookmark
    bookmark = null
    const target = content.querySelectorAll('h3,h4,p')[line] || content
    target.tabIndex = -1
    target.focus({ preventScroll: true })
    for (const [node, y] of offsets) node.scrollTop = y
    trackSection()
  }
  function trackSection() {
    if (!sectionTargets.length || !onScreen()) return
    const edge =
      (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tv-top')) || 0) +
      60
    // A short final section may not have enough room to reach the masthead.
    const focused = sectionTargets.indexOf(document.activeElement)
    const y = sectionTargets[focused]?.getBoundingClientRect().top
    const n =
      y > edge && y < innerHeight && content.getBoundingClientRect().bottom <= innerHeight
        ? focused
        : sectionTargets.findLastIndex(el => el.getBoundingClientRect().top <= edge)
    if (n === currentSection) return
    sections.children[currentSection]?.removeAttribute('aria-current')
    currentSection = n
    sections.children[n]?.setAttribute('aria-current', 'location')
    showTopic()
  }
  document.addEventListener(
    'scroll',
    e => {
      if (e.target.contains(reader)) trackSection()
    },
    { capture: true, signal: events.signal },
  )
  listen(window, 'resize', trackSection)
  // Keep manual marks in this reader only. The cached articles and CMG's
  // original rules stay untouched, including the order of search passages.
  const checklists = new Map()
  const modeHeading =
    /^(?:search(?: and destroy)?|hardpoint|control|overload|domination|kill confirmed|hijack|cmg variant|gunfight)(?: settings)?$/i
  function lobbyChecklists(body, topic) {
    const modes = []
    let current
    for (const line of body.querySelectorAll('h4,.tv-setting')) {
      if (line.matches('.tv-setting')) current?.rows.push(line)
      else if (modeHeading.test(line.textContent)) {
        current = { heading: line, rows: [] }
        modes.push(current)
      } else if (/settings$|^host$/i.test(line.textContent)) current = null
    }
    if (!checklists.has(topic)) checklists.set(topic, new Map())
    const states = checklists.get(topic)
    for (const [i, { heading, rows }] of modes.entries()) {
      if (!rows.length) continue
      if (!states.has(i)) states.set(i, { open: false, marks: new Set() })
      const state = states.get(i)
      const jump = sections.children[sectionTargets.indexOf(heading)]
      const bar = create('div', 'tv-checklist')
      bar.setAttribute('role', 'group')
      bar.setAttribute('aria-label', heading.textContent)
      const toggle = button(
        'Manual checklist',
        () => {
          state.open = !state.open
          display()
        },
        'list',
      )
      toggle.append('Manual checklist')
      const progress = create('span')
      progress.setAttribute('role', 'status')
      const resetMarks = button('Reset', () => {
        state.marks.clear()
        for (const box of boxes) box.checked = false
        toggle.focus()
        update()
      })
      const boxes = rows.map((row, n) => {
        const box = create('input', 'tv-manual-check')
        box.type = 'checkbox'
        box.checked = state.marks.has(n)
        box.onchange = () => {
          if (box.checked) state.marks.add(n)
          else state.marks.delete(n)
          update()
        }
        return box
      })
      function update() {
        progress.textContent = state.marks.size + ' / ' + rows.length + ' checked'
        resetMarks.disabled = !state.marks.size
        // The mode index stays in view after its checklist scrolls away.
        if (jump) {
          if (state.open) jump.dataset.tvChecked = state.marks.size + ' / ' + rows.length
          else delete jump.dataset.tvChecked
          jump.setAttribute(
            'aria-label',
            heading.textContent + (state.open ? ', ' + progress.textContent : ''),
          )
        }
      }
      function display() {
        toggle.setAttribute('aria-pressed', String(state.open))
        progress.hidden = resetMarks.hidden = !state.open
        rows.forEach((row, n) => {
          if (state.open) {
            const label = create('label')
            label.append(boxes[n], ...row.childNodes)
            row.append(label)
          } else if (boxes[n].parentNode) {
            const label = boxes[n].parentNode
            boxes[n].remove()
            label.replaceWith(...label.childNodes)
          }
        })
        update()
      }
      bar.append(toggle, progress, resetMarks)
      heading.after(bar)
      display()
    }
  }
  function jumpMenu(body, header, active) {
    const headings = [...body.querySelectorAll('h4')]
    if (headings.length < 3) return
    const modes = headings.filter(
      el => /settings$/i.test(el.textContent) || modeHeading.test(el.textContent),
    )
    const options = modes.length > 1 ? modes : headings
    const menu = create('select', 'tv-rule-jump')
    const label = modes.length > 1 ? 'Jump to mode' : 'Jump to section'
    menu.setAttribute('aria-label', label)
    menu.add(new Option(label, ''))
    menu.options[0].disabled = true
    for (const [i, heading] of options.entries()) menu.add(new Option(heading.textContent, i))
    function jump(section) {
      reveal(section)
      section.scrollIntoView({ block: 'start', inline: 'nearest' })
      trackSection()
    }
    menu.onchange = () => {
      jump(options[Number(menu.value)])
      menu.selectedIndex = 0
    }
    if (active) {
      sectionTargets = options
      for (const section of options)
        sections.append(button(section.textContent, () => jump(section)))
      topics.children[selected].after(sections)
      menu.classList.add('tv-compact-jump')
    }
    header.append(menu)
  }
  // Return the line containing the hit immediately. A search for a weapon
  // should not send a player back to the top of a long restrictions section.
  function readResult(i, element) {
    lastQuery = query.value
    lastHit = element.contains(hits[cursor] || null)
      ? cursor
      : hits.findIndex(hit => element.contains(hit))
    choose(i)
    back.hidden = false
    index.scrollTop = 0
    showTopic()
  }
  function excerpts(body, pattern, i) {
    const list = create('div', 'tv-rule-snippets')
    let context = ''
    const lines = [...body.querySelectorAll('h4,p')]
    lines.forEach((line, n) => {
      const text = line.textContent.trim().replace(/\s+/g, ' ')
      if (text.search(pattern) >= 0) {
        const excerpt = button(
          '',
          () => {
            readResult(i, excerpt)
            const target = content.querySelectorAll('.tv-policy :is(p,h4)')[n]
            if (!target) return
            highlight(target, pattern)
            target.dataset.passage = ''
            reveal(target)
            target.scrollIntoView({ block: 'center', inline: 'nearest' })
          },
          null,
          'tv-excerpt',
        )
        excerpt.removeAttribute('aria-label')
        const copy = create('span')
        if (context && !line.matches('h4')) copy.append(create('small', '', context))
        const sentence = create(
          'span',
          '',
          line.matches('.tv-setting')
            ? line.firstChild.textContent.trim() + ' – ' + line.lastChild.textContent
            : text,
        )
        const found = highlight(sentence, pattern)
        hits.push(...found)
        copy.append(sentence)
        excerpt.append(copy, tvRuleIcon('next'))
        list.append(excerpt)
      }
      if (line.matches('h4')) context = text
    })
    return list
  }
  function choose(i) {
    bookmark = null
    query.value = ''
    render(i, true)
    if (kind !== 'event' && book.topics[i]?.id && location.hash !== '#' + book.topics[i].id)
      location.hash = book.topics[i].id
  }
  // Keep a deep-linked topic or the first search hit in the list viewport.
  // Scrolling the whole page here would lose the passage the player opened.
  function showTopic() {
    const item =
      (sections.clientHeight && sections.children[currentSection]) ||
      topics.querySelector('[aria-current=true]') ||
      topics.querySelector('button:has(small)')
    if (item && index.scrollWidth > index.clientWidth) {
      const bounds = index.getBoundingClientRect(),
        row = item.getBoundingClientRect()
      const start = bounds.left + heading.offsetWidth
      if (row.left < start) index.scrollLeft += row.left - start
      else if (row.right > bounds.right)
        index.scrollLeft += Math.min(row.right - bounds.right, row.left - start)
    }
    if (!item || topics.scrollHeight <= topics.clientHeight) return
    const bounds = topics.getBoundingClientRect(),
      row = item.getBoundingClientRect()
    if (row.top < bounds.top) topics.scrollTop += row.top - bounds.top
    else if (row.bottom > bounds.bottom) topics.scrollTop += row.bottom - bounds.bottom
  }
  function render(position, focus = false) {
    sections.remove()
    sections.replaceChildren()
    sectionTargets = []
    currentSection = -1
    const term = query.value.trim()
    const pattern = tvRulePattern(term)
    phrase.textContent = term
    searchTerm.title = 'Edit search for ' + term
    if (!pattern) selected = position
    hits = []
    cursor = -1
    back.hidden = true
    clear.hidden = !query.value
    key.hidden = !!query.value
    results.hidden = !term
    full.setAttribute('aria-pressed', String(!term && selected === -1))
    const pages = document.createDocumentFragment()
    // Restrictions unique to this tournament often live above all topics.
    // Surface them in the results too without duplicating them on screen.
    const note = reader.querySelector('.tv-rule-note')
    if (note) {
      note.hidden = false
      if (pattern && book.description.search(pattern) >= 0) {
        const result = note.cloneNode(true)
        note.hidden = true
        hits.push(...highlight(result, pattern))
        pages.append(result)
      }
    }
    let target
    const items = [...topics.children]
    book.topics.forEach((topic, i) => {
      const item = items[i]
      const active = !term && selected === i
      item.removeAttribute('aria-current')
      item.querySelector('small')?.remove()
      item.onclick = () => choose(i)
      if (active) item.setAttribute('aria-current', 'true')
      if (!active && selected !== -1 && !term) return
      const article = create('article')
      const header = create('header')
      const label = create('h3', '', topic.label)
      let body = articles[bookIndex][i]
      header.append(label)
      if (pattern) {
        article.dataset.topic = i
        const start = hits.length
        hits.push(...highlight(label, pattern))
        body = excerpts(body, pattern, i)
        if (hits.length === start) return
        item.append(create('small', '', String(hits.length - start)))
        item.onclick = () => showHit(start)
        const open = button('Read topic', () => readResult(i, article), null, 'tv-read-topic')
        header.append(open)
      } else {
        body = body.cloneNode(true)
        jumpMenu(body, header, active)
        if (
          active &&
          ((kind === 'arena' && tvLobbyTopic(topic.label)) ||
            (kind === 'event' && /^host settings$/i.test(topic.label)))
        )
          lobbyChecklists(body, topic)
        if (topic.id && kind !== 'event') {
          const link = create('a', 'tv-rule-link')
          link.href = '#' + topic.id
          link.title = 'Link to this topic'
          link.setAttribute('aria-label', 'Link to ' + topic.label)
          link.append(tvRuleIcon('link'))
          link.onclick = e => {
            if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            choose(i)
          }
          header.append(link)
        }
      }
      article.append(header, body)
      if (active) {
        const next = create('footer', 'tv-topic-pager')
        for (const other of [i - 1, i + 1]) {
          const neighbor = book.topics[other]
          if (!neighbor) continue
          const forward = other > i
          const el = button(
            (forward ? 'Next' : 'Previous') + ' topic, ' + neighbor.label,
            () => choose(other),
            forward ? 'next' : 'back',
          )
          el.append(neighbor.label)
          el.className = forward ? 'tv-forward' : 'tv-previous'
          next.append(el)
        }
        article.append(next)
      }
      if (!target) target = label
      pages.append(article)
    })
    status.textContent = hits.length === 1 ? '1 match' : hits.length + ' matches'
    for (const el of results.querySelectorAll('button:not(.tv-edit-search)'))
      el.hidden = hits.length < 2
    reader.toggleAttribute('data-has-results', !!pages.querySelector('article[data-topic]'))
    if (term && !hits.length) {
      pages.append(
        create('h3', '', 'No matching rules'),
        create('p', '', 'Try a shorter phrase or check the spelling.'),
        button('Clear search', reset, null, 'tv-reset'),
      )
    }
    content.replaceChildren(pages)
    showTopic()
    if (focus && target) reveal(target)
    trackSection()
  }
  function selectBook(i, position = 0, focus = false) {
    bookmark = null
    bookIndex = i
    book = books[i]
    title.textContent = formats ? 'Modern Warfare 4 rules' : book.title
    index.scrollTop = 0
    for (const [n, el] of picker.querySelectorAll('button').entries())
      el.setAttribute('aria-pressed', String(i === n))
    topics.replaceChildren(
      ...book.topics.map(({ label }, n) => {
        const item = button(label, () => choose(n))
        item.prepend(create('span', '', String(n + 1).padStart(2, '0')))
        return item
      }),
    )
    const info = reader.querySelector('.tv-rule-note')
    info?.remove()
    if (book.description) {
      const note = create('p', 'tv-rule-note', book.description)
      if (picker.hidden) picker.after(note)
      else picker.append(note)
    }
    query.value = ''
    render(position, focus)
  }
  if (books.length > 1)
    books.forEach(({ title }, i) => {
      const tab = button(formats?.[i] || title, () => {
        selectBook(i)
        if (kind !== 'event' && book.topics[0].id) location.hash = book.topics[0].id
      })
      tab.title = title
      picker.append(tab)
    })
  else picker.hidden = true
  function byHash() {
    if (kind === 'event') return false
    const id = location.hash.slice(1)
    if (!id && book) {
      selectBook(0)
      return true
    }
    for (const [i, entry] of books.entries()) {
      const pos = entry.topics.findIndex(t => t.id && t.id === id)
      if (pos >= 0) {
        if (book !== entry || selected !== pos) selectBook(i, pos, onScreen())
        return true
      }
    }
    return false
  }
  if (!byHash()) selectBook(0)
  listen(window, 'hashchange', byHash)
  listen(query, 'input', () => {
    render(selected)
    if (
      head.getBoundingClientRect().top <
      (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tv-top')) || 0)
    )
      head.scrollIntoView({ block: 'start' })
  })
  listen(query, 'keydown', e => {
    if (e.isComposing) return
    if (e.key === 'Enter' && query.value.trim()) {
      e.preventDefault()
      step(e.shiftKey ? -1 : 1)
    }
    if (e.key === 'Escape' && (query.value || bookmark)) {
      e.preventDefault()
      reset()
    }
  })
  listen(document, 'keydown', e => {
    if (
      e.key !== '/' ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.defaultPrevented ||
      e.isComposing ||
      e.target.closest?.(
        'input:not(.tv-manual-check),textarea,select,[contenteditable],[role=textbox]',
      ) ||
      !onScreen() ||
      document.querySelector('dialog:modal,[data-tv-panel]:popover-open,[data-tv-expanded]')
    )
      return
    e.preventDefault()
    focusSearch()
  })
  // The original controls stay mounted, including CMG's accordion state.
  sources[0].before(reader, restore)
  for (const node of sources) node.setAttribute('data-tv-rule-source', '')
  showTopic()
  return {
    sources,
    reader,
    destroy() {
      events.abort()
      for (const node of sources) node.removeAttribute('data-tv-rule-source')
      reader.remove()
      restore.remove()
    },
  }
}

function tvRulesReader(root, kind) {
  let mounted
  function sync() {
    const source = tvRuleSource(root, kind)
    if (mounted) mounted.destroy()
    mounted = source && tvBuildReader(source, kind)
  }
  sync()
  // Tournaments can hydrate the Rules tab long after the overview.
  const observer = new MutationObserver(records => {
    if (mounted?.reader.hidden && mounted.reader.isConnected) return
    if (
      !mounted ||
      !mounted.reader.isConnected ||
      mounted.sources.some(el => !el.isConnected) ||
      records.some(record => {
        const node = record.target.nodeType === 1 ? record.target : record.target.parentElement
        return (
          node &&
          !node.closest('.rules-search-form,.tv-reader') &&
          (mounted.sources.some(el => el.contains(node)) ||
            [...record.addedNodes].some(child =>
              child.matches?.('.single-category,.skill-play-rules-section'),
            ))
        )
      })
    )
      sync()
  })
  observer.observe(root, { subtree: true, childList: true, characterData: true })
  return () => {
    observer.disconnect()
    mounted?.destroy()
  }
}
