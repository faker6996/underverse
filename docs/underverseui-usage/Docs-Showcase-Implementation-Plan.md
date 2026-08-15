# Kế hoạch và nhật ký triển khai Underverse Pro & Docs Showcase

> Cập nhật lần cuối: 15/08/2026  
> Trạng thái: Nền tảng Pro và Docs đã có trên `main`; các release gate production được ghi riêng trong tài liệu này. Bản cập nhật tài liệu hiện tại cần được commit/push sau khi review.

## 1. Mục tiêu

Hệ thống cần giải quyết đồng thời hai mục tiêu:

1. Tách Underverse Free và Underverse Pro thành hai ranh giới phân phối, quyền truy cập và runtime entitlement rõ ràng.
2. Giúp người đọc Docs hiểu Free và Pro khác nhau ở đâu, đồng thời nhìn thấy các workflow nâng cao của DataTable, UEditor và CalendarTimeline.

Showcase không chỉ dùng ảnh trang trí hoặc mô tả chung. Mỗi preview phải tái hiện một trạng thái có thật trong implementation của component, đủ rõ để người xem nhận ra giá trị trước khi mở trang API chi tiết.

## 2. Nguyên tắc triển khai

- Viết nội dung theo khả năng có thật trong source code và tài liệu kỹ thuật.
- Không dùng các câu marketing chung chung như “seamless”, “next-gen” hoặc “game changer”.
- Không import DataTable, TipTap hoặc CalendarTimeline thật vào trang overview.
- Preview được server-render bằng HTML và CSS để không làm tăng client bundle.
- Chuyển động chỉ dùng `transform`, `opacity`, màu nền và box-shadow.
- Tôn trọng `prefers-reduced-motion`.
- Preview mang tính minh họa nên đặt `aria-hidden="true"`; nội dung mô tả bên cạnh mới là thông tin chính cho accessibility.
- Light mode, dark mode và mobile phải dùng chung một cấu trúc nội dung.
- Bốn locale `en`, `vi`, `ko`, `ja` phải có cùng key và cùng ý nghĩa sản phẩm.

## 3. Hệ thống Underverse Pro đã triển khai

### 3.1. Lịch sử triển khai

Các mốc chính đã có trên nhánh `main`:

| Commit | Nội dung |
| --- | --- |
| `5d48574` | Tạo package Pro giới hạn, luồng Stripe Checkout, cấp/xác minh license và React feature gate ban đầu. |
| `b853b2d` | Điều chỉnh quy trình publish cho private repository và npm Trusted Publishing. |
| `565b5c3` | Thêm ba module Pro: DataTable, UEditor và CalendarTimeline. |
| `3f220bb` | Bổ sung PostgreSQL entitlement, Stripe webhook idempotent, rate limit bền vững, audit và nghiệp vụ vận hành. |
| `72bacf2` | Thêm trang hướng dẫn Pro, điều hướng Docs và showcase sản phẩm. |

### 3.2. Ranh giới Free và Pro

#### Underverse Free

- Package hiện tại: `@underverse-ui/underverse@2.0.23`.
- Source package đã đặt `"private": true` và chặn publish bằng `prepublishOnly`.
- Script `verify:private` kiểm tra package vẫn private, registry đúng và publish blocker còn hiệu lực.
- Các bản `2.0.23` đã phát hành trước đây vẫn giữ nguyên quyền MIT lịch sử; không thể thay đổi hồi tố quyền của người đã nhận bản đó.
- API và hành vi hiện có của các component Free không bị thay đổi bởi việc thêm Pro.

#### Underverse Pro

- Package mới: `@underverse-ui/pro@0.1.0`.
- License metadata hiện là `UNLICENSED`; đây là trạng thái kỹ thuật, không thay cho EULA hoặc điều khoản thương mại đã được pháp lý phê duyệt.
- Package dùng npm restricted access và chỉ nhắm tới `https://registry.npmjs.org/`.
- Build đồng thời ESM, CommonJS và declaration TypeScript bằng `tsup`.
- Package public API được tách thành các subpath:
  - `@underverse-ui/pro`
  - `@underverse-ui/pro/license`
  - `@underverse-ui/pro/data-table`
  - `@underverse-ui/pro/ueditor`
  - `@underverse-ui/pro/calendar-timeline`
- `@underverse-ui/underverse >= 2.0.23` là peer dependency tùy chọn; React và ReactDOM yêu cầu từ phiên bản 18.
- Không lưu npm token trong repository. Script kiểm tra metadata sẽ từ chối access hoặc registry bị override sai.

File chính:

- `packages/underverse/package.json`
- `packages/underverse/scripts/block-publish.mjs`
- `packages/underverse/scripts/release.mjs`
- `packages/underverse-pro/package.json`
- `packages/underverse-pro/scripts/verify-restricted-package.mjs`

### 3.3. Luồng thương mại và entitlement end-to-end

```mermaid
sequenceDiagram
    actor Customer as Khách hàng
    participant Checkout as API Checkout
    participant Stripe
    participant Webhook as API Webhook
    participant DB as PostgreSQL
    participant License as API cấp license
    participant Verify as API verify
    participant Runtime as App dùng Pro

    Customer->>Checkout: Email và npm username
    Checkout->>Stripe: Tạo subscription Checkout Session
    Stripe-->>Customer: Thanh toán
    Stripe->>Webhook: Signed subscription/invoice event
    Webhook->>DB: Đồng bộ entitlement idempotent
    Customer->>License: Checkout session ID
    License->>Stripe: Xác nhận payment và subscription
    License->>DB: Lưu subscription và fingerprint issuance
    License-->>Customer: License dạng uvp_payload.signature
    Runtime->>Verify: Gửi bearer license
    Verify->>DB: Kiểm tra issuance và entitlement
    DB-->>Verify: Subscription, feature và revocation
    Verify-->>Runtime: Active features hoặc từ chối
```

Ranh giới quan trọng:

- Stripe quyết định trạng thái thanh toán và subscription.
- PostgreSQL giữ entitlement runtime bền vững để không phải gọi Stripe ở mọi request.
- License key là bearer credential đã ký; database chỉ lưu fingerprint SHA-256, không lưu raw key.
- React provider chỉ giúp gate UI. Quyền tải source code Pro vẫn phải được bảo vệ riêng bằng npm restricted access và điều khoản thương mại.
- Stripe payment và quyền npm chưa được tự động nối hoàn toàn. Owner vẫn phải duyệt và grant/revoke npm team access.

### 3.4. PostgreSQL entitlement và audit

Migration `db/migrations/001_pro_entitlements.sql` tạo các bảng:

| Bảng | Trách nhiệm |
| --- | --- |
| `pro_customers` | Ánh xạ Stripe customer với email đã chuẩn hóa. |
| `pro_subscriptions` | Trạng thái subscription, npm username, feature, kỳ thanh toán và metadata chống event cũ ghi đè. |
| `pro_license_issuances` | License ID, fingerprint, thời gian cấp/hết hạn và trạng thái thu hồi. |
| `pro_stripe_webhook_events` | Idempotency cho event Stripe và SHA-256 của payload. |
| `pro_audit_logs` | Nhật ký đồng bộ subscription, cấp và thu hồi license. |
| `pro_rate_limits` | Bộ đếm fixed-window dùng chung giữa nhiều instance ứng dụng. |

Migration runner:

- Dùng `pro_schema_migrations` để ghi migration đã áp dụng.
- Dùng PostgreSQL advisory lock để tránh hai process migrate đồng thời.
- Mỗi migration chạy trong transaction.
- Chạy lại an toàn; migration đã có sẽ được bỏ qua.

Lệnh vận hành:

```bash
npm run db:migrate:pro
npm run ops:pro -- subscription sub_...
npm run ops:pro -- revoke-license lic_... "reason"
npm run ops:pro -- prune-rate-limits
```

Các file chính:

- `db/migrations/001_pro_entitlements.sql`
- `scripts/migrate-pro-database.mjs`
- `scripts/manage-pro-entitlements.mjs`
- `lib/pro-license/database.ts`
- `lib/pro-license/entitlements.ts`

### 3.5. API Pro

| Endpoint | Vai trò | Kiểm soát chính |
| --- | --- | --- |
| `POST /api/pro/checkout` | Tạo Stripe subscription Checkout Session. | Same-origin, body 4 KiB, validate email/npm username, idempotency key, DB rate limit. |
| `GET /api/pro/license?session_id=...` | Xác minh Checkout và cấp license. | Yêu cầu payment hợp lệ, đúng product metadata, subscription `active`/`trialing`, lưu issuance. |
| `POST /api/pro/license/verify` | Xác minh license và feature runtime. | CORS allowlist, body 8 KiB, rate limit, signature, issuance, revocation, subscription và billing period. |
| `OPTIONS /api/pro/license/verify` | Preflight cho consumer app khác origin. | Chỉ trả CORS cho origin được cấu hình. |
| `POST /api/pro/stripe/webhook` | Đồng bộ Stripe vào entitlement store. | Raw signature, body 1 MiB, transaction, event idempotency và ordering protection. |

Tất cả endpoint chứa dữ liệu nhạy cảm dùng `Cache-Control: no-store`. Lỗi trả ra ngoài được rút gọn để không lộ secret, raw license hay chi tiết nội bộ.

### 3.6. Checkout và cấp license

Checkout đã có:

- Xác nhận `PRO_PUBLIC_APP_URL`; production yêu cầu HTTPS.
- Chặn request khác origin đối với luồng tạo Checkout Session.
- Chấp nhận `Idempotency-Key` hợp lệ để tránh tạo trùng session khi client retry.
- Dùng Stripe subscription mode, Price cố định và promotion code.
- Thu npm username bằng custom field và gắn `underverse_product=underverse-pro` vào metadata.
- Redirect thành công tới endpoint cấp license với Checkout Session ID.

Endpoint cấp license đã có:

- Chỉ chấp nhận Checkout Session đúng định dạng, đúng product, đã thanh toán hoặc không cần thanh toán.
- Expand và kiểm tra Stripe subscription hiện tại.
- Chỉ cấp khi subscription là `active` hoặc `trialing`.
- Đồng bộ customer/subscription vào PostgreSQL trước khi cấp.
- Sinh `licenseId` dạng `lic_<uuid>` và token `uvp_<payload>.<signature>`.
- Lưu fingerprint, thời gian cấp/hết hạn và audit event; không lưu raw license.

### 3.7. Token và kiểm soát bảo mật

License token sử dụng HMAC SHA-256 với các claim:

- version
- license ID
- Stripe customer ID
- Stripe subscription ID
- npm username
- danh sách feature
- thời điểm cấp
- thời điểm hết hạn

Các kiểm soát đã có:

- Signing secret tối thiểu 32 ký tự.
- So sánh signature bằng `timingSafeEqual`.
- License key tối đa 4.096 ký tự.
- Validate chặt toàn bộ claim và giới hạn sai lệch thời gian cấp trong tương lai.
- Hỗ trợ xoay secret qua `PRO_LICENSE_PREVIOUS_SIGNING_SECRETS`.
- TTL cấu hình từ 1 giờ đến tối đa 365 ngày.
- Fingerprint bằng SHA-256 để kiểm tra issuance/revocation mà không cần lưu token gốc.

### 3.8. Stripe webhook và tính nhất quán dữ liệu

Webhook đang xử lý:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`

Cơ chế production đã triển khai:

- Xác minh `Stripe-Signature` trên raw body.
- Ghi event receipt và entitlement trong cùng transaction.
- Bỏ qua event đã xử lý dựa trên Stripe event ID.
- Lưu SHA-256 payload để audit mà không phụ thuộc raw payload dài hạn.
- Với subscription created/updated, đọc lại trạng thái mới nhất từ Stripe.
- So sánh event creation timestamp để event đến trễ không làm lùi trạng thái hiện tại.
- Khi verify gặp entitlement cũ hơn `PRO_ENTITLEMENT_MAX_STALENESS_SECONDS`, hệ thống refresh từ Stripe và ghi lại DB.

### 3.9. Rate limit bền vững

- Dùng PostgreSQL fixed window thay vì bộ nhớ process, nên nhiều instance chia sẻ cùng hạn mức.
- Identity ưu tiên header IP do reverse proxy tin cậy ghi; fallback dùng origin và user-agent.
- Identity được hash với `PRO_RATE_LIMIT_PEPPER`, không lưu raw IP.
- Mặc định:
  - Checkout: 20 request/phút.
  - Cấp license: 20 request/phút.
  - Verify: 120 request/phút.
- Response có `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`; request bị chặn có thêm `Retry-After`.
- Cần chạy `npm run ops:pro -- prune-rate-limits` định kỳ để dọn window hết hạn.

### 3.10. Runtime React license gate

Package cung cấp:

- `ProLicense.Provider`
- `ProLicense.Feature`
- `useProLicense`
- `hasProFeature`
- `UNDERVERSE_PRO_FEATURES`

Provider có các trạng thái `checking`, `active`, `inactive`, `error`, hỗ trợ `pending`, `fallback` và thao tác refresh. Request xác minh cũ được abort khi license/endpoint thay đổi; fetch dùng `no-store`.

Giới hạn cần hiểu đúng: feature gate chạy ở browser không thể ngăn người đã tải package đọc hoặc sửa source. Nó là lớp UX/runtime entitlement, không thay cho npm access control.

### 3.11. Ba module Pro

#### DataTable Pro

- Provider điều phối typed server query cho pagination, filter và sort.
- Hủy request cũ bằng `AbortSignal` khi query thay đổi.
- Nhóm hàng lồng nhau theo nhiều key.
- Export/download CSV.
- Escape CSV và chặn spreadsheet formula injection mặc định.
- Tách orchestration Pro khỏi renderer DataTable Free.

#### UEditor Pro

- Provider quản lý binding content/HTML, collaboration, presence và version history.
- Có interface để cắm collaboration adapter và persistent version store riêng.
- Có `BroadcastChannel` adapter cho tab cùng origin.
- Có memory version store phục vụ demo/test.
- Có save, list và restore version.

`BroadcastChannel` và memory store không phải backend realtime production. Production cần WebSocket có authentication, tenant/document authorization, CRDT-compatible persistence, reconnect, backpressure, presence expiry và audit/restore.

#### CalendarTimeline Pro

- Tính capacity theo phút, utilization và trạng thái vượt công suất.
- Xác định chính xác khoảng thời gian conflict/overlap.
- Phát hiện event trỏ tới resource không tồn tại.
- Lọc resource bị disable, ngoài availability hoặc đã đủ concurrency.
- Xếp hạng resource đề xuất theo số overlap, tổng phút đã lên lịch và ID ổn định.
- Provider compound API đưa kết quả planning vào React tree.

### 3.12. Publish và cấp quyền npm

Workflow `.github/workflows/publish-pro-package.yml`:

- Chỉ chạy bằng `workflow_dispatch`.
- Dùng GitHub Environment `npm-pro-production` và concurrency lock.
- Có quyền OIDC `id-token: write`; không dùng npm token hard-code.
- Cài dependency, chạy test, kiểm tra restricted metadata rồi mới publish.
- Luôn gọi `npm publish --access restricted`.

Quy trình owner:

```bash
cd packages/underverse-pro
npm run access -- setup --dry-run
npm run access -- grant <npm-user> --dry-run
npm run access -- revoke <npm-user> --dry-run
```

Team mặc định là `@underverse-ui:pro-customers` với quyền read-only package. Bỏ `--dry-run` mới thực sự thay đổi npm organization/team.

First publish vẫn phải do owner thực hiện thủ công với 2FA. Sau khi package tồn tại, owner mới cấu hình npm Trusted Publisher cho repository, workflow và environment production.

### 3.13. Biến môi trường

Các biến server-only chính đã được mô tả trong `.env.example`:

- Stripe: `STRIPE_SECRET_KEY`, `STRIPE_PRO_PRICE_ID`, `STRIPE_PRO_WEBHOOK_SECRET`.
- License: `PRO_LICENSE_SIGNING_SECRET`, `PRO_LICENSE_PREVIOUS_SIGNING_SECRETS`, `PRO_LICENSE_TTL_SECONDS`, `PRO_FEATURES`.
- URL/CORS: `PRO_PUBLIC_APP_URL`, `PRO_ALLOWED_ORIGINS`.
- Database: `PRO_DATABASE_URL` và các pool timeout/connection settings.
- Entitlement freshness: `PRO_ENTITLEMENT_MAX_STALENESS_SECONDS`.
- Rate limit: `PRO_RATE_LIMIT_PEPPER`, `PRO_CLIENT_IP_HEADER` và limit/window cho từng route.

Không biến nào chứa secret được phép mang prefix `NEXT_PUBLIC_`.

### 3.14. CI và kiểm thử Pro

Quality workflow hiện có PostgreSQL 17 service và chạy:

- lint, typecheck app/package/server Pro;
- kiểm tra restricted package metadata;
- unit test token và security;
- build/test toàn bộ package Pro;
- migration và integration test entitlement;
- production build Docs;
- `npm pack --dry-run --ignore-scripts` để xem artifact mà không publish;
- runtime matrix Node 20, 22 và 24 cho cả package Free lẫn Pro.

Test package Pro bao phủ license provider, package exports, DataTable, UEditor và CalendarTimeline. Integration test entitlement kiểm tra persistence, event ordering/idempotency, issuance và revocation.

## 4. Phạm vi Docs đã triển khai

### 4.1. Cấu trúc trang tổng quan Docs

Đã cập nhật trang `/[locale]/docs/underverse` với các phần:

- Hero giới thiệu Underverse UI.
- Release map cho Underverse Free và Underverse Pro.
- CTA dẫn thẳng đến `#featured-workflows`.
- Showcase ba workflow nổi bật.
- Phần chọn package Free/Pro.
- Hướng dẫn cài đặt Underverse Free.
- Ví dụ render component đầu tiên.
- Catalog 63 component.

File chính:

- `app/[locale]/(pages)/docs/underverse/page.tsx`

### 4.2. Trang hướng dẫn Underverse Pro

Đã tạo route `/[locale]/docs/underverse/pro` với các phần:

- Điều kiện truy cập package giới hạn.
- Cài đặt package Pro.
- Cấu hình license provider.
- Danh sách module Pro.
- Ranh giới production: phần đã sẵn sàng và phần còn bị chặn.
- Quy trình deployment và ghi chú bảo mật.

File chính:

- `app/[locale]/(pages)/docs/underverse/pro/page.tsx`

### 4.3. Điều hướng và tìm kiếm Docs

Đã cập nhật:

- Sidebar có mục “Pro access and license”.
- Command palette tìm được trang Pro.
- Table of contents nhận các heading mới trên overview và trang Pro.
- Layout hỗ trợ trạng thái navigation mới trên desktop và mobile.

Các file liên quan:

- `app/[locale]/(pages)/docs/underverse/_components/DocsLayout.tsx`
- `app/[locale]/(pages)/docs/underverse/_components/DocCommandPalette.tsx`
- `app/[locale]/(pages)/docs/underverse/_components/PageToc.tsx`

## 5. Showcase đã triển khai

Showcase nằm trong:

- `app/[locale]/(pages)/docs/underverse/_components/ProductShowcase.tsx`
- `app/[locale]/(pages)/docs/underverse/_components/ProductShowcase.module.css`

### 5.1. DataTable Pro

#### Mục tiêu trực quan

Cho người xem thấy DataTable không chỉ là bảng có tìm kiếm và phân trang, mà có thể biểu diễn dữ liệu phân cấp và giữ ngữ cảnh khi dữ liệu lớn.

#### Trạng thái đang hiển thị

- Header hai tầng.
- Nhóm cột “Hồ sơ khách hàng” và “Hiệu quả”.
- `colspan` và `rowspan` được mô phỏng đúng cấu trúc multi-row header.
- Cột mã đơn được biểu diễn như pinned column.
- Nhóm hàng cấp một theo vùng `APAC`.
- Nhóm hàng cấp hai theo phân khúc `Doanh nghiệp`.
- Số lượng phần tử trong nhóm.
- Tổng phụ của nhóm.
- Điều khiển nhóm `Vùng › Phân khúc`.
- Trạng thái số cột hiển thị và số cột cố định.
- Trạng thái truy vấn server và latency.
- Thông tin virtualized viewport: tổng số hàng và số hàng đang render.

#### Tính năng thật được đối chiếu

- Multi-row headers và column grouping:
  - `docs/underverseui-usage/DataTable.md`
  - `packages/underverse/src/components/DataTable/`
- Nested row grouping và typed server query:
  - `packages/underverse-pro/src/data-table/grouping.ts`
  - `packages/underverse-pro/src/data-table/types.ts`
  - `packages/underverse-pro/src/data-table/ProDataTable.tsx`
- Sticky columns và virtualized rows:
  - `packages/underverse/src/components/DataTable/hooks/useStickyColumns.ts`
  - `packages/underverse/src/components/DataTable/hooks/useDataTableModel.ts`

#### Responsive

Desktop dùng nhãn đầy đủ. Mobile dùng bộ key rút gọn riêng:

- `orderShort`
- `customerGroupShort`
- `performanceGroupShort`
- `customerShort`
- `marketShort`
- `amountShort`

Mục đích là giữ cấu trúc header hai tầng nhưng không để chữ xuống ba hoặc bốn dòng.

### 5.2. UEditor Table Engine

#### Mục tiêu trực quan

Thể hiện UEditor có hệ thống bảng gần với spreadsheet và vẫn nằm trong luồng soạn thảo tài liệu.

#### Trạng thái đang hiển thị

- Toolbar dành cho bảng.
- Formula bar với địa chỉ ô `D5`.
- Công thức `=SUM(D2:D4)`.
- Vùng ô `D2:D4` đang được chọn.
- Ô kết quả `D5` có nhãn `fx`.
- Tiêu đề bảng được gộp qua bốn cột.
- Hàng tổng dùng merged cells.
- Rail điều khiển từng hàng và từng cột.
- Đường guide resize cột.
- Tay nắm resize toàn bộ bảng.
- Floating cell inspector mô phỏng định dạng, formula và merge/split.
- Trạng thái tự tính lại công thức.

#### Tính năng thật được đối chiếu

- Hướng dẫn đầy đủ về bảng:
  - `docs/underverseui-usage/UEditor-Table-HuongDanSuDung.md`
- Formula bar và formula engine:
  - `packages/underverse/src/components/UEditor/table-formula-bar.tsx`
  - `packages/underverse/src/components/UEditor/table-formula.ts`
  - `packages/underverse/src/components/UEditor/table-formula-commands.ts`
  - `packages/underverse/src/components/UEditor/table-formula-recalculation.ts`
- Merge/split, cell formatting và border:
  - `packages/underverse/src/components/UEditor/table-cell-commands.ts`
  - `packages/underverse/src/components/UEditor/table-border-commands.ts`
  - `packages/underverse/src/components/UEditor/table-controls.tsx`
- Resize và kéo đổi thứ tự:
  - `packages/underverse/src/components/UEditor/table-column-resize.ts`
  - `packages/underverse/src/components/UEditor/use-table-row-resize.ts`
  - `packages/underverse/src/components/UEditor/table-drag-preview.tsx`
- Dán dữ liệu bảng tính:
  - `packages/underverse/src/components/UEditor/clipboard-tables.ts`

### 5.3. CalendarTimeline Pro

#### Mục tiêu trực quan

Cho thấy CalendarTimeline vừa là timeline có thể chỉnh trực tiếp, vừa có lớp phân tích sức chứa và xung đột nguồn lực.

#### Trạng thái đang hiển thị

- Chuyển view tháng, tuần và ngày.
- Header từ thứ Hai đến thứ Sáu.
- Nhóm nguồn lực có thể collapse.
- Thanh capacity của từng resource.
- Nhiều event nằm trên cùng một resource.
- Event chồng nhau được đặt ở lane khác nhau.
- Resize handle ở cuối event.
- Event xung đột dùng bề mặt hatch và màu semantic destructive.
- Event được đề xuất dùng border nét đứt.
- Ba metric: mức sử dụng, số xung đột và số nguồn lực còn trống.
- Inspector giải thích xung đột.
- Gợi ý resource và thời gian thay thế.

#### Tính năng thật được đối chiếu

- Create, drag, move, resize, lane và virtualization:
  - `docs/underverseui-usage/CalendarTimeline.md`
  - `packages/underverse/src/components/CalendarTimeline/`
- Capacity, conflict và resource recommendation:
  - `packages/underverse-pro/src/calendar-timeline/types.ts`
  - `packages/underverse-pro/src/calendar-timeline/planning.ts`
  - `packages/underverse-pro/src/calendar-timeline/ProCalendarTimeline.tsx`

## 6. Chuyển động trong showcase

Các preview dùng animation tự lặp để tạo cảm giác giống GIF nhưng vẫn giữ được text sắc nét và thích ứng theme.

### DataTable

- Live query pulse.
- Group focus chạy theo chu kỳ.
- Data row scan lần lượt qua từng hàng.
- Control nhóm chuyển trạng thái focus nhẹ.

### UEditor

- Formula caret nhấp nháy.
- Formula bar được nhấn trạng thái theo chu kỳ.
- Floating cell inspector xuất hiện nhẹ.
- Ô công thức đổi nền khi tính lại.
- Resize guide di chuyển bằng `transform`.

### CalendarTimeline

- Task bar mở rộng bằng `scaleX`.
- Các event có delay khác nhau để tránh chuyển động đồng loạt.
- Recommendation trượt vào bằng `translate3d`.
- Inspector conflict thay đổi độ nhấn của border.

Khi hệ điều hành bật giảm chuyển động, toàn bộ animation trên được tắt.

## 7. Kiến trúc và hiệu năng Docs

### Server Component

`ProductShowcase.tsx` không có `"use client"`.

Lợi ích:

- Không có state hoặc effect ở phía client.
- Không hydrate một component showcase lớn.
- Không import implementation thật của DataTable, UEditor hoặc CalendarTimeline.
- Không kéo TipTap và các dependency liên quan vào bundle của trang overview.

### CSS Module

Toàn bộ layout phức tạp, trạng thái và animation nằm trong `ProductShowcase.module.css`.

Các điểm cần giữ khi chỉnh sửa:

- Dùng CSS variable hiện có như `--background`, `--foreground`, `--primary`, `--border`.
- Dùng `color-mix` để giữ độ tương phản giữa light và dark mode.
- Không chuyển sang màu hard-code nếu không phải semantic state.
- Giữ `content-visibility: auto` cho từng story dài.
- Giữ `contain-intrinsic-size` để hạn chế layout shift khi cuộn.

## 8. Nội dung và i18n

Namespace chính:

- `DocsUnderverse.showcase`

Locale đã cập nhật:

- `i18n/locales/en.json`
- `i18n/locales/vi.json`
- `i18n/locales/ko.json`
- `i18n/locales/ja.json`

Nguyên tắc copy:

- Tiêu đề nói thẳng hành vi của component.
- Feature list mô tả cơ chế kỹ thuật hoặc hành vi người dùng cụ thể.
- Preview label ngắn, phù hợp không gian UI.
- Không dịch từng từ giữa các locale.
- Tiếng Việt ưu tiên câu rõ, tự nhiên, tránh văn phong quảng cáo.
- Tiếng Hàn và tiếng Nhật dùng thuật ngữ UI bản địa và giữ label ngắn.

Khi thêm key mới, bắt buộc thêm cùng cấu trúc vào cả bốn locale.

## 9. Các quyết định quan trọng cho showcase

### Không dùng GIF thật

Đã chọn animation CSS thay cho file GIF vì:

- Text và đường kẻ luôn sắc nét trên màn hình Retina.
- Tự thích ứng light/dark mode.
- Dung lượng nhỏ hơn.
- Không cần preload ảnh động.
- Có thể tắt bằng `prefers-reduced-motion`.
- Responsive dễ hơn so với crop một GIF cố định.

### Không mount component thật trong overview

Trang overview chỉ cần giải thích giá trị và dẫn người đọc vào docs chi tiết. Mount component thật sẽ:

- Làm tăng bundle.
- Kéo thêm state, effect và dependency.
- Tăng rủi ro lỗi do demo tương tác nằm trong trang điều hướng chính.
- Trùng vai trò với các trang demo component riêng.

### Dùng preview theo capability thay vì screenshot chung

Mỗi visual chỉ tập trung vào một câu chuyện:

- DataTable: cấu trúc dữ liệu phân cấp.
- UEditor: bảng và công thức trong tài liệu.
- CalendarTimeline: thao tác lịch và hậu quả lên nguồn lực.

## 10. Kết quả kiểm tra tại thời điểm bàn giao

Đã chạy thành công:

```bash
npm run lint
npm run typecheck
npm run docs:check
npm run i18n:check-locales
npm run build
npm --prefix packages/underverse-pro test
git diff --check
```

Kết quả gần nhất:

- 63 component pages.
- 63 demos.
- 1.223 translation keys đồng bộ trên bốn locale.
- 277 trang được tạo trong production build.
- Không có lỗi TypeScript.
- Không có lỗi ESLint.
- Không có lỗi JSON locale.
- Không có whitespace error trong Git diff.
- Package Pro build thành công ESM, CommonJS và TypeScript declarations.
- 11/11 test package Pro pass cho license gate, exports và ba module nâng cao.

Đã QA bằng trình duyệt production:

- Desktop: `1600 × 1000`.
- Mobile: `390 × 844`.
- Light mode.
- Dark mode.
- Không có horizontal page overflow.
- Không có warning hoặc error trong runtime log.

## 11. Checklist khi chỉnh sửa tiếp

### Nếu thay đổi tính năng component

1. Đọc lại source implementation, không chỉ đọc marketing copy.
2. Xác nhận tính năng đã public qua type hoặc API nào.
3. Chỉ mô tả hành vi đã có thật.
4. Cập nhật preview tương ứng.
5. Cập nhật đủ bốn locale.
6. Chạy lại toàn bộ lệnh kiểm tra.
7. QA desktop, mobile, light và dark.

### Nếu thay đổi bố cục preview

1. Giữ hierarchy của title, description, feature list và visual.
2. Không biến ba showcase thành ba card bằng nhau.
3. Không đặt card lồng quá nhiều cấp.
4. Kiểm tra nhãn tiếng Việt dài hơn tiếng Anh.
5. Kiểm tra header DataTable ở breakpoint dưới `32rem`.
6. Kiểm tra formula bar UEditor không tràn.
7. Kiểm tra đủ năm ngày trên CalendarTimeline mobile.
8. Kiểm tra `scrollWidth <= innerWidth`.

## 12. Việc chưa triển khai và production gate

Phần code đã có không đồng nghĩa dịch vụ Pro đã sẵn sàng general availability. Các gate dưới đây vẫn cần owner hoặc hạ tầng production thực tế.

### 12.1. Hạ tầng và Stripe

- Chưa có bằng chứng migration `001_pro_entitlements.sql` đã được chạy trên production PostgreSQL.
- Chưa xác nhận database production có TLS, backup, point-in-time recovery và pool phù hợp môi trường deploy.
- Chưa xác nhận Stripe recurring Price production và `STRIPE_PRO_PRICE_ID` đã được cấu hình.
- Chưa xác nhận webhook production đã trỏ tới `/api/pro/stripe/webhook` với đủ bảy event cần thiết.
- Chưa diễn tập đầy đủ trial, renewal, payment failure, recovery, refund, cancel cuối kỳ và cancel ngay bằng Stripe test clock/live rehearsal.
- Chưa có scheduled job chính thức để prune rate-limit rows.
- Chưa có background reconciliation job chủ động so sánh Stripe với PostgreSQL. Hiện tại hệ thống dựa vào webhook và refresh khi verify thấy entitlement stale.

### 12.2. Phân phối npm và pháp lý

- Chưa xác nhận first restricted publish của `@underverse-ui/pro` đã được owner thực hiện.
- Chưa xác nhận npm Trusted Publisher đã được cấu hình sau first publish.
- Chưa xác nhận GitHub Environment `npm-pro-production` có required reviewers.
- Chưa xác nhận team `@underverse-ui:pro-customers` và quy trình invite khách hàng đã hoạt động trên npm organization.
- Chưa tự động grant/revoke npm access từ Stripe. Việc này đang là thao tác owner thủ công có `--dry-run`.
- Chưa có seat/account model để biết một subscription được quyền cấp cho bao nhiêu npm user.
- `UNLICENSED` chưa thay thế được EULA/commercial terms; cần phê duyệt điều khoản và ranh giới IP trước khi giao source Pro.

### 12.3. Account, recovery và vận hành

- Chưa có customer account portal để quản lý subscription, npm identity, seat và lịch sử license.
- License hiện được cấp từ Checkout Session; chưa có luồng đăng nhập để recovery/reissue an toàn khi người dùng mất key.
- Đã có CLI thu hồi license nhưng chưa có admin UI/API có authentication và authorization.
- Chưa có admin view cho subscription drift, webhook dead letter, license revocation và npm access drift.
- Chưa có SLO, dashboard, alert, structured redacted log, distributed trace và incident runbook production.
- Chưa diễn tập secret rotation, database restore và compromised-license response.

### 12.4. UEditor realtime production

- Chưa có authenticated realtime/WebSocket service.
- Chưa có tenant/document authorization và short-lived connection token.
- Chưa có CRDT-compatible persistent store; BroadcastChannel và memory store chỉ dành cho demo/test.
- Chưa có reconnect, backpressure, presence expiry, payload limit và abuse control.
- Chưa load-test multi-user conflict, cross-tenant isolation và data recovery.

Vì vậy không được mô tả realtime collaboration của UEditor là production-ready ở thời điểm hiện tại.

### 12.5. Docs và showcase

- Chưa tạo GIF, MP4 hoặc WebM thật.
- Chưa thêm thao tác tương tác trực tiếp vào preview overview.
- Chưa thêm visual regression test tự động bằng screenshot.
- Chưa thêm analytics cho CTA và deep link từ showcase.
- Chưa đo Core Web Vitals trên deployment production thực tế.
- Chưa tạo Open Graph image riêng cho Docs/Pro.
- Bản cập nhật tài liệu này chưa được commit/push tại thời điểm ghi chú.

## 13. Đề xuất giai đoạn tiếp theo

### P0 — Hoàn tất infrastructure gate

- Provision PostgreSQL production, cấu hình secret và chạy migration như release step.
- Cấu hình reverse proxy để overwrite trusted client-IP header.
- Cấu hình Stripe Price/webhook và chạy test clock cho toàn bộ subscription lifecycle.
- Thêm job prune rate limit và alert cho database, HTTP `429/500/503`, webhook retry/failure.
- Xác nhận migration chạy lần hai là no-op và backup có thể restore.

### P1 — Controlled beta

- Phê duyệt EULA/commercial terms và IP boundary.
- First publish package restricted bằng owner account có 2FA.
- Cấu hình Trusted Publisher, protected GitHub Environment và npm Pro team.
- Onboard một nhóm khách hàng định danh; payment và owner approval đều phải có trước khi grant npm access.
- Diễn tập một vòng đời paid subscription thật: mua, cấp key, verify, payment failure/cancel, key bị từ chối và npm team revoke.
- Đưa lịch secret rotation và rate-limit cleanup vào runbook.

### P2 — General availability

- Xây customer account/recovery portal và seat model.
- Thêm admin console cho entitlement, revocation, webhook và npm access drift.
- Chỉ tự động hóa npm invitation/revocation sau khi có approval rule, durable job retry, audit và reconciliation.
- Hoàn thiện monitoring, SLO, trace, incident response và security/dependency review.
- Hoàn thành backend realtime production cho UEditor trước khi quảng bá collaboration nhiều người dùng.

### P3 — Docs discovery và polish

- Thêm link checker cho overview/trang Pro và baseline screenshot desktop/mobile cho hai theme.
- Thêm deep link hoặc “View live demo” cho từng component nổi bật.
- Cân nhắc WebM ngắn nếu cần thể hiện thao tác kéo thật.
- Thêm analytics, visual diff, Open Graph image và changelog capability.

## 14. Definition of done cho lần triển khai hiện tại

- [x] Tách package Free và Pro với metadata/publish boundary riêng.
- [x] Package Pro build được ESM, CommonJS và TypeScript declarations.
- [x] Có Stripe Checkout, license issue, license verify và Stripe webhook.
- [x] Có PostgreSQL entitlement, migration runner, idempotency, audit và rate limit.
- [x] License dùng HMAC, fingerprint, expiry, revocation và secret rotation.
- [x] Có React provider/feature gate cho consumer app.
- [x] Có DataTable Pro, UEditor Pro và CalendarTimeline Pro.
- [x] Có CLI migration, inspect subscription, revoke license, prune rate limits và quản lý npm team.
- [x] CI kiểm tra Pro package trên Node 20, 22 và 24, đồng thời chạy integration test PostgreSQL.
- [x] Overview giải thích rõ Free và Pro.
- [x] Có trang hướng dẫn Pro riêng.
- [x] Sidebar, search và TOC nhận trang/section mới.
- [x] DataTable showcase thể hiện grouped columns và nested row groups.
- [x] UEditor showcase thể hiện advanced table và formula engine.
- [x] CalendarTimeline showcase thể hiện lane, resize, capacity và conflict.
- [x] Animation hỗ trợ reduced motion.
- [x] Responsive không làm tràn trang.
- [x] Nội dung đồng bộ `en`, `vi`, `ko`, `ja`.
- [x] Lint, typecheck, docs check và production build thành công.
- [ ] Provision/migrate production database và cấu hình Stripe production.
- [ ] Phê duyệt commercial terms và first publish restricted package.
- [ ] Cấu hình protected publish environment, Trusted Publisher và npm customer team.
- [ ] Chạy controlled beta lifecycle thành công.
- [ ] Hoàn thiện account/recovery, monitoring và realtime backend trước general availability.
- [ ] Commit/push bản cập nhật tài liệu này sau review.
