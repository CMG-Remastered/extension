// A route must match both its URL and the relevant CMG page component.
// Adapters never own the original form fields or server actions.
function tvDestination(path) {
  const page = (view, selector, required) => ({
    view,
    open() {
      const root = document.querySelector(selector)
      if (!root || (required && !root.querySelector(required))) return null
      return { root }
    },
  })
  if (/^\/matches-ladder-\d+-match-view-\d+$/.test(path))
    return { view: 'ladderMatch', open: tvLadderMatch }
  if (/^\/ladder\/[\w-]+\/[\w-]+\/rules$/.test(path))
    return { view: 'ladderRules', open: tvLadderRules }
  if (/^\/tournament\/[\w-]+\/[\w-]+\/leaderboards$/.test(path))
    return { view: 'gameRankings', open: tvGameRankings }
  if (/^\/profile\/\d+\/[^/]+$/.test(path)) return { view: 'profile', open: tvProfile }
  if (/^\/matchfinder-(?:ladder-\d+,create-match|\d+-ladder-\d+,accept-match)$/.test(path))
    return { view: 'entry', open: tvEntry }
  if (/^\/(?:faq|articles(?:,p-\d+)?|article\/[^/]+\.htm)$/.test(path))
    return { view: 'resources', open: tvResources }
  if (
    /^\/cmg-arena\/(?:call-of-duty-modern-warfare-4\/(?:matches|ranking|ranks)|ladders\/[\w-]+\/rules)$/.test(
      path,
    )
  )
    return { view: 'arenaSection', open: tvArenaSections }
  if (path === '/cmg-arena') return { view: 'arenaGames', open: tvArenaGames }
  if (path === '/switcharoo') return { view: 'switcharoo', open: tvSwitcharoo }
  if (path === '/past-elite-winners') return { view: 'eliteWinners', open: tvEliteWinners }
  if (path === '/tickets') return page('tickets', '#tickets-page')
  if (path === '/mailbox')
    return page(
      'mailbox',
      'main .page-content:has(.notification-main-block),main .container-fluid:has(.notification-main-block)',
    )
  if (path === '/about') return page('company', '.about-container', '.about-row')
  if (path === '/contact') return page('contact', '#contact-page-vue', '.contact-page-header')
  if (path === '/account-manage')
    return page(
      'settings',
      '.page-content:has(.account-settings-container),main .container-fluid:has(.account-settings-container),#account-settings-vue',
    )
  if (path === '/bank') return page('wallet', '.bank-page', '.bank-widgets-container .bank-widget')
  if (path === '/store') return { view: 'store', open: tvStore }
  if (path === '/terms' || path === '/privacy') return { view: 'legal', open: () => tvLegal(path) }
  if (path === '/search') return page('siteSearch', '#search-results-vue', '.search-main-block')
  if (path === '/call-of-duty-tournament')
    return page('gameLibrary', '#game-library-vue', '.games-block')
  if (/^\/member\/elite\/packages\/\d+$/.test(path))
    return page('purchases', '.my-purchased-items-page, #my-purchased-items-page-container')
  if (/^\/join-ladder-\d+$/.test(path))
    return page('createLadder', '#join-single-ladder-container, #join-teams-ladder-container')
  // Vue replaces the URL in place when switching categories.
  const cardsRoute = /^\/calling-cards(?:\/[\w-]+)?\/?$/
  if (cardsRoute.test(path))
    return {
      ...page('cards', '#calling-cards-vue', '.calling-card-tabs'),
      isCurrent: () => cardsRoute.test(location.pathname),
    }
  return null
}

// Vue's dismiss handler is bound to a span. Give it keyboard access without
// replacing the span or bypassing CMG's own choice to show this explanation.
function tvArenaGames() {
  const root = document.querySelector('#skill-play-games-vue:not([v-cloak]):has(.games-page)')
  if (!root) return
  const dismiss = root.querySelector(
    '#skill-play-games span.dismiss-button:not([role]):not([tabindex])',
  )
  if (!dismiss) return { root }
  const activate = event => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    dismiss.click()
    root.querySelector('.games-block a')?.focus({ preventScroll: true })
  }
  dismiss.setAttribute('role', 'button')
  dismiss.tabIndex = 0
  dismiss.addEventListener('keydown', activate)
  return {
    root,
    destroy() {
      dismiss.removeEventListener('keydown', activate)
      dismiss.removeAttribute('tabindex')
      dismiss.removeAttribute('role')
    },
  }
}
