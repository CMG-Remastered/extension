// The same image opens a confirmation on a friend and immediately cancels
// a sent request. Keep both Vue handlers and the row's native chat action.
function tvChatFriends(chat, temporary, capture) {
  const controls = new Map()
  let confirmation

  function portrait(image) {
    if (image?.matches('.chat-panel .chat-preview-friend img.friend-image'))
      temporary(image, 'data-tv-missing', String(!image.naturalWidth))
  }
  for (const event of ['error', 'load'])
    chat.addEventListener(event, e => portrait(e.target), capture)

  function actions(icon, accepted) {
    const tools = document.createElement('span')
    tools.className = 'tv-friend-tools'
    const trigger = document.createElement('button')
    trigger.type = 'button'
    tools.append(trigger)
    tools.onclick = event => event.stopPropagation()
    if (accepted) {
      const options = document.createElement('div')
      options.className = 'tv-friend-options'
      options.popover = 'auto'
      options.innerHTML = `
        <button type="button" autofocus>Message</button>
        <button type="button">Remove friend</button>`
      trigger.popoverTargetElement = options
      tools.append(options)
      options.onclick = event => {
        if (!event.target.matches('button')) return
        options.hidePopover()
        if (event.target === options.firstElementChild) icon.closest('.accepted-friend')?.click()
        else icon.click()
      }
      tools.addEventListener('focusout', event => {
        if (!tools.contains(event.relatedTarget) && options.matches(':popover-open'))
          options.hidePopover()
      })
    } else {
      trigger.textContent = 'Cancel'
      trigger.onclick = () => icon.click()
    }
    icon.after(tools)
    controls.set(icon, tools)
    return tools
  }

  function sync() {
    for (const [icon, tools] of controls) {
      if (chat.contains(icon) && icon.nextElementSibling === tools) continue
      tools.remove()
      controls.delete(icon)
    }
    const add = chat.querySelector('.friends-list-container .add-friend')
    if (add) {
      const input = add.querySelector('input')
      const button = add.querySelector('button')
      if (input) temporary(input, 'aria-label', 'Friend’s username')
      if (button) temporary(button, 'aria-label', 'Add friend')
    }
    for (const row of chat.querySelectorAll('.chat-panel .chat-preview-friend')) {
      const accepted = row.classList.contains('accepted-friend')
      if (!accepted && !row.matches('.pending-friend')) continue
      portrait(row.querySelector('img.friend-image'))
      const name = row.querySelector('.friend-name')
      const icon = row.querySelector('.chat-preview-info > img.remove-friend-icon')
      if (!name || !icon) continue
      const player = name.textContent.trim()
      if (accepted && name.matches('span')) {
        temporary(name, 'role', 'button')
        temporary(name, 'tabindex', '0')
        temporary(name, 'aria-label', 'Message ' + player)
      }
      const status = row.querySelector('.availability-description')
      if (status)
        temporary(
          status,
          'data-tv-elapsed',
          String(/^\d+ (minutes?|hours?|days?|weeks?)$/i.test(status.textContent.trim())),
        )
      const tools = controls.get(icon) || actions(icon, accepted)
      temporary(
        tools.firstElementChild,
        'aria-label',
        (accepted ? 'Actions for ' : 'Cancel request to ') + player,
      )
    }
    // Vue inserts a plain [open] dialog inside the row. Focus the safe
    // choice, keep Tab inside it and return to the same player on cancel.
    const dialog = chat.querySelector(
      '.chat-panel .accepted-friend dialog.remove-friend-dialog[open]',
    )
    if ((confirmation?.dialog ?? null) === dialog) return
    if (confirmation && !dialog) {
      const { trigger } = confirmation
      const fallback = chat.querySelector('.add-friend input')
      const target = trigger?.isConnected ? trigger : fallback
      target?.focus({ preventScroll: true })
    }
    confirmation = null
    if (!dialog) return
    const buttons = dialog.querySelectorAll('.dialog-actions button.dialog-confirm-button')
    if (buttons.length !== 2 || buttons[1].textContent.trim() !== 'No') return
    const trigger = dialog.closest('.accepted-friend').querySelector('.tv-friend-tools > button')
    confirmation = { dialog, trigger, remove: buttons[0], cancel: buttons[1] }
    temporary(dialog, 'aria-label', 'Remove friend')
    temporary(dialog, 'aria-modal', 'true')
    temporary(buttons[0], 'aria-label', 'Remove')
    temporary(buttons[1], 'aria-label', 'Cancel')
    buttons[1].focus({ preventScroll: true })
  }

  return {
    sync,
    blockOutsideClick(event) {
      if (!confirmation || confirmation.dialog.contains(event.target)) return false
      event.preventDefault()
      event.stopImmediatePropagation()
      return true
    },
    handleKey(event) {
      // Let Chromium dismiss the nested popover without closing chat.
      if (event.key === 'Escape' && chat.querySelector('.tv-friend-options:popover-open'))
        return true
      if (!confirmation || !['Escape', 'Tab'].includes(event.key)) return false
      event.preventDefault()
      event.stopImmediatePropagation()
      const { cancel, remove } = confirmation
      if (event.key === 'Escape') cancel.click()
      else if (event.target === cancel) remove.focus()
      else cancel.focus()
      return true
    },
    dispose() {
      for (const tools of controls.values()) tools.remove()
    },
  }
}
