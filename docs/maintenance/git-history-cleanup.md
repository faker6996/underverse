# Git history cleanup (one-time)

## Why

90% of the repository history is image assets that are no longer in the code:

| Path | History size | Status |
|---|---|---|
| `packages/underverse/stickers/` | ~332 MB | Stickers moved to CDN (`setStickerBaseUrl`) |
| `public/stickers/` | ~65 MB | Removed in `8214ac2` |
| `output/` | ~16 MB | Playwright screenshots, gitignored |
| `tsconfig.tsbuildinfo` | ~11 MB | Build cache, gitignored |

A fresh clone downloads ~372 MB. After removing these paths from history it downloads ~22 MB.
The tip of `main` is unchanged (same tree hash); every tag keeps identical content minus the removed paths.

## Impact

- Every commit hash and tag object changes. Anyone with a clone must re-clone (or hard-reset, see below).
- Open pull requests keep pointing at old commits: merge or close them first.
- npm versions already published are unaffected (the tarballs do not change). Their `gitHead` points at old hashes.
- GitHub keeps old objects reachable through `refs/pull/*` until GitHub Support runs a GC; clones are small immediately because they do not fetch `refs/pull/*`.

## Runbook

Pick a time when no one is pushing. Announce it to the team beforehand.

```bash
# 0. Tooling
pip install git-filter-repo        # or: brew install git-filter-repo

# 1. Fresh mirror and an untouched backup
git clone --mirror https://github.com/faker6996/underverse.git underverse-mirror.git
git -C underverse-mirror.git bundle create ../underverse-backup-$(date +%Y%m%d).bundle --all

# 2. Rewrite
cd underverse-mirror.git
git rev-parse main^{tree} > ../main-tree-before.txt
git filter-repo --force --invert-paths \
  --path packages/underverse/stickers/ \
  --path public/stickers/ \
  --path output/ \
  --path tsconfig.tsbuildinfo

# 3. Verify before pushing: main must have exactly the same files as before
[ "$(git rev-parse main^{tree})" = "$(cat ../main-tree-before.txt)" ] && echo "main tree unchanged" || echo "STOP: main tree changed"
git fsck --full
du -sh .   # expect ~22 MB

# 4. Push (filter-repo removes the origin remote on purpose)
git remote add origin https://github.com/faker6996/underverse.git
git push --force --mirror origin   # refs/pull/* rejections are expected and harmless
```

Temporarily allow force pushes on `main` in the branch protection settings for step 4, then turn it back off.

## After the push

Everyone with a clone:

```bash
# Preferred: re-clone
git clone https://github.com/faker6996/underverse.git

# Or, with no local work to keep:
git fetch origin --force --tags --prune --prune-tags
git reset --hard origin/main
git reflog expire --expire=now --all && git gc --prune=now
```

Local branches with unpushed work: rebase them onto the new `main` with
`git rebase --onto origin/main <old-base> <branch>` before deleting the old clone.

Jenkins: wipe the `underverse` job workspace once so the next build checks out fresh history.
The sparse-checkout exclusions for `packages/underverse/stickers/` in the `Jenkinsfile` can be removed afterwards.

## Rollback

```bash
git clone --mirror underverse-backup-YYYYMMDD.bundle restore.git
cd restore.git && git remote set-url origin https://github.com/faker6996/underverse.git
git push --force --mirror origin
```
