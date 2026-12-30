import assert from 'node:assert/strict'
import test from 'node:test'
import { openFixture } from './extension.mjs'

test('profile header picker and crop frame fit the dialog at every stage', async t => {
  const page = await openFixture(
    t,
    '/profile/42/example',
    `<!doctype html>
    <style>
      .upload-image-form .upload-image-croppie-block.zoom { display:flex; zoom:.4 }
      .croppie-container { width:100%; height:100% }
      .cr-boundary { position:relative; overflow:hidden; margin:auto }
      .croppie-container .cr-image { position:absolute; max-width:none }
      .cr-viewport { position:absolute; inset:0; margin:auto; border:2px solid white }
    </style>
    <main id="profile-page-container" class="user-profile" data-member-id="42">
      <div class="profile-header-data"><span class="profile-header-name">Example</span></div>
      <dialog open class="cmg-dialog standard-dialog">
        <h5 class="dialog-title">Upload Header</h5>
        <div class="dialog-content">
          <form class="upload-image-form">
            <div class="upload-image-croppie-block zoom">
              <div class="croppie-container">
                <div class="cr-boundary" style="width:1240px;height:400px">
                  <img class="cr-image" width="2280" height="600">
                  <div class="cr-viewport" style="width: 1140px; height: 300px"></div>
                </div>
                <div class="cr-slider-wrap"><input type="range" class="cr-slider"></div>
              </div>
            </div>
            <input type="file">
          </form>
          <p>Preferred image resolution: 1140x300</p><a class="text-danger">Remove</a>
        </div>
        <div class="dialog-actions">
          <div><button disabled>Update Image</button></div><div><button>Cancel</button></div>
        </div>
      </dialog>
    </main>`,
  )
  await page.locator('html[data-tv-view="native"]').waitFor()
  const dialog = page.locator('.standard-dialog')
  const file = dialog.locator('input[type=file]')
  const save = dialog.getByText('Update Image')
  const slider = dialog.locator('.cr-slider')
  async function checkNotice() {
    const notice = await dialog
      .locator('.dialog-content')
      .evaluate(el => getComputedStyle(el, '::after').content)
    assert.match(
      notice,
      /crops your image on this device.*sends the crop to CMG.*developer never receives your image/,
    )
  }
  await checkNotice()
  for (const width of [1440, 800, 390]) {
    await page.setViewportSize({ width, height: 800 })
    await save.evaluate(button => (button.disabled = true))
    assert.equal(await slider.isVisible(), false)
    assert.deepEqual(await file.boundingBox(), await dialog.locator('form').boundingBox())
    const frame = dialog.locator('.cr-viewport')
    const before = await frame.boundingBox()
    await save.evaluate(button => (button.disabled = false))
    assert.equal(await slider.isVisible(), true)
    await checkNotice()
    const crop = await frame.boundingBox()
    assert.equal(crop.width, before.width)
    assert.ok(Math.abs(crop.width / crop.height - 3.8) < 0.01)
    assert.equal((await dialog.locator('.cr-image').boundingBox()).width, 2280)
    const zoom = await slider.boundingBox()
    assert.ok(zoom.x + zoom.width < (await file.boundingBox()).x)
    for (const element of [dialog, dialog.locator('.upload-image-croppie-block')]) {
      assert.equal(await element.evaluate(el => el.scrollWidth > el.clientWidth), false)
    }
  }
  await page.setViewportSize({ width: 1440, height: 800 })
  const frame = dialog.locator('.cr-boundary')
  await dialog.evaluate(async el => {
    const source = document.createElement('canvas')
    source.width = 2280
    source.height = 600
    // A detailed image exceeds the limit with a fixed JPEG quality of 90.
    const context = source.getContext('2d')
    const pixels = context.createImageData(source.width, source.height)
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data[i] = (i * 17) % 256
      pixels.data[i + 1] = (i * 43) % 256
      pixels.data[i + 3] = 255
    }
    context.putImageData(pixels, 0, 0)
    const image = el.querySelector('.cr-image')
    image.src = source.toDataURL()
    await image.decode()
    image.style.transformOrigin = '1140px 300px'
    image.style.transform = 'translate3d(-760px,-200px,0px) scale(0.333333)'
    const range = el.querySelector('.cr-slider')
    range.min = '0.3333'
    range.max = '1.5'
    range.step = '0.0001'
    range.value = range.min
    el.querySelector('.croppie-container').dispatchEvent(new CustomEvent('update'))
  })
  const box = await frame.boundingBox()
  await page.mouse.click(box.x + 200, box.y + 90)
  assert.equal(await slider.inputValue(), '0.3333')
  await page.mouse.move(box.x + 200, box.y + 90)
  await page.mouse.down()
  await page.mouse.move(box.x + 230, box.y + 90)
  await page.mouse.up()
  assert.ok(Number(await slider.inputValue()) > 0.38)
  assert.ok(
    await frame.locator('img').evaluate(img => parseFloat(img.style.transformOrigin) < 1140),
  )

  const dimensions = await dialog.evaluate(async el => {
    const form = el.querySelector('form')
    const field = document.createElement('input')
    field.type = 'hidden'
    field.name = 'header'
    form.append(field)
    const square = document.createElement('canvas')
    square.width = square.height = 250
    field.value = square.toDataURL('image/jpeg', 0.9)
    const result = new Image()
    result.src = new FormData(form).get(field.name)
    await result.decode()
    field.value = result.src
    return [result.width, result.height, new FormData(form).get(field.name) === field.value]
  })
  assert.deepEqual(dimensions, [1140, 300, true])
  assert.equal(await page.evaluate(() => sessionStorage.getItem('cmgr.header.42')), null)
  // Remount the entire dialog without firing another Croppie update.
  await dialog.evaluate(el => el.replaceWith(el.cloneNode(true)))
  await checkNotice()
  // CMG calls form.submit() directly. Inspect Chromium's serialized request
  // and the response page using the local fixture, with no live requests.
  const request = page.waitForRequest(req => req.method() === 'POST')
  await dialog.evaluate(async el => {
    await el.querySelector('.cr-image').decode()
    const form = el.querySelector('form')
    form.method = 'POST'
    form.enctype = 'multipart/form-data'
    const avatar = document.createElement('canvas')
    avatar.width = avatar.height = 250
    form.elements.header.value = avatar.toDataURL('image/jpeg', 0.9)
    setTimeout(() => form.submit(), 100)
  })
  const post = await request
  const body = post.postDataBuffer().toString()
  assert.ok(post.postDataBuffer().length < 51000)
  const bytes = Buffer.from(body.match(/data:image\/jpeg;base64,([a-zA-Z0-9+/=]+)/)[1], 'base64')
  const marker = bytes.indexOf(Buffer.from('ffc0001108', 'hex'))
  assert.ok(marker >= 0)
  assert.equal(bytes.readUInt16BE(marker + 7), 1140)
  assert.equal(bytes.readUInt16BE(marker + 5), 300)
  await dialog.locator('.dialog-actions button:disabled').waitFor()
  await page.locator('html[data-tv-view="native"]').waitFor()
  assert.equal(await page.evaluate(() => sessionStorage.getItem('cmgr.header.42')), null)
})
