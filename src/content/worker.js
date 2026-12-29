chrome.action.onClicked.addListener(async tab => {
  try {
    await chrome.tabs.sendMessage(tab.id, 'toggle')
  } catch {
    await chrome.action.setTitle({
      tabId: tab.id,
      title: 'Open CMG Home, MW4 Arena, Matchfinder, Tournaments, Rankings or a team profile',
    })
  }
})
