const prize = 'tournament-details-tab-single-prize'
const podium = (place, medal, price) => `
  <div class="col-xs-12 col-sm-3 padding-0-10">
    <div class="${prize}">
      <p class="${prize}-place">${place}</p>
      <div class="${prize}-img"><img src="/${medal}-trophy.svg" alt="prize"></div>
      ${price ? `<p class="${prize}-price">${price}</p>` : ''}
    </div>
  </div>`

export const eventPath = '/tournament/cross-platform/call-of-duty-modern-warfare-4/sample-cup-42'
export const eventHtml = `<!doctype html>
  <style>
    body { margin: 0 }
    .col-xs-12 { width: 100%; float: left; box-sizing: border-box }
    .header-image { width: 400px; }
    .tournament-details-tab-prizes-content ul { display: flex }
    .tournament-details-tab-prizes-content li { margin-right: 20px }
    .tournament-details-tab-prizes-content h4 { text-transform: uppercase }
  </style>
  <main><div class="page-content">
  <div id="tournament-details-page-container" class="tournament-details-page">
    <div class="row"><div class="col-xs-12">
      <div id="tournament-details-info-block" class="col-xs-12">
        <div class="tournament-details-cover">
          <div class="tournament-details-cover-prize"><span>$40</span><span>PRIZE</span></div>
        </div>
        <div class="tournament-details-info">
          <div class="tournament-details-info-container">
            <div class="tournament-details-info-header"><h4>Sample Cup</h4></div>
            <div class="tournament-details-info-body">
              <div class="time-info-container">
                <div class="time-info"><div>Registration</div><div>Open now</div></div>
                <div class="time-info"><div>Start time</div><div>Friday 5 PM</div></div>
              </div>
              <div class="tournament-details-entry-info">
                <p><span>Entry/player</span>Free entry</p><p><span>Team size</span>3 vs 3</p>
                <p><span>Max teams</span>64</p><p><span>Enrolled</span>32</p><p class="hidden-xs"></p>
                <div class="elo-level"><span class="skill-level-title">Skill level</span>Amateur</div>
              </div>
            </div>
          </div>
          <a href="/tournament/another-cup-23"><img class="header-image" alt="Another cup"
            src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='360'/%3E"></a>
        </div>
        <div class="tournament-details-info-footer">
          <span class="tournament-counter">Starts in <span>2h 30m</span></span>
          <div class="enroll-now-container"><button class="tournament-details-enroll-now-button">Enroll now</button></div>
        </div>
      </div>
      <div class="mdl-tabs"><div class="tournament-details-page-switcher">
        <div class="tournament-details-page-switcher-list">
          <a class="tournament-details-tabs is-active" href="#info">Info</a>
          <a class="tournament-details-tabs" href="#rules">Rules</a>
        </div>
        <div id="info" class="mdl-tabs__panel tournament-details-tab-prizes is-active">
          <div id="tournament-details-prizes-vue">
            <div class="col-xs-12"><p class="tournament-details-tab-prize-warning">
              <span>Important</span> Final amounts are confirmed at seeding.
            </p></div>
            ${podium('1st', 'gold', '$32')}
            ${podium('2nd', 'silver', '$8')}
            ${podium('3rd', 'bronze')}
            <div class="col-xs-12"><div class="tournament-details-tab-prizes-content">
              <h2>Prize Claim</h2>
              <p>Claim within 12 hours of the final. Processing takes up to 48 hours.</p>
              <p>Players in these states are ineligible.</p>
              <ul><li>Arizona</li><li>Hawaii</li><li>Iowa</li><li>Mississippi</li><li>Montana</li><li>Nevada</li><li>South Dakota</li></ul>
              <h2>Legal Disclaimer</h2>
              <h3>General Online Tournament Rules</h3><p>Check the <a href="/terms">terms</a>.</p>
              <h4>How to Enter a Tournament</h4><p>Register a team.</p><p>Confirm the <strong>lineup</strong>.</p>
            </div></div>
          </div>
        </div>
      </div></div>
    </div></div>
  </div></div></main>`
