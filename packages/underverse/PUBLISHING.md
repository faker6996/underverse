# Chính sách đóng gói private cho `@underverse-ui/underverse`

Package này là thư viện private/internal. Repository không còn quy trình tự động hoặc script cục bộ để phát hành package mới.

## Trạng thái bảo vệ hiện tại

- `package.json` đặt `private: true`, vì vậy npm sẽ từ chối mọi lệnh phát hành.
- Lifecycle `prepublishOnly` chủ động dừng lệnh phát hành trước khi upload.
- Package vẫn dùng scope `@underverse-ui`.
- `publishConfig.access` và `.npmrc` đều đặt `restricted` cho registry hiện tại là `https://registry.npmjs.org/`.
- GitHub Actions chỉ build, kiểm tra metadata private và xem trước nội dung package; workflow không có quyền ghi repository, quyền OIDC hay bước phát hành.
- Không lưu token hoặc thông tin xác thực trong repository.

`publishConfig` và `.npmrc` là lớp bảo vệ cho một quy trình private có thể được chủ sở hữu phê duyệt trong tương lai. Khi `private: true` còn tồn tại, package không được phát hành tới bất kỳ registry nào.

## Build và kiểm tra local

```bash
cd packages/underverse
npm ci
npm run verify:private
npm run build
npm run test:smoke
npm pack --dry-run --ignore-scripts
```

`npm pack --dry-run` chỉ hiển thị metadata và danh sách file dự kiến; lệnh này không tạo version mới và không upload dữ liệu.

## Nếu cần phát hành private trong tương lai

Chỉ mở lại quy trình phát hành sau khi chủ sở hữu hoàn tất tất cả quyết định sau:

1. Xác nhận registry và scope private được phép sử dụng.
2. Xác nhận tài khoản/tổ chức npm có quyền dùng private scoped packages.
3. Chọn và phê duyệt điều khoản license/IP cho version mới. Không tự động tái sử dụng hai file MIT hiện có.
4. Chọn cơ chế xác thực của tổ chức (OIDC trusted publishing hoặc secret giới hạn phạm vi). Không ghi token vào `.npmrc`, workflow hay source code.
5. Thực hiện thay đổi rõ ràng, được review để cho phép private publishing; tuyệt đối không đổi quyền truy cập thành public.

## Version đã tồn tại trên npm

Version công khai đã phát hành trước đây không bị thay đổi bởi cấu hình này. Repository không tự unpublish, deprecate, xóa version, đổi ownership hoặc revoke token. Các thao tác đó cần quyết định riêng của chủ sở hữu và phải được thực hiện trực tiếp trên npm/GitHub theo chính sách của tổ chức.

## License hiện có

`LICENSE` ở root repository và `packages/underverse/LICENSE` hiện vẫn chứa MIT License. Hai file được giữ nguyên để tránh tự ý thay đổi quyền pháp lý. Trước khi cho phép bất kỳ version mới nào được phát hành, chủ sở hữu/cố vấn pháp lý cần quyết định có giữ, thay thế hay xử lý các thông báo license này như thế nào.
