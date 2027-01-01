"""Build host-scoped content script registrations from the game catalog."""

import re
from urllib.parse import urlsplit

HOSTS = ("www.checkmategaming.com", "checkmategaming.com")
LOBBY = "cmg-arena/call-of-duty-modern-warfare-4"
ROOM = "cmg-arena/matches/"
MODULES = (
    "footer",
    "ladder-match",
    "match-history",
    "team-history",
    "activity",
    "profile",
    "resources",
    "switcharoo",
    "elite-winners",
    "entry",
    "room",
    "management",
    "arena-sections",
    "legal",
    "store",
    "destinations",
    "rules",
)
DASHBOARD = (
    "listings",
    "account",
    "promotions",
    "home-events",
    "home-party",
    "mount",
    "review",
    "tournament-data",
    "auto",
)
NATIVE = (
    "listings",
    "account",
    "promotions",
    "mount",
    "arena",
    "party",
    "event",
    "rankings",
    *MODULES,
    "native",
)


def listings_for(games):
    listings = {}
    for game in games:
        for kind, links in game["sourceLinks"].items():
            for link in links:
                url = urlsplit(link["url"])
                if (
                    url.scheme != "https"
                    or url.netloc != HOSTS[0]
                    or not re.fullmatch(r"/(wager|ladder|tournament)/[\w-]+/[\w-]+", url.path)
                    or url.path.split("/")[-1] != game["slug"]
                    or url.path in listings
                ):
                    raise ValueError(f"Unexpected or duplicate listing: {url.path}")
                info = dict(id=game["id"], name=game["name"], kind=kind, platform=link["platform"])
                listings[url.path] = info
                if kind == "cash":
                    listings[url.path.replace("/wager/", "/cash-matches/")] = info
    return listings


def exact(*pages):
    """Match optional trailing slashes and queries without matching descendants."""
    return [page + suffix for page in pages for suffix in ("", "/", "?*", "/?*")]


def on_cmg(paths):
    return [f"https://{host}/{path}" for host in HOSTS for path in paths]


def registration(urls, *, css=(), scripts=(), start=False, exclude=(), main=False):
    entry = {"matches": urls}
    if exclude:
        entry["exclude_matches"] = exclude
    if css:
        entry["css"] = [f"{name}.css" for name in css]
    if scripts:
        entry["js"] = [f"{name}.js" for name in scripts]
    if main:
        entry["world"] = "MAIN"
    entry["run_at"] = "document_start" if start else "document_end"
    return entry


def content_scripts(listings, games):
    indexes = [path[1:] for path in listings]
    home = on_cmg(
        [
            "",
            "?*",
            "home",
            "home?*",
            "home/",
            "home/?*",
            "dashboard",
            "dashboard?*",
            "dashboard/",
            "dashboard/?*",
            *exact(
                *indexes,
                "tournaments",
                "challenges",
                "ladders",
                "free-tournaments",
                "throwbacks",
                "elite",
            ),
        ]
    )
    pages = exact(
        "team-manage",
        "team-create-new",
        "faq",
        "articles",
        "about",
        "contact",
        "tickets",
        "mailbox",
        "store",
        "terms",
        "privacy",
        "search",
        "call-of-duty-tournament",
        "switcharoo",
        "past-elite-winners",
        "account-manage",
        "bank",
        "calling-cards",
        "cmg-arena",
        LOBBY,
        f"{LOBBY}/matches",
        f"{LOBBY}/ranking",
        f"{LOBBY}/ranks",
    )
    details = [
        "matches-ladder-*-match-view-*",
        ROOM + "*",
        "cmg-arena/ladders/*/rules*",
        "ladder/*/*/rules*",
        "team/*",
        "profile/*/*",
        "matchfinder-ladder-*,create-match*",
        "matchfinder-*-ladder-*,accept-match*",
        "articles,p-*",
        "article/*.htm*",
        "calling-cards/*",
        "member/elite/packages/*",
        "join-ladder-*",
    ]
    events = [path[1:] + "/*" for path, item in listings.items() if item["kind"] == "tournaments"]
    history = exact(
        *(
            "my-matches" + tab
            for tab in ("", "/all", "/tournaments", "/wagers", "/ladders", "/arena")
        )
    )
    native = on_cmg([*pages, *details, *events, *exact("leaderboards"), *history])
    auth = exact(
        "login", "register", "password-reset-options", "login-forgot-psw", "login-forgot-psw-sms"
    )

    # An artwork bundle can narrow a page registration, never extend its scope.
    def art(*prefixes, pages=()):
        return [
            url
            for url in native
            if (path := url.split("/", 3)[-1]).startswith(prefixes)
            or path.removesuffix("?*").rstrip("/") in pages
        ]

    operators = {game["id"] for game in games if game["familyId"] == "call-of-duty"}
    match_art = {"match-operator": [], "match-controller": []}
    for path, item in listings.items():
        if item["kind"] in ("cash", "xp"):
            name = "match-operator" if item["id"] in operators else "match-controller"
            match_art[name].append(path[1:])

    return [
        registration(home + native, css=["arrival"], scripts=["arrival"], start=True),
        registration(on_cmg(exact(LOBBY)), scripts=["ready-audio"], main=True, start=True),
        registration(home, css=["review"], scripts=DASHBOARD),
        *[
            registration(on_cmg(exact(*paths)), css=[name])
            for name, paths in match_art.items()
            if paths
        ],
        registration(native, css=["native"], scripts=NATIVE, exclude=home),
        registration(art(ROOM), css=["arena-maps", "flags"]),
        registration(art("profile/", "team/", "team-manage"), css=["roster-art"]),
        registration(on_cmg(auth), css=["auth"], start=True),
        registration(on_cmg(exact("payments/create")), css=["deposit"], start=True),
        registration(on_cmg(exact("cookie-settings")), css=["cookie-settings"], start=True),
        registration(
            art("team/", "my-matches", ROOM, pages=("cmg-arena", LOBBY)), css=["mw4-hero"]
        ),
        registration(art(ROOM, "profile/", pages=(LOBBY,)), css=["arena-covers"]),
        registration(art("profile/", "my-matches"), css=["game-covers"]),
    ]
