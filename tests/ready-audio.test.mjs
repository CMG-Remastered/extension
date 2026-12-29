// Replay the shipped MAIN-world hooks without fetching or playing any media.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'

const origin = 'https://www.checkmategaming.com'
const ready = origin + '/theme/cmg2/src/audio/match-ready.mp3'
const attributes = new Set()
class Response {
  constructor(url) {
    this.url = url
  }
  arrayBuffer() {
    return (this.pending = Promise.resolve(new ArrayBuffer(0)))
  }
}
class BaseAudioContext {
  decodeAudioData(bytes, callback) {
    assert(bytes instanceof ArrayBuffer)
    const buffer = {}
    if (callback) return callback(buffer)
    return (this.pending = Promise.resolve(buffer))
  }
}
class AudioBufferSourceNode {
  constructor(buffer) {
    this.buffer = buffer
    this.events = []
  }
  disconnect() {
    this.events.push('disconnect')
  }
  start(...args) {
    this.events.push(['start', ...args])
  }
}
class HTMLMediaElement {
  constructor(src, muted = false) {
    this.src = src
    this.muted = muted
    this.plays = []
  }
  play() {
    this.plays.push(this.muted)
    return (this.pending = Promise.resolve())
  }
}
const filename = resolve(process.env.TV_HOME_DIR || 'dist/extension', 'ready-audio.js')
const realm = {
  Response,
  BaseAudioContext,
  AudioBufferSourceNode,
  HTMLMediaElement,
  location: { origin },
  document: { documentElement: { hasAttribute: name => attributes.has(name) } },
}
realm.window = realm
runInNewContext(await readFile(filename, 'utf8'), realm, { filename })

function checkStart(buffer, silent) {
  const source = new AudioBufferSourceNode(buffer)
  source.start(2, 0, 1)
  const expected = [['start', 2, 0, 1]]
  if (silent) expected.unshift('disconnect')
  assert.deepEqual(source.events, expected)
}
function checkPlay(media, silent) {
  const count = media.plays.length
  assert.equal(media.play(), media.pending)
  assert.deepEqual(media.plays.slice(count), [silent], media.src)
}
const context = new BaseAudioContext()
async function preload(url) {
  const response = new Response(url)
  const pending = response.arrayBuffer()
  assert.equal(pending, response.pending)
  const bytes = await pending
  const decoded = context.decodeAudioData(bytes)
  assert.equal(decoded, context.pending)
  return { bytes, buffer: await decoded }
}

const cached = await preload(ready)
const fallback = new HTMLMediaElement(ready)
const alreadyMuted = new HTMLMediaElement(ready, true)
checkStart(cached.buffer, false)
checkPlay(fallback, false)
attributes.add('data-tv-mute-ready')
checkStart(cached.buffer, true)
checkPlay(fallback, true)
checkPlay(alreadyMuted, true)
for (const [url, silent] of [
  [ready + '?v=3', true],
  [ready + '.bak', false],
  [origin + '/theme/cmg2/src/audio/chat.mp3', false],
  [ready.replace(origin, 'https://other.example'), false],
]) {
  const { bytes, buffer } = await preload(url)
  checkStart(buffer, silent)
  // A legacy callback may start playback before decodeAudioData returns.
  let calls = 0
  context.decodeAudioData(bytes, decoded => {
    calls++
    checkStart(decoded, silent)
  })
  assert.equal(calls, 1)
  checkPlay(new HTMLMediaElement(url), silent)
}
attributes.delete('data-tv-mute-ready')
checkStart(cached.buffer, false)
checkPlay(fallback, false)
checkPlay(alreadyMuted, true)
console.log(
  'Arena ready mute passed cached and callback decoding, media fallback, URL isolation and mute restoration',
)
