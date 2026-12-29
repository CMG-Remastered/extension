# CMG Remastered

An independent browser extension for Checkmate Gaming. This checkout contains the sources for the 0.43.8 manual release.

[Install guide](https://cmg-remastered-privacy.pages.dev/help/) · [Read the packaged code](https://cmg-remastered-privacy.pages.dev/source/) · [Privacy](https://cmg-remastered-privacy.pages.dev/)

## Reproduce the release

With Python 3.12, run the following in this directory. The build needs no account, network access or third-party Python packages.

```sh
python tools/build.py --verify
```

This checks the contents against [the 154 release file hashes](releases/0.43.8.sha256) and builds both `dist/extension/` and `dist/CMG-Remastered-0.43.8.zip`.

Published ZIP SHA-256

```text
65e8cfcd2d12afffeed900be34b305e5fbcaec161dad3cdcc41c72c7e98fcd69
```

Compression libraries can affect the ZIP hash. The file hashes cover the actual contents in the browser.

## Ownership

An independent project by Spikejones27. All rights reserved in original contributions. Checkmate Gaming and game publishers retain their respective marks and artwork. The [fonts](assets/fonts/) and [flag artwork](src/styles/flags.css) carry their own licenses.
