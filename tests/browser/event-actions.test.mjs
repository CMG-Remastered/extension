import assert from 'node:assert/strict'
import test from 'node:test'
import { eventHtml, eventPath } from './event-fixture.mjs'
import { openFixture } from './extension.mjs'

const teammate = '.free-agent-assign-button-tournament'
const panel = '#chat-component[data-tv-panel="chat"]:popover-open'
const lobby = `<div id="chat-component" class="chat-component-container">
  <button class="chat-panel-open-button">Chat</button>
  <div class="chat-panel">
    <button class="chat-close-button">Close</button>
    <div class="chat-panel-content"><div class="chat-accordion">
      <div class="chat-accordion-menu">Chat Rooms</div>
      <div class="chat-accordion-content"><div class="chat-lobby-list-item">Team finder</div></div>
    </div></div>
  </div>
</div>`

async function tournament(t, selected = false) {
  const page = await openFixture(
    t,
    eventPath,
    eventHtml.replace(
      '<main>',
      `<style>
      @media(max-width:1024px){.mdl-layout__header{display:none}}
      .chat-component-container .chat-window .private-chat-name{color:white}
      </style>
      <header class="mdl-layout__header">${lobby}</header><main>`,
    ),
  )
  await page.locator('html[data-tv-navigation] [data-tv-surface=event]').waitFor()
  // Vue adds the signed-in action after the event. The site's lobby request
  // is ignored when an earlier conversation is still selected.
  await page.evaluate(
    ({ teammate, selected }) => {
      const footer = document.querySelector('.tournament-details-info-footer')
      footer.insertAdjacentHTML(
        'beforeend',
        '<button class="mdl-button free-agent-assign-button-tournament"><span>Find Teammates</span></button>',
      )
      const chat = document.querySelector('#chat-component')
      const list = chat.querySelector('.chat-panel')
      function select(name) {
        chat.querySelector('.chat-window')?.remove()
        const view = document.createElement('div')
        view.className = 'chat-window chat-panel-closed'
        view.innerHTML = `
          <div class="chat-window-header">
            <div><div class="private-chat-name"><span class="private-chat-name__name"></span></div></div>
            <div class="close-chat-window"></div>
          </div>
          <div class="chat-window-messages"><div class="chat-window-messages-wrapper"></div></div>
          <div class="chat-textarea-container"><textarea class="chat-window-input" placeholder="Type a message"></textarea></div>`
        view.querySelector('.private-chat-name__name').textContent = name
        view.querySelector('.close-chat-window').onclick = () => view.remove()
        chat.prepend(view)
      }
      function toggle(open) {
        list.classList.toggle('is-opened', open)
        chat.querySelector('.chat-window')?.classList.toggle('chat-panel-closed', !open)
      }
      if (selected) {
        select('A different conversation')
        chat.querySelector('textarea').value = 'Unsent draft'
      }
      chat.querySelector('.chat-accordion-menu').onclick = event =>
        event.currentTarget.classList.toggle('is-opened')
      chat.querySelector('.chat-lobby-list-item').onclick = () => {
        select('Team finder')
        if (list.classList.contains('is-opened')) toggle(true)
      }
      chat.querySelector('.chat-close-button').onclick = () => toggle(false)
      chat.querySelector('.chat-panel-open-button').onclick = () => {
        chat.dataset.toggles = String(Number(chat.dataset.toggles || 0) + 1)
        toggle(!list.classList.contains('is-opened'))
      }
      footer.querySelector(teammate).onclick = () => {
        if (chat.querySelector('.chat-window')) return
        setTimeout(() => {
          select('Team finder')
          toggle(true)
        }, 30)
      }
    },
    { teammate, selected },
  )
  return page
}

test('Find Teammates reveals CMG’s chosen lobby without toggling it closed', async t => {
  const page = await tournament(t)
  await page.locator(teammate + ' span').click()
  const chat = page.locator(panel)
  await chat.waitFor({ timeout: 2500 })
  assert.ok(await chat.locator('.chat-window').getByText('Team finder').isVisible())
  assert.equal(await chat.getAttribute('data-toggles'), null)
  await page.locator('.chat-window-input').fill('Unsent')
  await page.keyboard.press('Escape')
  await chat.waitFor({ state: 'hidden' })
  assert.ok(await page.locator(teammate).evaluate(el => el === document.activeElement))
  assert.equal(await page.locator('.chat-window-input').inputValue(), 'Unsent')
})

test('An existing chat keeps its draft until the player chooses a room', async t => {
  const page = await tournament(t, true)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => (document.documentElement.dataset.tvTheme = 'light'))
  await page.locator(teammate).press('Enter')
  const rooms = page.getByRole('group', { name: 'Chat rooms' })
  await rooms.waitFor({ timeout: 2500 })
  assert.equal(await page.locator('.chat-window-input').inputValue(), 'Unsent draft')
  await rooms.getByRole('button', { name: 'Team finder' }).press('Enter')
  await page
    .locator(panel + ' .chat-window')
    .getByText('Team finder')
    .waitFor({ timeout: 2500 })
  assert.equal(await page.locator(panel).getAttribute('data-toggles'), '1')
  assert.equal(await rooms.count(), 0)
  const chat = page.locator(panel)
  assert.ok(
    await chat
      .locator('.private-chat-name__name')
      .evaluate(
        el => getComputedStyle(el).color === getComputedStyle(el.closest('.chat-window')).color,
      ),
  )
  await chat.locator('.close-chat-window').press('Enter')
  await chat.getByRole('button', { name: 'Chat Rooms' }).press('Enter')
  await chat.getByRole('button', { name: 'Team finder' }).press('Enter')
  await chat.locator('.chat-window-input').fill('Testing the room')
  assert.equal(await chat.locator('.chat-window-input').inputValue(), 'Testing the room')
})

test('Late chat rooms become available without a second request and a failed selection never opens the old draft', async t => {
  const page = await tournament(t, true)
  await page.locator('.chat-lobby-list-item').evaluate(el => el.remove())
  await page.locator(teammate).click()
  const rooms = page.getByRole('group', { name: 'Chat rooms' })
  await rooms.getByText(/loaded any chat rooms/).waitFor()
  await page.locator('.chat-accordion-content').evaluate(el => {
    el.innerHTML = '<div class="chat-lobby-list-item">Lobby</div>'
  })
  await rooms.getByRole('button', { name: 'Lobby' }).click()
  await rooms.getByText(/couldn’t open/).waitFor()
  assert.equal(await page.locator(panel).count(), 0)
  assert.equal(await page.locator('.chat-window-input').inputValue(), 'Unsent draft')
  await page.keyboard.press('Escape')
  assert.equal(await rooms.count(), 0)
})

test('Tournament enrollment, free agent registration and tab actions still reach the native controls', async t => {
  const page = await tournament(t, true)
  await page.locator('.tournament-details-info-footer').evaluate(footer => {
    footer.insertAdjacentHTML(
      'beforeend',
      `
      <button id="assign-free-agent-button-1" class="free-agent-assign-button-tournament">Register as free agent</button>
      <dialog id="assign-free-agent-dialog-1" class="cmg-dialog standard-dialog">
        <h5 class="dialog-title">Free agent registration</h5>
        <div class="dialog-actions"><button>Cancel</button></div>
      </dialog>
      <dialog id="enrollment" class="cmg-dialog standard-dialog">
        <h5 class="dialog-title">Choose a team</h5>
        <div class="dialog-actions"><button>Cancel</button></div>
      </dialog>`,
    )
    footer.querySelector('#assign-free-agent-button-1').onclick = () =>
      footer.querySelector('#assign-free-agent-dialog-1').showModal()
    footer.querySelector('.tournament-details-enroll-now-button').onclick = () =>
      footer.querySelector('#enrollment').showModal()
    for (const button of footer.querySelectorAll('dialog button'))
      button.onclick = () => button.closest('dialog').close()
    document
      .querySelector('#info')
      .insertAdjacentHTML('afterend', '<div id="rules" class="mdl-tabs__panel">Match format</div>')
    for (const link of document.querySelectorAll('.tournament-details-tabs'))
      link.onclick = event => {
        event.preventDefault()
        for (const panel of document.querySelectorAll('.mdl-tabs__panel'))
          panel.classList.toggle('is-active', link.hash === '#' + panel.id)
      }
  })
  for (const [name, heading] of [
    ['Enroll now', 'Choose a team'],
    ['Register as free agent', 'Free agent registration'],
  ]) {
    await page.getByRole('button', { name }).click()
    const dialog = page.locator('dialog.cmg-dialog[open]')
    assert.ok(await dialog.getByText(heading).isVisible())
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    assert.equal(await dialog.count(), 0)
  }
  await page.locator('[href="#rules"]').click()
  assert.ok(await page.locator('#rules').isVisible())
  assert.ok(!(await page.locator('#info').isVisible()))
  await page.locator('[href="#info"]').click()
  assert.ok(await page.locator('#info').isVisible())
  assert.equal(await page.locator('.tv-event-rooms').count(), 0)
  assert.equal(await page.locator(panel).count(), 0)
})
