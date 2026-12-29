# CMG Remastered

An independent desktop extension for Checkmate Gaming. It reorganizes match rooms, adds searchable rules, and opens team and player details inside chat.

[Preview](https://cmg-remastered-privacy.pages.dev/home/) · [Install the manual release](https://cmg-remastered-privacy.pages.dev/help/) · [Privacy](https://cmg-remastered-privacy.pages.dev/) · [Changes](CHANGELOG.md)

**0.43.9 is in development.** The manual download is [0.43.8](https://cmg-remastered-privacy.pages.dev/source/). Google declined the store update under its [gambling policy](https://developer.chrome.com/docs/webstore/program-policies/regulated-goods-and-services). Manual installations require manual updates.

## Build

Run from the repository root with Python 3.12 or later. The build works offline and uses only the standard library.

```sh
python tools/build.py
```

Load `dist/extension` as an unpacked extension in Chrome or Brave. The same files go into the versioned ZIP under `dist/`. After editing a source file, rebuild, reload the extension, and refresh the CMG tab.

## Test

Use Node.js 24 for the browser tests. They run in temporary Chromium profiles with synthetic pages and intercepted requests. They require no CMG account.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm test
```

The tests check the packaged files, site access, Arena results and alerts, tournament prices, chat requests, and keyboard navigation in Matchfinder. They can't detect new markup on the live site. Run `npm run format:check` for formatting.

## Where to start

| Area                      | Entry point                                                                                        |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| Page access               | [Manifest](src/manifest.json) and [route generation](tools/routes.py)                              |
| CMG pages                 | [Content scripts](src/content/) and [page styles](src/styles/)                                     |
| Dashboard and Matchfinder | [Frame](src/frame/home.html), [board](src/frame/board.js), and [event handlers](src/frame/bind.js) |
| Packaging                 | [Build order](tools/build.py) and [style bundles](tools/styles.py)                                 |
| Browser fixtures          | [Tests](tests/browser/)                                                                            |

The extension can read and change supported pages on `checkmategaming.com` and `www.checkmategaming.com` over HTTPS. Sign-in, registration, password recovery, and deposit routes receive CSS only.

[Chat previews](src/content/chat-links.js) request team, player, or tournament details from CMG. Automatic previews default to off and apply to the open conversation. [Arena auto-accept](src/content/arena-ready.js) is a separate opt-in for one match. Only the [Arena sound control](src/content/ready-audio.js) runs in the page’s JavaScript context.

## Verify the manual release

In a separate checkout of the `v0.43.8` tag, run `python tools/build.py --verify`. It compares each packaged file with the [release checksums](releases/0.43.8.sha256). The published ZIP has this SHA-256 digest.

```text
65e8cfcd2d12afffeed900be34b305e5fbcaec161dad3cdcc41c72c7e98fcd69
```

Different compression libraries can produce different archive hashes from identical files. The individual checksums let you verify the contents independently.

## Credits

Created by Spikejones27. This project is unaffiliated with Checkmate Gaming. All rights reserved in original contributions. Third-party artwork and marks belong to their respective owners. The [fonts](assets/fonts/) and [flag artwork](src/styles/flags.css) carry their own licenses.
