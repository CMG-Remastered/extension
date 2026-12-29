"""Assemble shared controls once and keep large images on their intended routes."""

import base64
import re
from functools import cache
from pathlib import Path

from routes import MODULES

ROOT = Path(__file__).resolve().parents[1]
STYLES = ROOT / "src/styles"
FRAME = ROOT / "src/frame"
CONTROLS = (
    "account",
    "notifications",
    "chat",
    "promotions",
    "dialogs",
    "announcements",
    "match-dialogs",
    "arena-ready",
)
SECTIONS = (
    "event",
    "rankings",
    "party",
    "teams",
    "purchases",
    *MODULES,
    "mailbox",
    "ladder-rosters",
    "team-results",
    "tickets",
    "site-search",
    "game-library",
    "profile-teams",
    "profile-scheduled",
    "profile-achievements",
    "arena-queue",
    "arena-stats",
    "veto",
    "ribbons",
    "bracket",
    "settings",
    "wallet",
    "create-ladder",
)
NAVIGATION = (
    "navigation",
    "tournament-list",
    "match-board",
    "shell",
    "home-play",
    "footer",
    "appearance",
    "display",
    "select",
    "motion",
)
MIME = {".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2"}


def sheet(name):
    # The footer is shared between the extension frame and CMG's own document.
    folder = FRAME if name in NAVIGATION else STYLES
    return (folder / f"{name}.css").read_text("utf8")


def data_uri(mime, data):
    return f"data:{mime};base64,{base64.b64encode(data).decode('ascii')}"


@cache
def image(name):
    path = ROOT / "artwork" / name
    if not path.exists():
        path = ROOT / "assets" / name
    return data_uri(MIME[path.suffix], path.read_bytes())


def briefing():
    return (
        sheet("briefing")
        .replace("public/assets/cmg-logo.png", image("cmg-logo.png"))
        .replace("public/assets/cmg-camo.svg", image("cmg-camo.svg"))
    )


def artwork():
    def variable(name):
        return f'--tv-{Path(name).stem}:url("{image(name)}");'

    def covers(names, separator=""):
        return "html[data-tv-view=native]{" + separator.join(map(variable, names)) + "}"

    shared = ("maps/mw4-reactor-u92.webp", "maps/mw4-nyc.webp")
    scenes = []
    for scene in sorted((ROOT / "artwork/maps").glob("mw4-*.webp")):
        path = "maps/" + scene.name
        url = f"var(--tv-{scene.stem})" if path in shared else f'url("{image(path)}")'
        scenes.append(
            f'html[data-tv-view=native] [data-tv-scene="{scene.stem}"]'
            f"{{--tv-scene:{url};--tv-scene-width:900px}}"
        )
    posters = [
        "optimized/bo4-thumb.webp",
        "optimized/bo6-thumb.webp",
        "optimized/catalog-85-art.webp",
    ]
    posters.extend(
        f"clean-team-art/{game}-clean.webp" for game in ("bo4", "bo6", "bo7", "mw3", "mw4")
    )
    roster = [variable(path).replace("-clean:", "-poster:") for path in posters]
    return {
        "mw4-hero.css": covers(["highres/mw4-hero.webp"]),
        "arena-covers.css": covers(shared),
        "game-covers.css": covers(["maps/mw3-highrise.webp", "maps/bo7-cortex.webp"]),
        "flags.css": sheet("flags"),
        "arena-maps.css": "\n".join(scenes),
        "roster-art.css": "html[data-tv-view=native]{" + "\n".join(roster) + "}",
    }


def bundles(glyphs):
    def icon(match):
        svg = (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" '
            'stroke="black" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'
            f'<path d="{glyphs[match[1]]}"/></svg>'
        )
        return data_uri("image/svg+xml", svg.encode())

    def embed(css, *, images=True):
        css = re.sub(r"tv-icon:([a-z-]+)", icon, css)
        if not images:
            return css
        for name in ("cmg-logo.png", "cmg-camo.svg", "mw4-banner.webp"):
            if name in css:
                css = css.replace(name, image(name))
        return css.replace("tv-chat-mw4.webp", image("optimized/mw4-thumb.webp"))

    review = sheet("review")
    for font in ("instrument-sans-variable.woff2", "barlow-condensed-semibold.woff2"):
        review = review.replace(font, image("fonts/" + font))
    fonts = "\n".join(line for line in review.splitlines() if line.startswith("@font-face"))
    controls = "\n".join(map(sheet, CONTROLS))
    shared = "\n".join(map(sheet, ("appearance", "select", "motion")))
    base = sheet("arena") + sheet("team")
    native = "\n".join([embed(sheet("native")), embed(controls), *map(sheet, SECTIONS)])
    return {
        "review.css": "\n".join([embed(review), embed(controls), sheet("create"), shared]),
        **artwork(),
        "auth.css": fonts + "\n" + embed(sheet("auth")),
        "deposit.css": fonts + "\n" + sheet("deposit"),
        "cookie-settings.css": fonts + "\n" + sheet("cookie-settings"),
        "native.css": fonts + "\n" + base + "\n" + embed(native, images=False) + "\n" + shared,
    }
