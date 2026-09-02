# Phát hành bản cập nhật trang npm của Underverse Free

Tài liệu này mô tả quy trình một lần để cập nhật trang npm của `@underverse-ui/underverse` bằng phiên bản `2.0.24` documentation-only.

## Mục tiêu và ranh giới

- Cập nhật README và metadata đang hiển thị trên npm.
- Loại bỏ các liên kết phụ thuộc repository private.
- Giữ nguyên runtime, type declarations, asset và MIT license đã phát hành trong `2.0.23`.
- Không build hoặc đóng gói source hiện tại trong `packages/underverse`.
- Không gỡ publish blocker của package nội bộ.

npm chỉ cập nhật README của trang package khi một version mới được publish. Vì vậy `2.0.24` là một patch release chỉ thay đổi tài liệu/metadata; component behavior không thay đổi.

## Nguồn artifact được phép

Script chỉ chấp nhận:

```text
Package:   @underverse-ui/underverse@2.0.23
Integrity: sha512-MidImUBTYLBXfgLVUPrg0UvZqYpUkG4JEQ5Z/axgwwDYu4L7WiEnmbhtYLCTshe1ePwHvc0fInAyBPoGVVHgFg==
```

Integrity trên được đối chiếu với registry trước khi giải nén. Nếu npm trả về artifact khác, script dừng ngay.

Các file duy nhất được phép thay đổi:

- `README.md`
- `package.json`
- `CHANGELOG.md`
- `api-reference.json` — chỉ cập nhật version package

Tất cả file còn lại được hash. Runtime digest trước và sau phải giống nhau.

## Chuẩn bị tarball

Chạy từ repository root:

```bash
npm run prepare:underverse-public-readme-release
```

Output được tạo trong:

```text
.artifacts/underverse-public-readme-2.0.24/
├── underverse-ui-underverse-2.0.24.tgz
└── release-manifest.json
```

Thư mục `.artifacts/` đã được Git ignore. Không commit tarball 29 MB vào repository.

Script tự động kiểm tra:

1. Version `2.0.24` chưa tồn tại trên npm.
2. Tarball nguồn đúng package, version và SHA-512 đã ghim.
3. Source artifact có MIT metadata và các runtime entry bắt buộc.
4. Không có `src/`, `tests/` hoặc `node_modules/` trong release.
5. README không còn link tới repository GitHub private.
6. Metadata chỉ nhắm tới public npm registry.
7. Package chỉ giữ lifecycle `postinstall` cần cho emoji/sticker assets.
8. Runtime digest của `2.0.24` giống hệt `2.0.23`.

## Review trước khi publish

Đọc manifest:

```bash
sed -n '1,220p' .artifacts/underverse-public-readme-2.0.24/release-manifest.json
```

Kiểm tra metadata nằm trong tarball:

```bash
tar -xOf .artifacts/underverse-public-readme-2.0.24/underverse-ui-underverse-2.0.24.tgz package/package.json
```

Kiểm tra README nằm trong tarball:

```bash
tar -xOf .artifacts/underverse-public-readme-2.0.24/underverse-ui-underverse-2.0.24.tgz package/README.md
```

Chạy npm publish dry-run:

```bash
npm publish .artifacts/underverse-public-readme-2.0.24/underverse-ui-underverse-2.0.24.tgz \
  --access public \
  --tag latest \
  --dry-run
```

Dry-run không upload package.

## Owner publish

Điều kiện bắt buộc:

- Đăng nhập bằng npm account có quyền publish package.
- Tài khoản bật 2FA cho thao tác ghi.
- Review tarball và manifest hoàn tất.
- `npm view @underverse-ui/underverse@2.0.24 version` vẫn trả về `E404`.

Xác nhận tài khoản:

```bash
npm whoami
npm access get status @underverse-ui/underverse
```

Publish trong terminal tương tác để npm yêu cầu authentication/OTP an toàn:

```bash
npm publish .artifacts/underverse-public-readme-2.0.24/underverse-ui-underverse-2.0.24.tgz \
  --access public \
  --tag latest
```

Không ghi npm token hoặc OTP vào source, `.npmrc`, workflow, shell script hay tài liệu.

## Xác minh sau publish

```bash
npm view @underverse-ui/underverse@latest version license homepage description
npm view @underverse-ui/underverse@2.0.24 underverseRelease --json
npm access get status @underverse-ui/underverse
```

Kết quả mong đợi:

- `latest` là `2.0.24`.
- Package vẫn là `public`.
- License là `MIT`.
- `underverseRelease.kind` là `documentation-only`.
- `underverseRelease.sourceVersion` là `2.0.23`.
- Trang npm hiển thị logo từ domain Docs và không còn link GitHub private.
- Link overview, component catalog, DataTable, UEditor và CalendarTimeline trả về HTTP 200.

Sau khi kiểm tra registry, cài thử trong một thư mục tạm và import hai public entry:

```bash
npm install @underverse-ui/underverse@2.0.24
```

## Xử lý khi có lỗi

npm version là immutable; không thể ghi đè `2.0.24`. Nếu lỗi chỉ nằm trong README/metadata, sửa template, tăng version patch tiếp theo và lặp lại quy trình với một config release mới đã được review.

Không unpublish nếu đã có consumer cài version. Không đổi access sang restricted vì thao tác đó làm gián đoạn người dùng Free hiện tại.

## File liên quan

- `packages/underverse/public-release/README.md`
- `scripts/build-underverse-public-readme-release.mjs`
- `packages/underverse/PUBLISHING.md`
