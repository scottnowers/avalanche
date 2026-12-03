# Contributing

Avalanche is a personal project maintained in spare time. Issues and pull requests are
welcome; responses may be slow, and not every idea will fit. It will stay a sideloaded
extension: proposals that need the Chrome Web Store, a server, or an account are out of
scope.

## Reporting a problem

- **A site is broken or an ad gets through.** Almost always this belongs to a filter list,
  not to Avalanche. Check whether uBlock Origin Lite has the same problem. If it does, report
  it to the list (EasyList, uAssets). If only Avalanche has it, open an issue with the URL,
  your containment level and which categories are enabled.
- **A bug in the extension.** Include your Chrome version, the commit you built, steps to
  reproduce, and anything shown on the Avalanche card in `chrome://extensions` (the
  "Errors" button and the service worker console).
- **A security issue.** Do not open a public issue. See [SECURITY.md](SECURITY.md).

## Setup

```sh
git clone https://github.com/scottnowers/avalanche.git
cd avalanche
make bootstrap-dev
make build
```

`make bootstrap-dev` needs Node 22.6+ and installs pnpm (through Corepack), dependencies,
[pre-commit](https://pre-commit.com) and a pre-push hook. Then load `apps/extension/dist`
as described in the [README](README.md#load-into-chrome).

## Making a change

1. Branch from `main`.
2. `make dev` rebuilds on save. Click the reload arrow on the extension card to pick up a
   change; reload the page under test as well.
3. Before pushing: `make lint test`. If you touched the service worker, a content script,
   the manifest or the build: `make build && make smoke`, and walk the relevant part of the
   manual checklist in [docs/runbooks/smoke-test.md](docs/runbooks/smoke-test.md).
4. Open a pull request that says what changed and how you checked it.

### Ground rules

- **Generated files are generated.** Do not hand-edit anything under
  `apps/extension/assets/` other than `icons/`. Run `make update-lists`. Keep list refreshes
  in their own commit, separate from code changes: they are about 30 MB of diff.
- **Adding a filter list:** add it to `packages/filter-compiler/src/sources.ts` with its
  homepage and license, add a row to `THIRD_PARTY_NOTICES.md`, and regenerate. Lists whose
  license forbids redistribution cannot be added.
- **Borrowed code keeps its license.** If you adapt code from another project, the license
  must be GPL-3.0-compatible, the file keeps the upstream notice, and it gets an entry in
  `THIRD_PARTY_NOTICES.md`.
- **Permissions, network access and new dependencies** need a reason. Changes to the
  manifest's permissions, anything that makes the extension talk to a new host, and
  architecture changes should come with an ADR in `docs/adrs/` (`NNNN-slug.md`: context,
  decision, consequences).
- **Dependency changes get reviewed.** The maintainer verifies every release the lockfile
  pins with [Bitbison](https://bitbison.io), a package-review service, and `make deps-check`
  enforces it before a push. You do not need Bitbison to contribute: without its CLI the
  check is skipped. If your pull request adds or upgrades a dependency, say why in the
  description, name the exact version, and expect the maintainer to vet it before merging.
  Prefer not adding one.
- **Dependencies that ship in the extension are pinned exactly.** `@ghostery/adblocker` must
  be the same version in both workspaces, since one serializes the engines the other loads.
- **Interface copy** follows the house voice: uppercase labels, no exclamation points, no
  emoji, original wording. See "UI copy" in [AGENTS.md](AGENTS.md).
- **No secrets, no personal data** in commits. gitleaks runs in pre-commit.

## License of contributions

By contributing you agree that your contribution is licensed under GPL-3.0-or-later, the
license of the project (or MPL-2.0 where you are modifying one of the MPL-2.0 files listed in
`THIRD_PARTY_NOTICES.md`).
