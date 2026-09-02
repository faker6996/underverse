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

To publish locally, authenticate with an npm account that has publish access:

```bash
npm login
npm run release:patch
```

The release script bumps the version, builds, and runs `npm publish --access public`. Never put an npm token in the repository.

## GitHub Actions

`.github/workflows/publish-package.yml` publishes on pushes to `main` that affect the package or its release workflow. It uses GitHub OIDC Trusted Publishing and requires:

- `contents: write`
- `id-token: write`
- an npm Trusted Publisher configured for `faker6996/underverse` and `publish-package.yml`
- npm permission `npm publish`

If the current package version already exists, the workflow creates a patch bump, publishes it, and commits the updated package metadata with `[skip ci]`.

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

