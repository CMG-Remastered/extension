// Only the public schedule facets may travel to the extension frame or
// come back from a referring listing. Never copy an entire query string.
function tvScheduleFilters(params, controls) {
  const groups = [
    [
      'region',
      'Regions',
      'region',
      { global: 'Worldwide', na_eu: 'NA + EU', na: 'NA', eu: 'EU', latam: 'Latin America' },
    ],
    ['team', 'Team size', 'team-size', { solo: 'Solo', duo: 'Duo', squad: 'Squad' }],
    [
      'category',
      'Category',
      'category',
      { general: 'General', elite: 'Elite', free: 'Free', guaranteed: 'Guaranteed' },
    ],
    [
      'skill-level',
      'Skill level',
      'skill-level',
      Object.fromEntries(
        ['Novice', 'Amateur', 'Expert'].flatMap(rank =>
          [1, 2, 3].map(level => [rank.toLowerCase() + level, rank + ' ' + level]),
        ),
      ),
    ],
  ]
  const filters = []
  for (const [key, title, prefix, labels] of groups) {
    const values = params.getAll(key)
    const requested = values.length === 1 ? values[0].split(',') : []
    const valid =
      new Set(requested).size === requested.length &&
      requested.every(code => Object.hasOwn(labels, code))
    const selected = valid ? requested : []
    const options = []
    for (const [code, label] of Object.entries(labels)) {
      const id = 'tournament-' + prefix + '-' + code.replace('_', '-')
      const input = controls?.querySelector('input[type=checkbox]#' + id)
      if (input || selected.includes(code) || (!controls && selected.length)) {
        options.push({
          code,
          label,
          disabled: !!input?.closest(':disabled,[aria-disabled=true],.disabled'),
        })
        if (!values.length && input?.checked) selected.push(code)
      }
    }
    if (options.length) filters.push({ key, title, options, selected })
  }
  return filters
}

function tvScheduleQuery(params) {
  const query = new URLSearchParams()
  for (const { key, selected } of tvScheduleFilters(params))
    if (selected.length) query.set(key, selected.join(','))
  return query.size ? '?' + query : ''
}
