import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import test from 'node:test'
import { Script } from 'node:vm'

const folder = resolve('dist/extension')
const read = file => readFile(resolve(folder, file), 'utf8')

test('every packaged script parses as a classic script after concatenation', async () => {
  const scripts = (await readdir(folder)).filter(file => file.endsWith('.js'))
  assert.ok(scripts.includes('home.js'))
  for (const filename of scripts) new Script(await read(filename), { filename })
})

test('local dashboard art and fonts resolve inside the installed extension', async () => {
  const packaged = new Set(
    (await readdir(folder, { recursive: true })).map(name => name.replaceAll('\\', '/')),
  )
  const source = await Promise.all(['home.html', 'design.css', 'navigation.css'].map(read))
  const resources = source.join('\n').matchAll(/(?:src=|url\()\s*['"]?(public\/assets\/[\w./-]+)/g)
  const references = new Set(Array.from(resources, match => match[1]))
  assert.ok(references.has('public/assets/mw4-banner.webp'))
  assert.ok(references.has('public/assets/carbon-weave.svg'))
  for (const name of references) assert.ok(packaged.has(name), 'Missing ' + name)
})
