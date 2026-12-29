// Shared by the full dashboard frame and the live CMG document. Keep the
// original footer intact so its lazy images and listeners survive a teardown.
function tvFooter(footer, frameHost) {
  const site = frameHost || location.origin
  if (!/^https:\/\/(www\.)?checkmategaming\.com$/.test(site)) return
  const root = document.createElement('div')
  root.className = 'tv-footer-inner'
  const path = (d, fill = 'none') =>
    `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="${fill}" stroke="${fill === 'none' ? 'currentColor' : 'none'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path fill-rule="evenodd" d="${d}"/></svg>`
  const social = [
    [
      'X',
      'twitter.com/CMG_Esports',
      path(
        'M3 3h5.7l4.6 6.4L18.8 3H21l-6.7 7.8L22 21h-5.7l-5.1-6.9L5.2 21H3l7.2-8.3L3 3Zm3.2 1.5h1.7l11 15h-1.8Z',
        'currentColor',
      ),
    ],
    [
      'Instagram',
      'www.instagram.com/Cmg_esports/',
      path(
        'M8 3h8q5 0 5 5v8q0 5-5 5H8q-5 0-5-5V8q0-5 5-5Zm8 9a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM17.5 6.5v.2',
      ),
    ],
    [
      'Twitch',
      'twitch.tv/CMG_Esports',
      path(
        'M5 2h17v12l-5 5h-4l-4 4H6v-4H2V6Zm1.5 1.8v12.8H10v3l3-3h4l3.2-3.3V3.8ZM11 7h2v6h-2Zm5 0h2v6h-2Z',
        'currentColor',
      ),
    ],
    [
      'YouTube',
      'youtube.com/channel/UCqlQmQZTAMCl6FTGEY60MNg',
      path(
        'M12 4.4q7.4 0 9 1.1T22.6 12 21 18.5t-9 1.1-9-1.1T1.4 12 3 5.5t9-1.1ZM10 8.3v7.4l6-3.7Z',
        'currentColor',
      ),
    ],
    [
      'Discord',
      'discord.gg/Qh9fsKQ',
      path(
        'M5 5q2-1 4.2-1.4L10 5h4l.8-1.4Q17 4 19 5q3.7 5.6 3.7 12.3-2.4 2.1-5.7 3.1l-1.3-2.2 1.9-1.1-.5-.5q-5 2.3-10.2 0l-.5.5 1.9 1.1L7 20.4q-3.3-1-5.7-3.1Q1.3 10.6 5 5Zm5.4 7.7a1.9 2.2 0 1 0-3.8 0 1.9 2.2 0 1 0 3.8 0Zm7 0a1.9 2.2 0 1 0-3.8 0 1.9 2.2 0 1 0 3.8 0Z',
        'currentColor',
      ),
    ],
    [
      'Facebook',
      'facebook.com/CMGEsports',
      path(
        'M14 22v-9h3l.5-3.5H14V7q0-1.7 1.9-1.7H18V2.1L15.1 2q-5 0-5 5v2.5H7V13h3.1v9Z',
        'currentColor',
      ),
    ],
  ]
  const groups = [
    [
      'Play',
      [
        ['Arena', 'cmg-arena'],
        ['Cash matches', 'challenges'],
        ['XP matches', 'ladders'],
        ['Rankings', 'leaderboards'],
      ],
    ],
    [
      'Tournaments',
      [
        ['All tournaments', 'tournaments'],
        ['Free entry', 'free-tournaments'],
        ['Call of Duty', 'call-of-duty-tournament'],
        ['Fortnite', 'tournament/cross-console/fortnite-battle-royal'],
      ],
    ],
    [
      'CMG',
      [
        ['About CMG', 'about'],
        ['Store', 'store/'],
        ['News', 'articles'],
        ['Throwbacks', 'throwbacks'],
        ['Contact', 'contact'],
      ],
    ],
    [
      'Support',
      [
        ['Help center', 'faq'],
        ['Ticket center', 'tickets'],
      ],
    ],
  ]
  const link = ([label, route]) => `<a href="${site}/${route}" target="_top">${label}</a>`
  // A single-elimination bracket converges on the diamond in the mark.
  const bracket = `<svg class="tv-footer-bracket" aria-hidden="true" viewBox="0 0 120 168" fill="none">
    <path stroke="currentColor" stroke-width="1.5" d="M0 4H30V28H0 M0 48H30V72H0 M0 96H30V120H0 M0 140H30V164H0 M30 16H60V60H30 M30 108H60V152H30 M60 38H90V130H60 M90 84H111"/>
    <path class="tv-footer-path" stroke="currentColor" stroke-width="2" pathLength="1" d="M0 48H30V60H60V38H90V84H111"/>
    <path fill="currentColor" d="M111 77L118 84L111 91L104 84Z"/>
  </svg>`
  root.innerHTML = `<div class="tv-footer-grid">
    <div class="tv-footer-brand">
      <a class="tv-footer-logo" href="${site}/" target="_top" aria-label="CMG home"></a>
      ${bracket}
      <div class="tv-footer-social">${social.map(([label, url, icon]) => `<a href="https://${url}" target="_blank" rel="noopener noreferrer nofollow" title="${label}" aria-label="${label}">${icon}</a>`).join('')}</div>
      ${frameHost ? `<button type="button" class="tv-footer-game" data-view="pick" aria-haspopup="dialog"><strong>Choose game</strong>${path('m7 10 5 5 5-5')}</button>` : ''}
    </div>
    ${groups.map(([title, links]) => `<nav aria-label="${title}"><h2>${title}</h2>${links.map(link).join('')}</nav>`).join('')}
    <button class="tv-footer-top" type="button">${path('M12 21V3m-7 7 7-7 7 7')}Back to top</button>
  </div>
  <div class="tv-footer-legal">
    <span>© 2016–${new Date().getFullYear()} CheckMate Gaming LLC. All rights reserved.</span>
    ${link(['Terms of Service', 'terms'])}${link(['Privacy Policy', 'privacy'])}${link(['Cookie settings', 'cookie-settings'])}
    <p>All content, games titles, trade names and/or trade dress, trademarks, artwork and associated imagery are trademarks and/or copyright material of their respective owners.</p>
  </div>`
  const legal = footer.querySelector('.footer-middle .trademark-paragraph p')?.textContent.trim()
  if (legal) root.querySelector('.tv-footer-legal p').textContent = legal
  const marks = footer.querySelector('.logos-paragraph')
  if (marks) {
    const partners = document.createElement('div')
    partners.className = 'tv-footer-partners'
    for (const img of marks.querySelectorAll('img[alt]')) {
      const src = img.getAttribute('src') || img.dataset.originSrc
      if (
        !src ||
        !/^(?:https:\/\/(?:www\.)?checkmategaming\.com)?\/theme\/cmg2\/src\/images\/(?:comodo|paypal)\.(?:png|webp|avif)$/.test(
          src,
        )
      )
        continue
      const copy = new Image()
      copy.alt = img.alt
      copy.loading = 'lazy'
      copy.onerror = () => copy.remove()
      copy.src = src
      partners.append(copy)
    }
    root.querySelector('.tv-footer-brand').append(partners)
  }
  root.querySelector('.tv-footer-top').onclick = () => {
    const container = footer.closest('.mdl-layout__content')
    const scroller =
      container && container.scrollHeight > container.clientHeight ? container : window
    const top = document.querySelector('[data-tv-native], [data-tv-surface], #app')
    if (top) {
      const temporary = !top.hasAttribute('tabindex')
      if (temporary) top.tabIndex = -1
      top.focus({ preventScroll: true })
      if (temporary) top.removeAttribute('tabindex')
    }
    scroller.scrollTo(0, 0)
  }
  footer.append(root)
  footer.classList.add('tv-footer')
  return () => {
    root.remove()
    footer.classList.remove('tv-footer')
  }
}
