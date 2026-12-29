import assert from 'node:assert/strict'
import { access } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright'

export async function openFixture(t, path, html) {
  const extension = resolve(process.env.TV_HOME_DIR || 'dist/extension')
  await access(resolve(extension, 'manifest.json'))
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  })
  t.after(() => context.close())
  const page = context.pages()[0]
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  t.after(() => assert.deepEqual(errors, []))
  page.setDefaultTimeout(10000)

  // Only the initial document is served. No live CMG requests are allowed.
  const url = new URL(path, 'https://www.checkmategaming.com').href
  await context.route(/^https?:/, route => {
    const request = route.request()
    return request.isNavigationRequest() && request.url() === url
      ? route.fulfill({ contentType: 'text/html', body: html })
      : route.abort()
  })
  await page.goto(url)
  return page
}
