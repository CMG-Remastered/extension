// Keep CMG's Vue search, category selection, comments and share handlers mounted.
function tvResources() {
  const root = document.querySelector(
    '#faq-vue:has(.faq-article-top), #articles-page-container:has(.articles-container), #single-article-page-container:has(.article-content .article-title)',
  )
  if (!root) return null

  let heading
  if (root.id === 'articles-page-container') {
    heading = document.createElement('h1')
    heading.innerHTML = 'Latest <span>News</span>'
    root.prepend(heading)
  }

  const controls = root.querySelectorAll(
    '.faq-category,.popular-article,.faq-article-top,.single-category > h2,.socials-section a:not([href]),.socials-section-mobile a:not([href])',
  )
  const added = []
  function label(node, name, value) {
    if (node && !node.hasAttribute(name)) {
      node.setAttribute(name, value)
      added.push([node, name])
    }
  }
  label(root.querySelector('.faq-header-search-bar input'), 'aria-label', 'Search help articles')
  const topics = root.querySelector('.faq-articles-container .faq-categories')
  const articles = root.querySelector('.faq-articles')
  const panes = root.querySelectorAll('.faq-articles,.faq-articles-container-mobile')
  let changes
  if (topics && articles) {
    // Vue selects a category from search, popular links and hash navigation too.
    const updateTopic = () => {
      for (const item of topics.querySelectorAll('.faq-category[data-tv-topic]'))
        item.setAttribute('aria-pressed', String(item.classList.contains('category-selected')))
      const name = topics.querySelector('.category-selected')?.textContent.trim()
      for (const pane of panes) {
        if (name) pane.dataset.tvTopic = name
        else delete pane.dataset.tvTopic
      }
    }
    label(topics, 'role', 'group')
    label(topics, 'aria-label', 'Help topics')
    for (const item of topics.querySelectorAll('.faq-category:not([aria-pressed])')) {
      label(item, 'data-tv-topic', item.textContent.trim())
      label(item, 'aria-pressed', 'false')
    }
    updateTopic()
    changes = new MutationObserver(records => {
      if (records.some(r => r.attributeName === 'class')) updateTopic()
      for (const { target } of records) {
        if (!target.matches('.faq-article-content')) continue
        const question = target.previousElementSibling
        if (question?.matches('[data-tv-question]'))
          question.setAttribute('aria-expanded', String(target.style.display !== 'none'))
      }
    })
    changes.observe(topics, { attributes: true, attributeFilter: ['class'], subtree: true })
    for (const answer of root.querySelectorAll('.faq-article-top + .faq-article-content')) {
      const question = answer.previousElementSibling
      if (question.hasAttribute('aria-expanded')) continue
      label(question, 'data-tv-question', '')
      label(question, 'aria-expanded', String(answer.style.display !== 'none'))
      changes.observe(answer, { attributes: true, attributeFilter: ['style'] })
    }
  }
  for (const control of controls) {
    label(control, 'role', 'button')
    label(control, 'tabindex', '0')
    if (control.matches('.facebook-link')) label(control, 'aria-label', 'Share on Facebook')
    if (control.matches('.twitter-link')) label(control, 'aria-label', 'Share on X')
    if (control.matches('.comments-link')) label(control, 'aria-label', 'Go to comments')
  }
  function activate(event) {
    if (
      (event.key === 'Enter' || event.key === ' ') &&
      Array.prototype.includes.call(controls, event.target)
    ) {
      event.preventDefault()
      if (!event.repeat) event.target.click()
    }
  }
  root.addEventListener('keydown', activate)
  return {
    root,
    destroy() {
      changes?.disconnect()
      if (changes) for (const pane of panes) delete pane.dataset.tvTopic
      root.removeEventListener('keydown', activate)
      for (const [element, name] of added) element.removeAttribute(name)
      heading?.remove()
    },
  }
}
