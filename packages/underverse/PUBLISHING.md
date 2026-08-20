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

The repository is private, so npm does not attach a public provenance attestation. The package itself remains public and installable by anyone.

## Existing versions

Existing npm versions are never overwritten or unpublished. The latest currently published version should be checked with:

```bash
npm view @underverse-ui/underverse version
```

Paid/internal functionality belongs in the separate restricted `@underverse-ui/pro` package.
