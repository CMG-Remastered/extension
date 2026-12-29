"""Build the unpacked extension and its deterministic distribution archive."""

import argparse
import json
import re
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import routes

import styles

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
DIST = ROOT / "dist"
FRAME_SCRIPTS = (
    "board",
    "tournaments",
    "footer",
    "home-schedule",
    "display",
    "header",
    "discovery",
    "bind",
)
DESIGN = (
    "base",
    "picker",
    "pages",
    "teams",
    "controls",
    "customization",
    "layout",
    "components",
    "match-setup",
    "rules",
    "lineups",
    "responsive",
    "profiles",
    "competition",
    "light",
    "focus",
)
CHAT = ("chat-event", "chat-details", "chat-auto", "chat-emblem", "chat-links", "mount")


def read(name):
    return (SRC / name).read_text(encoding="utf8")


def scripts(folder, *names):
    return "\n".join(read(f"{folder}/{name}.js") for name in names)


def frame(games, glyphs):
    def compact(data):
        return json.dumps(data, ensure_ascii=False, separators=(",", ":"))

    overrides = {name: f'<path d="{path}"/>' for name, path in glyphs.items()}
    return "\n".join(
        [
            "const games = " + compact(games),
            read("frame/icons.js").rstrip("\n"),
            "Object.assign(paths," + compact(overrides) + ")",
            scripts("frame", *FRAME_SCRIPTS),
        ]
    )


def assets(html, games):
    # Never sweep the working directory into the extension.
    paths = set(re.findall(r'src="(public/assets/[^"]+)"', html))
    paths.update(game["art"] for game in games)
    for font in (ROOT / "assets/fonts").iterdir():
        if re.fullmatch(r"(?:OFL-[\w-]+\.txt|[\w-]+\.woff2)", font.name):
            paths.add("public/assets/fonts/" + font.name)
    for path in sorted(paths):
        if not re.fullmatch(r"public/assets/(?:[\w-]+/)*[\w-]+\.(?:png|webp|jpg|woff2|txt)", path):
            raise ValueError(f"Unexpected asset path: {path}")
        yield path, (ROOT / path.removeprefix("public/")).read_bytes()


def assemble():
    manifest = json.loads(read("manifest.json"))
    games = json.loads(read("games.json"))
    glyphs = json.loads(read("glyphs.json"))
    listings = routes.listings_for(games)
    manifest["content_scripts"] = routes.content_scripts(listings)
    html = read("frame/home.html")
    files = {
        "manifest.json": json.dumps(manifest, indent=2),
        "listings.js": "const currentListing = "
        + json.dumps(listings, separators=(",", ":"))
        + r"[location.pathname.replace(/\/$/,'').split('/').slice(0,4).join('/')] || null",
        "worker.js": read("content/worker.js"),
        "review.js": "const briefingCSS = "
        + json.dumps(styles.briefing())
        + ";\n"
        + read("content/review.js"),
        **styles.bundles(glyphs),
        "arena.js": read("content/arena.js"),
        "native.js": read("content/native.js"),
        "mount.js": scripts("content", *CHAT),
        "party.js": scripts("content", "arena-ready", "party"),
    }
    for name in (
        *routes.MODULES,
        "ready-audio",
        "event",
        "rankings",
        "home-events",
        "home-party",
        "account",
        "promotions",
        "auto",
        "tournament-data",
        "arrival",
    ):
        files[f"{name}.js"] = read(f"content/{name}.js")
    files["arrival.css"] = styles.sheet("arrival")
    files["design.css"] = "\n".join(read(f"frame/design/{part}.css") for part in DESIGN)
    files["home.html"] = html
    files["home.js"] = frame(games, glyphs)
    files["navigation.css"] = "\n".join(map(styles.sheet, styles.NAVIGATION))
    for name in manifest["icons"].values():
        if not re.fullmatch(r"remastered-(16|32|48|128)\.png", name):
            raise ValueError(f"Unexpected icon name: {name}")
        files[name] = (ROOT / "icons" / name).read_bytes()
    files.update(assets(html, games))
    return {name: data.encode() if isinstance(data, str) else data for name, data in files.items()}


def archive(files):
    stream = BytesIO()
    with ZipFile(stream, "w") as output:
        for path, data in files.items():
            # Fix metadata so the checkout OS and time do not affect the hash.
            info = ZipInfo(path)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            output.writestr(info, data, compress_type=ZIP_DEFLATED)
    return stream.getvalue()


def write_extension(files, folder):
    for path in (folder.parent, folder, *folder.rglob("*")):
        if path.is_symlink() or getattr(path, "is_junction", lambda: False)():
            raise ValueError(f"Unexpected linked output: {path}")
        if path.is_file() and path.relative_to(folder).as_posix() not in files:
            raise ValueError(f"Move stale file out of the build directory: {path}")
    for name, data in files.items():
        target = folder / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--verify", action="store_true", help="Compare every file to this version's release"
    )
    args = parser.parse_args()
    files = assemble()
    version = json.loads(files["manifest.json"])["version"]
    if not re.fullmatch(r"\d+(?:\.\d+){0,3}", version):
        raise ValueError("Invalid extension version")
    if args.verify:
        expected = (ROOT / "releases" / f"{version}.sha256").read_text("utf8")
        actual = "".join(f"{sha256(files[name]).hexdigest()}  {name}\n" for name in sorted(files))
        if actual != expected:
            raise SystemExit("Files differ from the reference release")
    write_extension(files, DIST / "extension")
    data = archive(files)
    output = DIST / f"CMG-Remastered-{version}.zip"
    output.write_bytes(data)
    print(f"{output.name}  {len(files)} files  SHA-256 {sha256(data).hexdigest()}")


if __name__ == "__main__":
    main()
