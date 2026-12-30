# CMG Remastered extension

## Start a change

- Work in this Git repository. Check the remote, `git status -sb` and `git worktree list` before editing. Fetch the current base.
- Continue the branch and pull request for the same task. Otherwise start a short-lived branch from `origin/main`. Use a separate worktree for independent work when the checkout is busy. Preserve other sessions' edits, commits and build outputs.
- Edit source under `src/` and the relevant build tools or tests. Never edit generated files in `dist/`. Keep changes focused and commit working increments.

## Verify

- Use the [README](README.md#test) for setup. Run `npm run check` and `git diff --check` before pushing. Fix failures and repeat the checks on the final revision.
- Add regression coverage with synthetic fixtures. For UI changes, inspect the packaged extension in both themes at narrow and desktop widths. Include affected states such as missing artwork or long names. Distinguish fixture results from live testing.
- Review the diff and commit metadata for personal information. Keep session data, real account captures, credentials and generated ZIPs out of Git and public review comments.

## Finish

- For implementation work, push the scoped branch and open or update its pull request against `main`. Summarize the user-visible change, verification and any gaps. Follow the checks through completion and fix failures. Respect requests to keep work local.
- Require green checks and resolved review threads before merging. Keep user-facing changes under Unreleased in [the changelog](CHANGELOG.md) until release.
- A merge does not publish the extension. Leave versions, tags, checksums, release workflow pins and distribution channels alone unless preparing an authorized build or release. Use `python tools/build.py --verify` only with a matching release inventory.
