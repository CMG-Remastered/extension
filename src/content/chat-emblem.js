// Local initials, not membership badges. The mark depends on the CMG id and
// first letter, so a repeated link is recognizable before a lookup completes.
// Only fixed path data goes into SVG. No profile text or external images.
const tvChatEmblem = (() => {
  // Original 14 by 16 jersey alphabet. The open counters keep their shape
  // when the emblem is rendered at the smallest size in a narrow chat.
  const alphabet = {
    A: 'M0 16 3 0H11L14 16H9.5L9 13H5L4.5 16ZM5.5 9H8.5L7.5 3H6.5Z',
    B: 'M0 0H11L14 3V6L12 8 14 10V13L11 16H0ZM4 3V6H9L10 5V4L9 3ZM4 10V13H9L10 12V11L9 10Z',
    C: 'M3 0H11L14 3V6H10V5L9 4H5L4 5V11L5 12H9L10 11V10H14V13L11 16H3L0 13V3Z',
    D: 'M0 0H10L14 4V12L10 16H0ZM4 4V12H8L10 10V6L8 4Z',
    E: 'M0 0H14V4H4V6.4H12V9.6H4V12H14V16H0Z',
    F: 'M0 0H14V4H4V7H12V11H4V16H0Z',
    G: 'M3 0H11L14 3V5H10L9 4H5L4 5V11L5 12H10V10H7V7H14V13L11 16H3L0 13V3Z',
    H: 'M0 0H4V6H10V0H14V16H10V10H4V16H0Z',
    I: 'M2 0H12V4H9V12H12V16H2V12H5V4H2Z',
    J: 'M3 0H14V13L11 16H3L0 13V9H4V11L5 12H9L10 11V4H3Z',
    K: 'M0 0H4V6H6L10 0H15L9 8 15 16H10L6 10H4V16H0Z',
    L: 'M0 0H4V12H14V16H0Z',
    M: 'M0 16V0H4L7 6 10 0H14V16H10V7L7 13 4 7V16Z',
    N: 'M0 16V0H4L10 9V0H14V16H10L4 7V16Z',
    O: 'M3 0H11L14 3V13L11 16H3L0 13V3ZM5 4 4 5V11L5 12H9L10 11V5L9 4Z',
    P: 'M0 0H11L14 3V8L11 11H4V16H0ZM4 4V7H9L10 6V5L9 4Z',
    Q: 'M3 0H11L14 3V12L13 13 15 16H3L0 13V3ZM5 4 4 5V11L5 12H8L6 9H10V5L9 4Z',
    R: 'M0 0H11L14 3V8L11 11 15 16H10L6 11H4V16H0ZM4 4V7H9L10 6V5L9 4Z',
    S: 'M3 0H14L13 4H4V6H11L14 9V13L11 16H0L1 12H10V10H3L0 7V3Z',
    T: 'M0 0H14V4H9V16H5V4H0Z',
    U: 'M0 0H4V11L5 12H9L10 11V0H14V13L11 16H3L0 13Z',
    V: 'M0 0H4L7 11 10 0H14L10 16H4Z',
    W: 'M0 0H4V9L7 4 10 9V0H14V16H10L7 11 4 16H0Z',
    X: 'M0 0H5L7 4 9 0H14L9.5 8 14 16H9L7 12 5 16H0L4.5 8Z',
    Y: 'M0 0H5L7 6 9 0H14L9 10V16H5V10Z',
    Z: 'M0 0H14V4L6 12H14V16H0V12L8 4H0Z',
    1: 'M2 3 6 0H10V12H13V16H1V12H6V5L2 7Z',
    2: 'M0 0H11L14 3V7L11 10H4V12H14V16H0V9L3 6H10V4H0Z',
    3: 'M0 0H11L14 3V6L12 8 14 10V13L11 16H0V12H10V10H4V6H10V4H0Z',
    4: 'M0 0H4V7H8V0H12V7H14V11H12V16H8V11H0Z',
    6: 'M3 0H14V4H4V6H11L14 9V13L11 16H3L0 13V3ZM4 9V12H10V9Z',
    7: 'M0 0H14V4L7 16H2L9 4H0Z',
    8: 'M3 0H11L14 3V6L12 8 14 10V13L11 16H3L0 13V10L2 8 0 6V3ZM4 3V6H10V3ZM4 10V13H10V10Z',
    9: 'M3 0H11L14 3V13L11 16H0V12H10V10H3L0 7V3ZM4 4V7H10V4Z',
  }
  alphabet[0] = alphabet.O
  alphabet[5] = alphabet.S
  const colors = [
    '#97eea5',
    '#bbadff',
    '#80dafa',
    '#ffa6ac',
    '#ffda75',
    '#ffc081',
    '#89edcf',
    '#9bb6ff',
  ]
  return ({ type, name, id }) => {
    const initial = name.toUpperCase().match(/[A-Z0-9]/)?.[0]
    if (!initial || !['team', 'profile'].includes(type)) return
    const ink = '#111b25',
      color = colors[Number(id.slice(-6)) % colors.length]
    const team = type === 'team'
    const field = team
      ? '<path fill="' +
        color +
        '" d="M24 1 46 7 42 31 24 47 6 31 2 7Z"/>' +
        '<path fill="' +
        ink +
        '" d="M24 4 43 9 40 28 24 41 8 28 5 9Z"/>' +
        '<path fill="' +
        color +
        '" d="M4 12 13 8 3 20ZM44 12 35 8 45 20ZM12 29 24 34 36 29 24 38Z"/>'
      : '<circle cx="24" cy="24" r="23" fill="' +
        color +
        '"/>' +
        '<path fill="' +
        ink +
        '" opacity=".16" d="M2 19 21 1A23 23 0 0 0 2 19ZM5 37 37 5 42 10 10 42ZM19 46 46 19A23 23 0 0 1 19 46Z"/>'
    const letter =
      '<path transform="translate(' +
      (team ? '17 10' : '16 13') +
      ') scale(' +
      (team ? '1.2' : '1.38') +
      ') skewX(-9)" fill="' +
      (team ? color : ink) +
      '" fill-rule="evenodd" d="' +
      alphabet[initial] +
      '"/>'
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">' + field + letter + '</svg>'
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
  }
})()

// Read the literal attribute from the inert response. Ignore generic icons,
// roster photos, and any resource that doesn't belong to this identity.
function tvChatPhoto(root, type, id) {
  const directory = type === 'team' ? 'team-logo' : type === 'profile' ? 'avatar' : null
  if (!directory) return
  const src = root.querySelector('.profile-avatar > img[src]')?.getAttribute('src')
  const photo = src?.match(
    /^(https:\/\/(?:www\.)?checkmategaming\.com)?\/resource\/(avatar|team-logo)\/([1-9]\d{0,15})\/\d{10}(?:\d{3})?(?:_[a-f0-9]{16})?\.(?:jpe?g|png|gif)$/,
  )
  if (photo && photo[2] === directory && photo[3] === id)
    return photo[1] ? src : location.origin + src
}
