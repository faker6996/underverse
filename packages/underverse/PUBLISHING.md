# Public publishing for `@underverse-ui/underverse`

`@underverse-ui/underverse` is a public scoped npm package released under the MIT License. The package uses npmjs.com with `publishConfig.access=public`.

## Local checks

```bash
cd packages/underverse
npm ci
npm run build
npm run test:smoke
npm pack --dry-run --ignore-scripts
```

## Releasing

Only CI publishes. Nobody runs `npm publish` from a laptop, and pushes to `main` never publish.

1. Merge the changes to `main` and wait for the **Repository Quality** workflow to pass.
2. From an up-to-date, clean `main`, prepare the release:

   ```bash
   npm run release:underverse          # patch: 2.3.1 -> 2.3.2
   npm run release:underverse:minor    # 2.3.1 -> 2.4.0
   npm run release:underverse:major    # 2.3.1 -> 3.0.0
   npm run release:underverse:beta     # 2.3.1 -> 2.3.2-beta.0 (npm dist-tag "beta")
   ```

   The script bumps `package.json` / `package-lock.json`, regenerates `api-reference.json`,
   commits `chore(release): @underverse-ui/underverse@X.Y.Z` and creates the tag `vX.Y.Z`.
   It refuses to run on another branch, with uncommitted changes, or when `main` differs from `origin/main`.
3. Push the commit and tag together (or pass `-- --push` to the script):

   ```bash
   git push --atomic origin main vX.Y.Z
   ```

To abandon a prepared release before pushing: `git tag -d vX.Y.Z && git reset --hard HEAD~1`.

## GitHub Actions

`.github/workflows/publish-package.yml` runs only when a `v*.*.*` tag is pushed. It:

- fails unless the tag equals `v` + the package version, the tagged commit is on `main`, and that version is not on npm yet;
- runs the package build and `npm run check`;
- publishes with npm Trusted Publishing (OIDC): `latest` for stable versions, the prerelease identifier (`beta`, `rc`, ...) as dist-tag otherwise;
- creates a GitHub Release with generated notes (marked prerelease for prerelease versions).

It does not commit back to `main`. Requirements:

- `contents: write` and `id-token: write`
- an npm Trusted Publisher configured for `faker6996/underverse` and `publish-package.yml` (keep the filename)
- npm permission `npm publish`

Recommended repository settings: protect `main` (require the quality check), and add a tag protection rule for `v*` so only maintainers can trigger a release.

## Existing versions

Existing npm versions are never overwritten or unpublished. The latest currently published version should be checked with:

```bash
npm view @underverse-ui/underverse version
```

