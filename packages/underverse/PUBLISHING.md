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
   npm run release:underverse          # patch: 2.0.64 -> 2.0.65
   npm run release:underverse:minor    # 2.0.64 -> 2.1.0
   npm run release:underverse:major    # 2.0.64 -> 3.0.0
   npm run release:underverse:beta     # 2.0.64 -> 2.0.65-beta.0 (npm dist-tag "beta")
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

### Ngoại lệ hẹp: cập nhật README public `2.0.24`

Trang npm chỉ cập nhật README khi publish version mới. Repository có một quy trình tách biệt để dựng `2.0.24` documentation-only từ đúng tarball public MIT `2.0.23` đã ghim SHA-512.

Quy trình này:

- không đọc `dist` hoặc source hiện tại trong thư mục package nội bộ;
- không bỏ `private: true` hoặc publish blocker của package nội bộ;
- chỉ thay README, metadata package, changelog và version trong API reference;
- xác minh runtime digest không đổi trước khi tạo tarball;
- chỉ chuẩn bị artifact local, không tự upload npm.

Xem `docs/UNDERVERSE_PUBLIC_NPM_README_RELEASE.md` trước khi chạy hoặc publish artifact này.

## License hiện có

The repository is private, so npm does not attach a public provenance attestation. The package itself remains public and installable by anyone.

## Existing versions

Existing npm versions are never overwritten or unpublished. The latest currently published version should be checked with:

```bash
npm view @underverse-ui/underverse version
```

