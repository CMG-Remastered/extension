import { eventHtml } from './event-fixture.mjs'

const pages = `<div class="pagination-component">
  <span class="rows-per-page">Rows per page: </span>
  <select class="pagination-select"><option>10</option><option>25</option><option>50</option></select>
  <span class="pagination-count">1 - 0 of 13</span>
  <span class="pagination-arrows"><i mi-name="chevron_left" class="material-icons disabled"></i>
    <i mi-name="chevron_right" class="material-icons"></i></span></div>`
const table = 'mdl-data-table mdl-js-data-table mdl-table-custom'
const panels = `<div id="admins" class="mdl-tabs__panel is-active">
  <div id="tournament_details_support" class="default-main-block">
    <div class="tournament-details-support-paragraph"><ul>
      <li>Match issues must be handled in your match chat. Open match details or choose My Matches in the chat menu.</li>
      <li>Use staff gamertags to verify staff identity only. Questions sent directly to a gamertag won't receive a response.</li>
    </ul></div>
    ${pages}
    <table class="${table}"><thead><tr><th>Staff Member</th><th>Social</th><th></th></tr></thead><tbody></tbody></table>
    ${pages}
  </div>
</div>
<div id="teams" class="mdl-tabs__panel"><div id="tournament_details_teams" class="col-xs-12">
  <div class="tournament-details-tab-rules-content"><div class="row"><div class="default-main-block tournament-teams-block">
    <table class="${table}"><thead><tr><th>Team</th><th></th></tr></thead>
    <tbody><tr class="tournament-team-info"><td><span class="team-name">LongTeamNameWithoutSpacesForNarrowPanels</span></td>
    <td><span class="expand-container"><span class="hidden-xs hidden-sm">Show roster</span><i class="cmgico cmgico-expand-more"></i></span></td></tr></tbody></table>
  </div></div></div>
</div></div>
<div id="free-agents" class="mdl-tabs__panel"><div id="tournament_details_free_agents" class="col-xs-12">
  <div class="tournament-details-tab-free-agents-content">
    <div class="row"><div class="action-button-block"><button class="mdl-button free-agent-assign-button-tournament">Register as Free Agent</button></div></div>
    <div class="row"><div class="default-main-block tournament-teams-block"><table class="${table}">
      <thead><tr><th>Free Agents</th><th>Contact</th><th>Win/Loss</th><th>Winnings</th><th>Trophies</th><th>Socials</th></tr></thead>
      <tbody><tr><td class="no-data" colspan="6">There are currently no free agents signed up for this tournament.</td></tr></tbody>
    </table></div></div>
  </div>
</div></div>`

function setup() {
  const find = selector => document.querySelector(selector)
  const skill = find('.skill-level-title')
  skill.insertAdjacentHTML(
    'beforeend',
    '<div class="skill-level-explainer"><button class="skill-level-explainer-button dynamic"><i>help_outline</i></button></div>',
  )
  find('.skill-level-explainer-button').onclick = function () {
    const old = find('.explainer-container')
    if (old) return old.remove()
    this.insertAdjacentHTML(
      'afterend',
      `<div class="explainer-container">
      <i class="material-icons close-icon">close</i><div class="title">Skill Level</div>
      <div class="content">Your skill level is assigned for each game based on wins, games played and earnings. It helps match players of similar skill.</div>
      <div class="note">Note: Members may only have one CMG account.</div>
      <div class="level-container">${[
        ['Novice', '#fe9d67', 'Novice, Amateur and Expert'],
        ['Amateur', '#bdbdbd', 'Amateur and Expert'],
        ['Expert', '#ffdd66', 'All Skill'],
      ]
        .map(
          ([name, color, tiers]) =>
            `<div class="level-row"><div class="level-icon"><div class="elo-skill-level-block">
          <span class="elo-skill-level" style="background-color:${color}">${name}</span>
          <div class="elo-skill-sub-level-block"></div></div></div>
          <div class="level-description">Eligible to play ${tiers} matches/tournaments.</div></div>`,
        )
        .join('')}</div></div>`,
    )
    find('.close-icon').onclick = () => find('.explainer-container').remove()
  }
  const staff = find('#admins tbody')
  let current = 1
  let size = 10
  function render() {
    for (const i of document.querySelectorAll('#admins [mi-name="chevron_left"]'))
      i.classList.toggle('disabled', current === 1)
    staff.innerHTML = Array.from(
      { length: Math.min(size, 13 - (current - 1) * size) },
      (_, i) => `<tr>
      <td><span class="staff-details-col"><img class="hidden-xs hidden-sm" alt="" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='36'%3E%3Ccircle cx='18' cy='18' r='18' fill='%23151d19'/%3E%3C/svg%3E">
        <div class="staff-member-details"><span class="name">${i === 1 ? 'TournamentStaffWithALongName' : 'Staff member ' + (i + 1)}</span><br><span class="position">Tournament support</span></div></span></td>
      <td>${i % 2 ? '<a class="network-icon" href="/social">X</a>' : ''}</td>
      <td><div><button class="mdl-button hidden-xs hidden-sm width-100 dark-button-secondary" id="activate-gamertags-button-${i}">Gamertags</button>
      <dialog class="cmg-dialog standard-dialog trophy-reset-dialog"><h4>Contact policy</h4></dialog></div><div><i class="hidden-lg hidden-md" id="activate-gamertags-button-${i}"></i></div></td>
    </tr>`,
    ).join('')
  }
  for (const s of document.querySelectorAll('#admins select')) {
    s.selectedIndex = -1
    s.onchange = () => {
      size = Number(s.value)
      current = 1
      render()
    }
  }
  for (const i of document.querySelectorAll('.pagination-arrows i')) {
    i.onclick = () => {
      current += i.getAttribute('mi-name') === 'chevron_left' ? -1 : 1
      render()
    }
  }
  render()
  staff.onclick = e => {
    if (e.target.matches('button')) e.target.nextElementSibling.showModal()
  }
  find('.expand-container').onclick = function () {
    const row = find('#teams .expanded-row')
    this.querySelector('i').className = 'cmgico cmgico-expand-' + (row ? 'more' : 'less')
    if (row) row.remove()
    else
      find('#teams tbody').insertAdjacentHTML(
        'beforeend',
        '<tr class="expanded-row"><td><div class="roster-user"><div class="member-name-gamertag"><div class="member-name"><a href="/profile/42">Sample player</a></div><div class="member-gamertag">Player ID</div></div></div></td><td></td></tr>',
      )
  }
  find('.free-agent-assign-button-tournament').onclick = () => {
    find('#free-agents tbody').innerHTML =
      '<tr><td><div class="profile-table-item"><span>SamplePlayerWithAnExtraLongName</span></div></td><td><div class="free-agents-contact-buttons"><button class="dark-button-primary">Contact</button></div></td><td>3 / 2</td><td>$12</td><td>2</td><td><a href="/social">Social</a></td></tr>'
  }
  for (const tab of document.querySelectorAll('.tournament-details-tabs'))
    tab.onclick = e => {
      e.preventDefault()
      find('.mdl-tabs__panel.is-active').classList.remove('is-active')
      find('.tournament-details-tabs.is-active').classList.remove('is-active')
      tab.classList.add('is-active')
      find(tab.hash).classList.add('is-active')
    }
}

export const peopleHtml =
  eventHtml
    .replace(
      'class="tournament-details-page-switcher-list"',
      'class="tabs mdl-tabs__tab-bar tournament-details-page-switcher-list"',
    )
    .replace('Friday 5 PM', '<span class="tournament-details-date-text">Dec 31st 5 PM EST</span>')
    .replace('Start time', 'Start time <div class="pull-right"><span>Friday</span></div>')
    .replace(
      '<div class="elo-level"><span class="skill-level-title">Skill level</span>Amateur</div>',
      '<p><span class="skill-level-title">Skill level</span>All Skills</p>',
    )
    .replace('tabs is-active" href="#info', 'tabs" href="#info')
    .replace('tab-prizes is-active', 'tab-prizes')
    .replace('<div id="info"', panels + '<div id="info"')
    .replace(
      'href="#rules">Rules</a>',
      `href="#rules">Rules</a>
    <a class="tournament-details-tabs" href="#brackets">Bracket</a>
    <a class="tournament-details-tabs" href="#free-agents">Free agents</a>
    <a class="tournament-details-tabs" href="#teams">Teams</a>
    <a class="tournament-details-tabs is-active" href="#admins">Admins</a>`,
    )
    .replaceAll(
      'class="tournament-details-tabs',
      'class="mdl-tabs__tab tabs-autoselect tournament-details-tabs',
    ) +
  `<style>
    .time-info-container .time-info > div:nth-of-type(2) span, .time-info .pull-right span {color:white}
    .tournament-details-entry-info .elo-level { width:calc(50% - 2px);text-align:center }
    .elo-skill-sub-level.one .level-dash:first-child {background-color:white}
    .tournament-details-support-paragraph, .default-main-block, .mdl-table-custom tbody tr, .mdl-table-custom th { background:#333;color:white }
    .tournament-teams-block { overflow-x: scroll }
    @media (max-width:767px) {
      .pagination-component .pagination-arrows {position:absolute;right:24px}
      .pagination-component .pagination-select {display:none}
    }
    .skill-level-explainer .explainer-container .level-container .level-row .level-icon {width:70px}
    .skill-level-explainer .explainer-container {background:#494949;max-width:500px;color:white}
    @media(max-width:992px) {.hidden-xs, .hidden-sm { display:none!important }}
  </style><script>(${setup})()</script>`
