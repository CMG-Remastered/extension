import assert from 'node:assert/strict'
import test from 'node:test'
import { eventHtml, eventPath } from './event-fixture.mjs'
import { openFixture } from './extension.mjs'

function friend(name, status, time) {
  return `<div class="chat-preview-friend accepted-friend availability-container-${status}">
    <div class="chat-preview-image friend-image"><img class="friend-image">
      <div class="availability-icon-container"><div class="availability-icon availability-icon-${status}"></div></div>
    </div>
    <div class="chat-preview-info"><span class="chat-preview-name friend-name">${name}</span>
      <img class="remove-friend-icon" alt="Delete" title="Remove Friend">
    </div>
    <div class="availability-description-container"><div class="availability-description">${time}</div></div>
  </div>`
}

const sidebar = `<style>
  .chat-accordion-menu {position:relative}
  .chat-accordion-content {overflow:hidden}
  .chat-component-container .chat-preview-friend {display:flex;padding:12px 16px;width:100%;position:relative}
  .chat-component-container .chat-preview-friend .availability-description {float:right;text-transform:capitalize}
  .chat-component-container .chat-preview-friend .remove-friend-icon {width:15px}
</style>
<div id="chat-component" class="chat-component-container">
  <button class="chat-panel-open-button">Chat</button>
  <div class="chat-panel is-opened"><button class="chat-close-button" hidden>Close</button>
  <div class="chat-panel-content">
    <div class="chat-accordion">
      <div class="chat-accordion-menu is-opened">Friends List</div>
      <div class="chat-accordion-content"><div class="friends-list-container">
        <div class="add-friend"><input placeholder="Username"><button><img alt="Add"></button></div>
        <span class="second-level-friendlist-item">
          ${friend('Alder', 'online', 'online')}
          ${friend('LongUsernameWithoutAnySpacesOrBreaks', 'offline', '12 minutes')}
        </span>
      </div></div>
    </div>
    <div class="chat-accordion">
      <div class="chat-accordion-menu friend-requests-menu is-opened">Friend Requests</div>
      <div class="chat-accordion-content">
        <div class="chat-accordion second-level">
          <div class="chat-accordion-menu second-level is-opened">Received <div class="unseen-chats-number">1</div></div>
          <div class="chat-accordion-content second-level"><span>
            <div class="chat-preview-friend friend-awaiting-acceptance">
              <img class="awaiting-acceptance-invitation-image" alt="Invitation">
              <div class="invitation-content"><a href="/profile/12"><strong>Onyx</strong></a> has invited you to their friends list!</div>
              <button class="invitation-action-button"><img alt="accept"></button>
              <button class="invitation-action-button"><img alt="decline"></button>
            </div>
          </span></div>
        </div>
        <div class="chat-accordion second-level">
          <div class="chat-accordion-menu second-level is-opened">Sent</div>
          <div class="chat-accordion-content second-level"><span>
            <div class="chat-preview-friend pending-friend">
              <div class="chat-preview-image avatar-image"><img class="friend-image"></div>
              <div class="chat-preview-info"><a class="chat-preview-name friend-name" href="/profile/17">Cedar</a>
                <img class="remove-friend-icon" alt="Delete">
              </div>
            </div>
          </span></div>
        </div>
      </div>
    </div>
  </div></div>
</div>`

test('friend actions keep chat, removal and requests distinct in the packaged panel', async t => {
  const page = await openFixture(t, eventPath, eventHtml + sidebar)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const panel = page.locator('#chat-component:popover-open')
  const first = panel.locator('.accepted-friend').first()
  const actions = first.getByRole('button', { name: 'Actions for Alder' })
  await actions.waitFor()
  await page.evaluate(() => document.fonts.ready)
  await panel.evaluate(chat => {
    window.calls = []
    chat.querySelector('.chat-close-button').onclick = () =>
      chat.querySelector('.chat-panel').classList.remove('is-opened')
    const row = chat.querySelector('.accepted-friend')
    row.onclick = () => window.calls.push('message')
    row.querySelector('.remove-friend-icon').onclick = event => {
      event.stopPropagation()
      const dialog = document.createElement('dialog')
      dialog.className = 'cmg-dialog standard-dialog slot-dialog remove-friend-dialog'
      dialog.open = true
      dialog.innerHTML = `<h5 class="dialog-title">Remove Friend</h5>
        <div class="dialog-content">Are you sure you want to remove ALDER as a friend?</div>
        <div class="dialog-actions">
          <div><button class="dialog-confirm-button">Yes</button></div>
          <div><button class="dialog-confirm-button">No</button></div>
        </div>`
      dialog.onclick = e => {
        e.stopPropagation()
        if (e.target.matches('button')) {
          window.calls.push(e.target.textContent)
          dialog.remove()
        }
      }
      row.append(dialog)
    }
    chat.querySelector('.pending-friend img.remove-friend-icon').onclick = () =>
      window.calls.push('cancel')
    chat.querySelector('.add-friend button').onclick = () => window.calls.push('add')
    for (const button of chat.querySelectorAll('.invitation-action-button'))
      button.onclick = () => window.calls.push(button.querySelector('img').alt)
  })
  const calls = () => page.evaluate(() => window.calls)
  const options = first.locator('.tv-friend-options:popover-open')
  for (const theme of ['light', 'dark']) {
    await page.evaluate(theme => (document.documentElement.dataset.tvTheme = theme), theme)
    for (const width of [1280, 360]) {
      await page.setViewportSize({ width, height: 720 })
      assert.equal(await panel.locator('.remove-friend-icon:visible').count(), 0)
      assert.ok(
        await panel.locator('.chat-panel-content').evaluate(el => el.scrollWidth <= el.clientWidth),
      )
      const row = panel.locator('.accepted-friend').last()
      const name = await row.locator('.friend-name').boundingBox()
      const status = await row.locator('.availability-description').boundingBox()
      const more = await row.getByRole('button', { name: /Actions/ }).boundingBox()
      assert.ok(status.y >= name.y + name.height && status.x === name.x)
      assert.ok(more.width >= 40 && more.height >= 40 && name.x + name.width < more.x)
      await actions.click()
      const menu = await options.boundingBox()
      assert.ok(
        menu.x > 0 && menu.x + menu.width <= width && menu.y >= 0 && menu.y + menu.height <= 720,
      )
      await page.keyboard.press('Escape')
      await options.waitFor({ state: 'hidden' })
      assert.ok(await actions.evaluate(el => el.matches(':focus')))
    }
  }
  assert.deepEqual(await calls(), [])
  await actions.press('Enter')
  await page.keyboard.press('Tab')
  assert.ok(await options.getByText('Remove friend').evaluate(el => el.matches(':focus')))
  await page.keyboard.press('Tab')
  await options.waitFor({ state: 'hidden' })
  await actions.press('Enter')
  await options.getByText('Remove friend').click()
  const dialog = panel.getByRole('dialog', { name: 'Remove friend' })
  assert.ok(
    await dialog.getByRole('button', { name: 'Cancel' }).evaluate(el => el.matches(':focus')),
  )
  await page.keyboard.press('Tab')
  assert.ok(
    await dialog.getByRole('button', { name: 'Remove' }).evaluate(el => el.matches(':focus')),
  )
  await page.keyboard.press('Escape')
  assert.ok(await actions.evaluate(el => el.matches(':focus')))
  await actions.click()
  await options.getByText('Message').click()
  await first.getByRole('button', { name: 'Message Alder' }).press('Space')
  await panel.getByRole('button', { name: 'Add friend' }).click()
  await panel.getByRole('button', { name: 'Accept' }).click()
  await panel.getByRole('button', { name: 'Decline' }).click()
  await panel.getByRole('button', { name: 'Cancel request to Cedar' }).click()
  assert.deepEqual(await calls(), [
    'No',
    'message',
    'message',
    'add',
    'accept',
    'decline',
    'cancel',
  ])

  await first.locator('.friend-name').evaluate(el => (el.textContent = 'Maple'))
  await first.getByRole('button', { name: 'Actions for Maple' }).click()
  await options.getByText('Remove friend').click()
  await dialog.getByRole('button', { name: 'Remove' }).click()
  assert.equal((await calls()).at(-1), 'Yes')
  await page.keyboard.press('Escape')
  await panel.waitFor({ state: 'hidden' })
  assert.equal(
    await page.locator('.tv-friend-tools, .friend-name[role], [data-tv-elapsed]').count(),
    0,
  )
})
