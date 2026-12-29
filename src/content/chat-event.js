// Read CMG's server-rendered tournament details from inert template content.
function tvChatEvent(fragment, id) {
  const info = fragment.querySelector('#tournament-details-info-block')
  if (!info || typeof id !== 'string' || !/^[1-9]\d*$/.test(id)) return null

  // Language links and recommended events may refer to other tournaments.
  const share = info.dataset.shareUrl
  const bracket = fragment.querySelector('#tournament-details-bracket-app-vue')?.dataset
    .tournamentId
  const sharedId = share?.match(
    /^(?:https:\/\/(?:www\.)?checkmategaming\.com)?\/tournament\/[\w-]+\/[\w-]+\/[\w-]+-(\d+)\/?$/,
  )?.[1]
  if ((share ? sharedId : bracket) !== id || (bracket && bracket !== id)) return null

  const clean = value => (value || '').replace(/\s+/g, ' ').trim()
  // The game includes a community badge and entry rows include a label.
  const direct = el =>
    clean(
      Array.from(el?.childNodes || [], node => (node.nodeType === 3 ? node.data : '')).join(' '),
    )
  const fields = {}
  for (const row of info.querySelectorAll('.tournament-details-entry-info > p')) {
    const label = clean(row.querySelector(':scope > span')?.textContent).toUpperCase()
    if (label === 'ENTRY/PLAYER') fields.entry = direct(row)
    if (label === 'TEAM SIZE')
      fields.format = direct(row).replace(/^(\d+)\s*vs?\s*(\d+)$/i, '$1v$2')
  }
  const start = info.dataset.beginTimestamp || ''
  return {
    name:
      clean(info.dataset.name) ||
      clean(info.querySelector('.tournament-details-info-header > h4')?.textContent),
    game: direct(info.querySelector('.tournament-details-info-header > div > p:first-child')),
    format: fields.format || '',
    start: /^[1-9]\d{9}$/.test(start) ? start : '',
    entry: fields.entry || '',
    prize: clean(
      info.querySelector('.tournament-details-cover-prize > span:first-child')?.textContent,
    ),
  }
}
