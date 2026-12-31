# CMG Remastered

An independent desktop extension for Checkmate Gaming. It reorganizes match rooms, adds searchable rules, and opens team and player details inside chat.

[**Install from the Chrome Web Store**](https://chromewebstore.google.com/detail/cmg-remastered/gkgoifmpbdhlpflekdpnmmkaoafmfhge) · [Install guide](https://cmg-remastered-privacy.pages.dev/help/) · [Preview](https://cmg-remastered-privacy.pages.dev/home/) · [Privacy](https://cmg-remastered-privacy.pages.dev/) · [Changes](CHANGELOG.md)

Chrome and Brave update the store version automatically. If you installed a ZIP, disable that copy before installing from the store.

You can [inspect the packaged files](https://cmg-remastered-privacy.pages.dev/source/) before installing. The extension includes cash match listings, acceptance controls and Arena estimates.

## Build

Run from the repository root with Python 3.12 or later. The build works offline and uses only the standard library.

```sh
python tools/build.py
```

Load `dist/extension` as an unpacked extension in Chrome or Brave. The same files go into the versioned ZIP under `dist/`. After editing a source file, rebuild, reload the extension, and refresh the CMG tab. To [verify a published version](#verify-the-manual-release), use its tag and checksums.

## Test

Use Node.js 24 for the browser tests. They run in temporary Chromium profiles with synthetic pages and intercepted requests. They require no CMG account.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run check
```

This runs the same formatting, build, unit and Chromium checks as GitHub. The tests cover packaged files, site access, ads, Arena, tournaments, chat and Matchfinder. They can't detect new markup on the live site.

## Development

Start a short-lived branch from the latest `main`. Add a regression test for the behavior you changed and record visible changes under [Unreleased](CHANGELOG.md). Run `npm run check` before opening a pull request. Include the steps to reproduce a fix and the widths and themes you checked for a layout change.

Merging updates the source. Publishing a signed ZIP and submitting to the Chrome Web Store are separate steps.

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

Download **CMG-Remastered-0.43.13.zip** from the [GitHub release](https://github.com/CMG-Remastered/extension/releases/tag/v0.43.13) for a manual install. This copy requires manual updates.

From the download folder, check the ZIP against GitHub’s signed release record with the [GitHub CLI](https://cli.github.com/manual/gh_release_verify-asset).

```sh
gh release verify-asset v0.43.13 CMG-Remastered-0.43.13.zip --repo CMG-Remastered/extension
```

The [release workflow](.github/workflows/release.yml) runs on `main`, rebuilds the pinned release tag, and checks the files and final ZIP before creating a draft. You can also verify the workflow’s signed build record.

```sh
gh attestation verify CMG-Remastered-0.43.13.zip --repo CMG-Remastered/extension --signer-workflow CMG-Remastered/extension/.github/workflows/release.yml
```

To rebuild independently, run `python tools/build.py --verify` in a separate checkout of the [v0.43.13 tag](https://github.com/CMG-Remastered/extension/tree/v0.43.13). It compares each packaged file with the [release checksums](releases/0.43.13.sha256). The published ZIP has this SHA-256 digest.

```text
8d37707e6c12f8b6e4c7ae622f6ab6cb8d29821253612d01e852623cdc9f6925
```

Different compression libraries can produce different archive hashes from identical files. The individual checksums let you verify the contents independently.

## Credits

Created by **Grappe Koolaid**.

This project is unaffiliated with Checkmate Gaming. All rights reserved in original contributions. Third-party artwork and marks belong to their respective owners. The [fonts](assets/fonts/) and [flag artwork](src/styles/flags.css) carry their own licenses.
