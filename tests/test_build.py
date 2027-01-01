"""Regression checks for the exact extension files loaded by Chromium."""

import json
import sys
import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

import build  # noqa: E402
import routes  # noqa: E402


class ExtensionBuild(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.files = build.assemble()
        cls.manifest = json.loads(cls.files["manifest.json"])
        cls.groups = cls.manifest["content_scripts"]

    def test_repeatable_package_matches_unpacked_extension(self):
        binary = build.archive(self.files)
        self.assertEqual(binary, build.archive(build.assemble()))
        with tempfile.TemporaryDirectory() as work, ZipFile(BytesIO(binary)) as package:
            folder = Path(work) / "unpacked"
            build.write_extension(self.files, folder)
            self.assertEqual(package.namelist(), list(self.files))
            for name in package.namelist():
                self.assertEqual(package.read(name), (folder / name).read_bytes(), name)

    def test_stale_output_stops_build_before_overwrite(self):
        with tempfile.TemporaryDirectory() as work:
            folder = Path(work) / "unpacked"
            folder.mkdir()
            (folder / "worker.js").write_bytes(b"old")
            (folder / "session.json").touch()
            with self.assertRaisesRegex(ValueError, "stale file"):
                build.write_extension(self.files, folder)
            self.assertEqual((folder / "worker.js").read_bytes(), b"old")

    def test_only_declared_resources_ship(self):
        declared = {"manifest.json", "home.js", "navigation.css", "design.css"}
        declared.add(self.manifest["background"]["service_worker"])
        declared.update(self.manifest["icons"].values())
        for group in self.groups + self.manifest["web_accessible_resources"]:
            for key in ("css", "js", "resources"):
                declared.update(group.get(key, []))
        other = {path for path in self.files if not path.startswith("public/assets/")}
        self.assertSetEqual(declared, other)
        for name, data in self.files.items():
            if name.endswith(".css"):
                self.assertNotIn(b"tv-icon:", data, name)
                self.assertNotIn(b"public/assets/data:", data, name)
        for name in ("native.css", "review.css", "auth.css", "deposit.css", "cookie-settings.css"):
            self.assertEqual(self.files[name].count(b"data:font/woff2;base64,"), 2, name)

    def test_match_art_is_scoped_to_the_listing_and_game_family(self):
        games = json.loads(build.read("games.json"))
        expected = {}
        for game in games:
            name = (
                "match-operator.css"
                if game["familyId"] == "call-of-duty"
                else "match-controller.css"
            )
            for path, listing in routes.listings_for([game]).items():
                if listing["kind"] in ("cash", "xp"):
                    for url in routes.on_cmg(routes.exact(path[1:])):
                        expected[url] = name

        actual = {}
        for group in self.groups:
            for name in group.get("css", []):
                if b"--tv-match-art:" not in self.files[name]:
                    continue
                self.assertIn(
                    b'[data-tv-review]{--tv-match-art:url("data:image/webp;', self.files[name]
                )
                for url in group["matches"]:
                    self.assertNotIn(url, actual)
                    actual[url] = name
        self.assertEqual(actual, expected)

    def test_site_access_is_limited_to_cmg(self):
        self.assertEqual(self.manifest["manifest_version"], 3)
        for key in (
            "permissions",
            "optional_permissions",
            "host_permissions",
            "optional_host_permissions",
        ):
            self.assertNotIn(key, self.manifest)
        for group in self.groups + self.manifest["web_accessible_resources"]:
            self.assertFalse(group.get("all_frames"))
            for pattern in group["matches"]:
                self.assertRegex(pattern, r"^https://(?:www\.)?checkmategaming\.com/")
                if group.get("js"):
                    self.assertNotRegex(
                        pattern.split("/", 3)[3],
                        r"^(\*|login|register|password-reset|payments/|cookie-settings)",
                    )
        exposed = [
            path
            for group in self.manifest["web_accessible_resources"]
            for path in group["resources"]
        ]
        self.assertEqual(exposed, ["home.html"])

    def test_page_world_is_limited_to_the_lobby_audio_hook(self):
        main = [group for group in self.groups if group.get("world") == "MAIN"]
        self.assertEqual(len(main), 1)
        self.assertEqual(main[0]["js"], ["ready-audio.js"])
        self.assertEqual(
            set(main[0]["matches"]),
            {
                f"https://{host}/cmg-arena/call-of-duty-modern-warfare-4{suffix}"
                for host in ("checkmategaming.com", "www.checkmategaming.com")
                for suffix in ("", "/", "?*", "/?*")
            },
        )

    def test_catalog_cannot_add_another_host(self):
        games = json.loads(build.read("games.json"))
        first = games[0]["sourceLinks"]["tournaments"][0]
        first["url"] = first["url"].replace("www.checkmategaming.com", "other.example")
        with self.assertRaisesRegex(ValueError, "listing"):
            routes.listings_for(games)

    def test_assets_cannot_escape_the_asset_directory(self):
        for path in ("public/assets/../secret.png", "public/assets/session.json", "local.key"):
            with self.subTest(path=path), self.assertRaisesRegex(ValueError, "asset path"):
                list(build.assets("", [{"art": path}], []))
