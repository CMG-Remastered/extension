// Read public navigation only. Never follow a registration or payment link.
function tournamentSource(path) {
  const base = path.replace(/\/$/, '')
  const directory = {
    '/challenges': 'cash-games',
    '/ladders': 'xp-games',
    '/tournaments': 'directory',
  }[base]
  const series = { '/free-tournaments': 'free', '/elite': 'elite', '/throwbacks': 'throwbacks' }[
    base
  ]
  if (series && !document.querySelector('#' + base.slice(1) + '-page-container')) return
  if (!directory && !series && currentListing?.kind !== 'tournaments') return
  const gamePage = !directory && !series
  const lobby = () =>
    gamePage ? document.querySelector('#competition-lobby-tournaments-vue') : null
  function pager() {
    const pages = lobby()?.querySelectorAll('.pagination-component')
    if (pages?.length !== 1) return
    const root = pages[0]
    const label = root.querySelector('.pagination-count')?.textContent.trim()
    const arrow = side => {
      const matches = root.querySelectorAll(
        '.pagination-arrows > i[mi-name="chevron_' + side + '"]',
      )
      return matches.length === 1 ? matches[0] : null
    }
    const prev = arrow('left'),
      next = arrow('right')
    if (!prev || !next || !label || label.length > 80) return
    const disabled = el =>
      !!el.closest('a,button,form,label,[role=button],.disabled,[disabled],[aria-disabled=true]')
    const size = root.querySelector('select.pagination-select')
    const sizes =
      size && !size.form && !disabled(size)
        ? [...size.options]
            .filter(
              option =>
                !option.matches(':disabled') && ['10', '25', '50', '100'].includes(option.value),
            )
            .map(option => option.value)
        : []
    return {
      prev,
      next,
      size,
      state: { label, prev: !disabled(prev), next: !disabled(next), sizes, selected: size?.value },
    }
  }
  function schedule() {
    if (!gamePage) return
    const root = lobby()
    const filters = tvScheduleFilters(
      new URLSearchParams(location.search),
      root?.querySelector('.tournament-list-filters'),
    )
    const rankings = [...(root?.querySelectorAll('a[href]') || [])].some(
      a => a.origin === location.origin && a.pathname === base + '/leaderboards',
    )
    return {
      base,
      filters,
      rankings,
      pager: pager()?.state,
      loading: !!root?.matches('[v-cloak],[aria-busy=true]'),
    }
  }
  function collect() {
    const result = new Map()
    const quality = new Map()
    const clean = el => el?.textContent.replace(/\s+/g, ' ').trim() || ''
    const selector = directory ? '.game-card-cover a[href]' : 'a[href*="/tournament/"]'
    // Sponsored events outside the active lobby can be on another page
    // or excluded by CMG's filters, even when the lobby is empty.
    const scope =
      lobby() || (series && document.getElementById(base.slice(1) + '-page-container')) || document
    for (const link of scope.querySelectorAll(selector)) {
      const url = link.pathname.replace(/\/$/, '')
      if (link.origin !== location.origin || ((directory || series) && result.has(url))) continue
      if (directory) {
        if (!/^\/(?:tournament|wager|cash-matches|ladder)\/[\w-]+\/[\w-]+\/?$/.test(url)) continue
        const title = link
          .closest('.game-card-cover')
          .querySelector('.game-name')
          ?.textContent.trim()
        result.set(url, {
          url,
          query:
            directory === 'directory' && link.search
              ? tvScheduleQuery(new URLSearchParams(link.search))
              : '',
          title: title || url.split('/')[3].replaceAll('-', ' '),
          platform: link.textContent.trim(),
        })
        continue
      }
      if (series) {
        const item = link.closest('.tournament-block-wrapper')
        if (!item || !/^\/tournament\/[\w-]+\/[\w-]+\/[\w-]+-\d+\/?$/.test(url)) continue
        const title = item.querySelector('.tournament-name')?.textContent.trim()
        if (!title || title.includes('<%')) continue
        const textOnly = selector =>
          [...(item.querySelector(selector)?.childNodes || [])]
            .filter(node => node.nodeType === Node.TEXT_NODE)
            .map(node => node.textContent.trim())
            .filter(Boolean)
            .join(' ')
        const size = title.match(/\b\d+v\d+\b/i)?.[0] || ''
        const regions = [...item.querySelectorAll('.regions span')].map(clean).filter(Boolean)
        const region = regions.join(' + ')
        const entry = clean(item.querySelector('.cost'))
          .replace(/\s+entry$/i, '')
          .replace(/^(FREE|ELITE)$/, word => word[0] + word.slice(1).toLowerCase())
        const gameName = item.querySelector('.game-logo')?.alt || ''
        const platform = item.querySelector('.platform-logo')?.alt || ''
        const prize = textOnly('.prize-pool')
        const start =
          textOnly('.left-block') || clean(item.querySelector('.left-block .tournament-countdown'))
        result.set(url, {
          url,
          title,
          size,
          region,
          regions,
          entry,
          prize,
          start,
          gameName,
          platform,
        })
        continue
      }
      if (!url.startsWith(base + '/') || !/^[\w-]+-\d+\/?$/.test(url.slice(base.length + 1)))
        continue
      // CMG also links to events from chat, announcements and popups.
      // Never let an earlier ad displace the actual card for the same URL.
      const card = link.closest('.tournament-box,.featured-tournament-content')
      const table = link.closest('tr:has(.cmg-price-style)')
      const container =
        card || table || link.closest('article,.chat-notification-single,.popup-dialog-content')
      const score =
        card || table
          ? 3
          : container?.matches('article') && !/^play in our /i.test(clean(container))
            ? 2
            : 1
      const prior = quality.get(url)
      if (prior?.score > score) continue
      let lines = []
      for (let el = container || link; el && el !== document.body; el = el.parentElement) {
        const text = el.innerText?.trim() || ''
        if (
          text.length > 1100 ||
          [...el.querySelectorAll('a[href]')].some(
            a => a.pathname.startsWith(base + '/') && a.pathname.replace(/\/$/, '') !== url,
          )
        )
          break
        if (text)
          lines = text
            .split(/[\n\t]+/)
            .map(s => s.trim().replace(/\s+/g, ' '))
            .filter(Boolean)
        if (
          container ||
          /^play in our /i.test(text) ||
          el.matches('li,tr,nav,header,footer,section,main')
        )
          break
      }
      if (!lines.length) continue
      const find = re => lines.find(s => re.test(s)) || ''
      const cells = table?.cells
      const name = clean(table?.querySelector('a[href*="/tournament/"]:not(.view-link)')).split(
        /\s*\|\s*/,
      )
      const nativeTitle =
        clean(card?.querySelector('.tournament-name,.featured-tournament-info-top h4')) ||
        name.at(-1)
      const title =
        nativeTitle ||
        find(/^play in our\b|\b\d+v\d+\b.+|.+\b\d+v\d+\b/i) ||
        url.split('/')[4].replace(/-\d+$/, '').replaceAll('-', ' ').trim()
      const size = find(/^\d+v\d+$/i) || title.match(/\b\d+v\d+\b/i)?.[0] || ''
      const region =
        (name.length > 1 ? name[0] : '') ||
        find(/^(NA|EU|Worldwide|APAC|Latin America|North America|Europe|NA *\+ *EU)$/i)
      const feeLabel = lines.findIndex(line => /^entry(?:\s*\/\s*player)?$/i.test(line))
      const fee = clean(cells?.[5]) || (feeLabel >= 0 ? lines[feeLabel + 1] : '')
      const entry = /^(?:free(?: entry)?|elite|[\d.]+ credits?|\$[\d,.]+)$/i.test(fee)
        ? fee
        : find(/^(free entry|[\d.]+ credits?(?: ?\/ ?player)?)$/i)
      // Only an isolated schedule value belongs in the time column. The
      // display parser can also recover one explicit time from a promo.
      const day = clean(table?.querySelector('.start-date-day'))
      const hour = clean(table?.querySelector('.start-date-hour'))
      const countdown = clean(card?.querySelector('.starting-soon-timer')).match(
        /starts in\s*(\d+)m/i,
      )
      const start =
        (hour && [day, hour].filter(Boolean).join(' ')) ||
        clean(card?.querySelector('.start-date')) ||
        (countdown && 'Starts in ' + countdown[1] + ' min') ||
        find(
          /^(?:(?:[a-z]{3,9}\s+\d{1,2}|today|tomorrow|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?),?\s+)?\d{1,2}:[0-5]\d\s*(?:[ap]m\b\s*)?(?:[a-z]{2,5})?$/i,
        )
      // A standalone dollar value can also be the entry fee.
      const prize =
        clean(card?.querySelector('.prize-block .rectangle p')) ||
        clean(table?.querySelector('.cmg-price-style')) ||
        lines.find(
          (line, i) =>
            /^\$[\d,.]+$/.test(line) &&
            !(feeLabel >= 0 && i === feeLabel + 1) &&
            !(table && line === fee),
        ) ||
        ''
      const valueAfter = label => {
        const i = lines.findIndex(line => label.test(line))
        const value = i >= 0 ? lines[i + 1] : ''
        return /^\d+$/.test(value) ? value : ''
      }
      const enrolled = valueAfter(/^enrolled$/i)
      const capacity = valueAfter(/^max teams$/i)
      const status = find(
        /^(registration open|registration closed|in progress|check[ -]in open|completed|cancelled|canceled|full)$/i,
      )
      const perPlayer = !!table || lines.some(line => /^entry\s*\/\s*player$/i.test(line))
      if (title.includes('<%')) continue
      const completeness = [
        nativeTitle,
        size,
        region,
        entry,
        start,
        prize,
        enrolled,
        capacity,
        status,
      ].filter(Boolean).length
      if (prior?.score === score && prior.completeness >= completeness) continue
      quality.set(url, { score, completeness })
      result.set(url, {
        url,
        title,
        size,
        region,
        entry,
        start,
        prize,
        enrolled,
        capacity,
        status,
        perPlayer,
        guaranteed: !!table?.querySelector('.color-guaranteed'),
      })
    }
    return [...result.values()]
  }
  return {
    type: series ? 'collection=' + series : directory || 'events',
    page(direction) {
      if (!gamePage) return
      const current = pager()
      if (!current) return
      if (['prev', 'next'].includes(direction) && current.state[direction])
        current[direction].click()
      if (current.state.sizes.includes(direction) && current.size.value !== direction) {
        current.size.value = direction
        current.size.dispatchEvent(new Event('change', { bubbles: true }))
      }
    },
    visit(url) {
      if (!gamePage) return
      // Navigate from the CMG listing so its validated filters are
      // available to the event or standings page through its referrer.
      if (
        url === base + '/leaderboards'
          ? schedule().rankings
          : collect().some(row => row.url === url)
      )
        location.assign(url)
    },
    watch(send, close) {
      let timer, last
      function update() {
        timer = null
        if (location.pathname !== path) return close()
        const rows = collect()
        const options = {
          schedulePage: schedule(),
          pastWinners:
            series === 'elite' &&
            [...document.links].some(
              a => a.origin === location.origin && a.pathname === '/past-elite-winners',
            ),
        }
        const key = JSON.stringify([rows, options])
        if (key !== last) send(rows, options)
        last = key
      }
      const observer = new MutationObserver(() => {
        if (!timer) timer = setTimeout(update, 180)
      })
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
          'href',
          'v-cloak',
          'aria-busy',
          'aria-disabled',
          'disabled',
          'checked',
          'class',
        ],
      })
      update()
      return () => {
        observer.disconnect()
        clearTimeout(timer)
      }
    },
  }
}
