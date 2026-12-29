// One opt-in per open conversation. There is no persistent preference, chat
// archive or crawl of older messages. Only CMG URLs validated by tvChatLinks
// get a loader. Looking at a message never contacts a video or streaming site.
function tvChatAuto(cards) {
  const button=document.createElement('button')
  button.type='button'
  button.className='tv-chat-auto'
  button.setAttribute('role','switch')
  button.setAttribute('aria-checked','false')
  button.textContent='Auto-preview'
  button.setAttribute('aria-label','Auto-preview CMG links')
  button.title='Load public details for visible teams, profiles and tournaments until you close this chat.'
  const links=tvChatIndex(cards,button)
  const visible=new Set()
  const watched=new Set()
  const cache=new Map()
  let observer,timer,busy,thread,panel
  function inView(a) {
    if(!observer || document.hidden || !panel?.matches(':popover-open') || !thread?.contains(a)) return false
    const rect=a.getBoundingClientRect()
    const box=thread.getBoundingClientRect()
    return rect.width>0 && rect.height>0 && rect.bottom>box.top && rect.top<box.bottom
  }
  function onToggle(event) {
    if(event.newState==='closed') {
      links.close()
      disable()
    }
  }
  function schedule() {
    if(!observer || busy || timer || document.hidden || !visible.size) return
    timer=setTimeout(async()=>{
      timer=null
      if(!observer || document.hidden) return
      for(const a of visible) {
        const card=cards.get(a)
        if(!card?.load || !thread?.contains(a) || card.started) {
          visible.delete(a)
          continue
        }
        // A fast scroll can move the target after the last intersection report.
        if(!inView(a)) continue
        visible.delete(a)
        busy=card
        try { await card.load(true) }
        finally { busy=null; schedule() }
        break
      }
    },850)
  }
  function disable() {
    observer?.disconnect()
    observer=null
    clearTimeout(timer)
    timer=null
    visible.clear()
    watched.clear()
    cache.clear()
    busy?.controller?.abort()
    document.removeEventListener('visibilitychange',schedule)
    button.setAttribute('aria-checked','false')
  }
  function sync() {
    const targets=new Set()
    let current,canLoad=false
    for(const [a,card] of cards) {
      const pane=a.closest('.chat-window-messages')
      if(!pane?.closest('#chat-component[data-tv-panel=chat]:popover-open .chat-window:not(.minimized-window,.chat-panel-closed)')) continue
      current??=pane
      if(pane!==current || !card.load) continue
      canLoad=true
      if(!card.started) targets.add(a)
    }
    if(current!==thread) {
      disable()
      links.stop()
      panel?.removeEventListener('beforetoggle',onToggle)
      thread=current
      panel=thread?.closest('#chat-component')
      panel?.addEventListener('beforetoggle',onToggle)
    }
    if(!thread) return
    links.sync(thread,canLoad)
    if(!observer) return
    for(const a of watched) if(!targets.has(a)) {
      observer.unobserve(a)
      watched.delete(a)
      visible.delete(a)
    }
    for(const a of targets) if(!watched.has(a)) {
      watched.add(a)
      observer.observe(a)
    }
  }
  button.onclick=event=>{
    event.stopPropagation()
    if(!event.isTrusted || !thread?.isConnected) return
    if(observer) return disable()
    button.setAttribute('aria-checked','true')
    observer=new IntersectionObserver((entries,source)=>{
      if(observer!==source) return
      for(const entry of entries) {
        if(entry.isIntersecting && entry.intersectionRatio>=.5 && watched.has(entry.target)) visible.add(entry.target)
        else visible.delete(entry.target)
      }
      schedule()
    },{threshold:.5})
    document.addEventListener('visibilitychange',schedule)
    sync()
  }
  return {sync,visible:inView,cached(key){
    const hit=cache.get(key)
    return hit && performance.now()-hit.time<90000 ? hit.details : null
  },remember(key,details){
    if(cache.size>=16) cache.delete(cache.keys().next().value)
    cache.set(key,{time:performance.now(),details})
  },stop(){
    disable()
    links.stop()
    panel?.removeEventListener('beforetoggle',onToggle)
    panel=null
    thread=null
  }}
}

// A local index of the links CMG has already rendered. Build rows only
// while open, and jump to the original post without following its URL.
function tvChatIndex(cards,auto) {
  const root=document.createElement('div')
  root.className='tv-chat-library'
  const button=document.createElement('button')
  button.type='button'
  button.textContent='Links'
  button.setAttribute('aria-label','Shared links')
  button.setAttribute('aria-expanded','false')
  const menu=document.createElement('section')
  menu.hidden=true
  menu.setAttribute('aria-label','Links in this chat')
  const heading=document.createElement('strong')
  heading.textContent='Shared links'
  const list=document.createElement('div')
  list.className='tv-chat-jumps'
  menu.append(heading,auto,list)
  root.append(button,menu)
  let thread
  const rows=new Map()
  function refresh() {
    if(menu.hidden) return
    const recent=new Map()
    for(const a of thread.querySelectorAll('a[data-tv-chat-link]')) {
      if(!cards.has(a)) continue
      const key=a.href
      recent.delete(key)
      recent.set(key,a)
    }
    for(const [a,row] of rows) {
      if(recent.get(a.href)===a) continue
      if(document.activeElement===row) button.focus({preventScroll:true})
      row.remove()
      rows.delete(a)
    }
    let next=list.firstChild
    for(const a of [...recent.values()].reverse()) {
      let row=rows.get(a)
      if(!row) {
        row=document.createElement('button')
        row.type='button'
        row.title='Jump to message'
        row.dataset.kind=a.dataset.tvChatKind
        const name=document.createElement('strong')
        const description=document.createElement('small')
        row.append(cards.get(a).mark.cloneNode(),name,description)
        row.onclick=event=>{
          if(!event.isTrusted) return
          close()
          if(!thread?.contains(a) || cards.get(a)?.url!==a.href) return
          a.focus({preventScroll:true})
          a.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})
        }
        rows.set(a,row)
      }
      if(row.children[1].textContent!==a.dataset.tvChatName) row.children[1].textContent=a.dataset.tvChatName
      if(row.lastChild.textContent!==a.dataset.tvChatCaption) row.lastChild.textContent=a.dataset.tvChatCaption
      if(row!==next) list.insertBefore(row,next)
      next=row.nextSibling
    }
  }
  function outside(event) {
    if(!root.contains(event.target)) close()
  }
  function close() {
    if(menu.hidden) return
    menu.hidden=true
    button.setAttribute('aria-expanded','false')
    document.removeEventListener('pointerdown',outside,true)
    document.removeEventListener('focusin',outside,true)
    rows.clear()
    list.replaceChildren()
  }
  root.onclick=event=>event.stopPropagation()
  button.onclick=()=>{
    if(!menu.hidden) return close()
    menu.hidden=false
    button.setAttribute('aria-expanded','true')
    refresh()
    list.scrollTop=0
    document.addEventListener('pointerdown',outside,true)
    document.addEventListener('focusin',outside,true)
  }
  root.onkeydown=event=>{
    if(menu.hidden) return
    if(event.key==='Escape') {
      close()
      button.focus({preventScroll:true})
    } else if(event.key==='ArrowDown' || event.key==='ArrowUp') {
      const down=event.key==='ArrowDown'
      const sibling=down?event.target.nextElementSibling:event.target.previousElementSibling
      const wrap=down?list.firstChild:list.lastChild
      const target=list.contains(sibling)?sibling:wrap
      target?.focus()
    } else return
    event.stopPropagation()
    event.preventDefault()
  }
  return {close,sync(pane,canLoad){
    thread=pane
    if(auto.hidden===canLoad) auto.hidden=!canLoad
    const header=pane.parentElement.querySelector(':scope > .chat-window-header')
    const target=header?.querySelector(':scope > .close-chat-window:not(.minimize-window)')
    if(header) {
      if(root.parentNode!==header || root.nextSibling!==(target || null)) header.insertBefore(root,target || null)
    } else if(root.nextSibling!==pane) pane.before(root)
    refresh()
  },stop(){
    close()
    root.remove()
    thread=null
  }}
}
