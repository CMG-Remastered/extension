// This file runs only on the MW4 lobby. CMG preloads its alert into a cached
// AudioBuffer, with a detached audio element as fallback. Track the specific
// file by identity so toggling after preload still works. Never mute a tab,
// change a volume setting, inspect response bodies or replace a request.
;(() => {
  const url = location.origin + '/theme/cmg2/src/audio/match-ready.mp3'
  const matches = src => src === url || src?.startsWith(url + '?')
  const muted = () => document.documentElement?.hasAttribute('data-tv-mute-ready')
  const encoded = new WeakSet(),
    decoded = new WeakSet(),
    silenced = new WeakSet()
  function wrap(proto, key, apply) {
    if (typeof proto?.[key] !== 'function') return
    proto[key] = new Proxy(proto[key], { apply })
  }
  wrap(Response.prototype, 'arrayBuffer', (read, response, args) => {
    const pending = Reflect.apply(read, response, args)
    if (matches(response.url))
      pending.then(
        data => encoded.add(data),
        () => {},
      )
    return pending
  })
  wrap(window.BaseAudioContext?.prototype, 'decodeAudioData', (decode, context, args) => {
    if (!encoded.has(args[0])) return Reflect.apply(decode, context, args)
    const callback = args[1]
    if (typeof callback === 'function')
      args[1] = function (buffer) {
        decoded.add(buffer)
        return callback.call(this, buffer)
      }
    const pending = Reflect.apply(decode, context, args)
    pending?.then(
      buffer => decoded.add(buffer),
      () => {},
    )
    return pending
  })
  wrap(window.AudioBufferSourceNode?.prototype, 'start', (start, node, args) => {
    // The source is single use. Leave its timing and ended event alone.
    if (decoded.has(node.buffer) && muted()) node.disconnect()
    return Reflect.apply(start, node, args)
  })
  wrap(HTMLMediaElement.prototype, 'play', (play, media, args) => {
    if (matches(media.src) && muted()) {
      if (!media.muted) {
        media.muted = true
        silenced.add(media)
      }
    } else if (silenced.delete(media)) media.muted = false
    return Reflect.apply(play, media, args)
  })
})()
