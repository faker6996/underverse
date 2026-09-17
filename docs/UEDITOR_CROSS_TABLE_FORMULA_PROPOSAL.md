# Đề xuất Thiết kế Kiến trúc: Liên kết Công thức Khác Bảng trong UEditor (Cross-Table Formula Linking)

> **Trạng thái:** Bản thảo nghiên cứu kiến trúc (Draft Proposal / Research Only)  
> **Mục tiêu:** Phân tích toàn diện hiện trạng, các thách thức kỹ thuật, so sánh sản phẩm tương tự và đề xuất giải pháp/lộ trình khả thi để liên kết dữ liệu giữa các bảng trong UEditor mà chưa triển khai vào mã nguồn.

---

## 1. Tổng quan & Đặt vấn đề

Hiện nay, tính năng bảng biểu và công thức trong UEditor hoạt động rất hiệu quả ở phạm vi **nội bộ từng bảng** (hỗ trợ `SUM`, `AVG`, `MIN`, `MAX`, `COUNT`, `ROUND`, `ROUNDUP`, `ROUNDDOWN`, `ABS`...). Mọi phép tính toán, tham chiếu ô (`A1`, `B2`), phát hiện vòng lặp đệ quy (`circular-reference`) và cập nhật tự động đều được giới hạn bên trong node của chính bảng đó.

Tuy nhiên, trong một số kịch bản soạn thảo báo cáo tài chính, tổng hợp kế hoạch hoặc hóa đơn, người dùng có thể mong muốn:
- **Bảng 1**: Bảng kê chi tiết chi phí phòng ban A (Tổng cộng tại `B10`).
- **Bảng 2**: Bảng kê chi tiết chi phí phòng ban B (Tổng cộng tại `B8`).
- **Bảng 3**: Bảng báo cáo tổng hợp: Lấy giá trị từ Bảng 1 và Bảng 2 để tính tổng toàn công ty (ví dụ: `=Table1!B10 + Table2!B8`).

Việc hỗ trợ tính toán liên bảng (Cross-Table Formulas) trong một **trình soạn thảo văn bản giàu (Rich-text Editor)** phức tạp hơn rất nhiều so với bảng tính truyền thống (Google Sheets / Excel) vì bảng trong văn bản là các khối nội dung động (block nodes) có thể bị xóa, tách, cắt dán hoặc di chuyển bất kỳ lúc nào.

---

## 2. Hiện trạng Kiến trúc Hiện tại của UEditor

| Thành phần | Hiện trạng trong UEditor | Tác động khi liên kết khác bảng |
| :--- | :--- | :--- |
| **Phạm vi tính toán (Scope)** | `recalculateTableCells` nhận vào một `tableNode` duy nhất. Bộ nhớ giá trị ô `values` chỉ chứa các key dạng `A1`, `B2` của chính bảng đó. | Cần một bộ nhớ và phạm vi tính toán ở cấp độ toàn bộ tài liệu (**Document-level Scope**). |
| **Kích hoạt tính toán (Recalculation Trigger)** | `TableFormulaRecalculation` (Plugin ProseMirror) bắt `appendTransaction`, chỉ lọc bảng đang có con trỏ hoặc thay đổi (`activeTable`). | Cần cơ chế phát tín hiệu (dispatcher) để khi Bảng A đổi thì các bảng phụ thuộc (Bảng B, C) cũng được tính lại. |
| **Cú pháp tham chiếu (Tokenizer)** | `CELL_ADDRESS_RE = /^(\$?)([A-Z]+)(\$?)([1-9]\d*)$/i`. | Không hỗ trợ tiền tố tên bảng (ví dụ: `Table1!`, `'Doanh thu'!`). |
| **Đồ thị phụ thuộc (Dependency Graph)** | `buildTableFormulaDependencyGraph` chỉ duyệt danh sách ô trong 1 bảng duy nhất để phát hiện vòng lặp `A1 -> B1 -> A1`. | Cần xây dựng đồ thị phụ thuộc toàn cục (Global Dependency Graph) bao trùm tất cả các bảng trong document. |
| **Bộ chọn vùng bằng chuột (Range Picker)** | Bắt sự kiện mousedown/mouseover/mouseup nội bộ trong container của bảng đang active để highlight viền ô và sinh text `A1:B3`. | Cần hỗ trợ click sang bảng khác mà không làm mất trạng thái chỉnh sửa của bảng đích. |

---

## 3. 6 Thách thức Kỹ thuật & Trải nghiệm Người dùng (Core Challenges)

### Thách thức 1: Định danh Bảng (Table Identification & Naming)
- **Vấn đề**: Trong Excel, mỗi Sheet có tên cố định. Trong UEditor, bảng là các thẻ `<table>` nằm rải rác trong tài liệu.
  - *Nếu dùng thứ tự xuất hiện (`Table1`, `Table2`)*: Khi người dùng chèn thêm một bảng mới ở trên đầu trang hoặc kéo thả đổi vị trí các đoạn văn, `Table1` cũ trở thành `Table2`. Nếu công thức trỏ theo số thứ tự, tất cả công thức tham chiếu sẽ bị gãy hoặc tính sai dữ liệu của bảng khác.
  - *Nếu dùng UUID ngầm (`#tbl_7a8f1!A1`)*: Người dùng không thể tự gõ công thức bằng tay vì mã UUID quá dài và vô nghĩa với người dùng.
- **Giải pháp**: Cần bổ sung thuộc tính **Tên bảng (`tableName`)** vào schema của node `table`. Tên này vừa hiển thị dưới dạng nhãn/caption trên đầu bảng, vừa đóng vai trò định danh duy nhất trong tài liệu (ví dụ: `Table1`, `DoanhThu`, `ChiPhi`). Khi người dùng đổi tên bảng, editor phải tự động đổi lại tên trong các công thức liên quan.

### Thách thức 2: Cú pháp Công thức (Formula Syntax & Grammar)
- **Cú pháp chuẩn dạng Spreadsheet**:
  - Tên bảng không có khoảng trắng: `Table1!A1`, `ChiPhi!B5:B10`
  - Tên bảng có khoảng trắng hoặc ký tự đặc biệt: `'Doanh thu Q1'!A1`, `'Bảng 1'!B2`
- **Tác động**:
  - Cần nâng cấp bộ Tokenizer trong `table-formula.ts` để phân biệt được tiền tố bảng và nhãn ô.
  - Token loại mới: `{ type: "cross_cell", table: "DoanhThu", cell: "A1" }` và `{ type: "cross_range", table: "DoanhThu", range: "A1:B5" }`.

### Thách thức 3: Vòng lặp Phụ thuộc Liên bảng (Cross-Table Circular Dependencies)
- **Kịch bản**:
  - Ô `A1` ở Bảng *DoanhThu* tham chiếu `='ChiPhi'!B2 * 1.1`.
  - Ô `B2` ở Bảng *ChiPhi* lại tham chiếu `='DoanhThu'!A1 - 500`.
- **Rủi ro**: Nếu chỉ kiểm tra cục bộ, cả 2 bảng đều tưởng mình hợp lệ, nhưng khi chạy sẽ gây treo trình duyệt hoặc lặp vô tận (infinite loop).
- **Giải pháp**:
  - Định danh nút trong đồ thị phụ thuộc dạng `TableName.CellLabel` (ví dụ: `DoanhThu.A1 -> ChiPhi.B2`).
  - Áp dụng thuật toán topological sort (Kahn hoặc Tarjan) trên toàn bộ tài liệu để phát hiện chu trình chéo bảng và trả về lỗi `#CIRCULAR!` ngay lập tức.

### Thách thức 4: Hiệu năng Tính toán lại (Recalculation Performance)
- **Hiện tại**: Khi gõ một ký tự vào ô của Bảng 1, ProseMirror chỉ tính toán lại các ô trong Bảng 1, tiêu tốn chưa đến **1–2ms**, hoàn toàn không ảnh hưởng đến tốc độ phản hồi phím (INP - Interaction to Next Paint).
- **Rủi ro khi liên bảng**:
  - Nếu tài liệu có 30 bảng, mỗi lần gõ phím mà quét toàn bộ document để tìm các bảng liên quan sẽ gây giật lag con trỏ soạn thảo.
- **Giải pháp**:
  - Xây dựng **Bảng chỉ mục phụ thuộc ngược (Inverse Dependency Index / Invalidation Map)** lưu trong `editor.storage`:
    `Map<"TableName.CellLabel", Set<TargetCellPos>>`
  - Khi ô `A1` của Bảng `DoanhThu` thay đổi, hệ thống chỉ tra cứu map xem những ô cụ thể nào đang lắng nghe để cập nhật đích danh, không quét toàn bộ tài liệu.

### Thách thức 5: Trải nghiệm Chọn Ô Chéo Bảng (Cross-Table Range Picker UX)
- Khi người dùng đang ở ô công thức của Bảng 2 (đang mở thanh nhập `=`), người dùng cuộn lên Bảng 1 và bấm chuột vào ô `A1`:
  - **Mất focus**: Hành động click vào Bảng 1 mặc định của trình duyệt sẽ làm mờ (blur) ô đang soạn thảo ở Bảng 2.
  - **Phân biệt ý định**: Editor phải hiểu rằng click này là để **chọn tham chiếu vào công thức** chứ không phải để chuyển con trỏ sang gõ chữ ở Bảng 1.
  - **Highlight trực quan**: Cần vẽ khung viền màu overlay lên đúng ô của Bảng 1 kèm tooltip hiển thị `DoanhThu!A1`.

### Thách thức 6: Xoá Bảng hoặc Thay đổi Cấu trúc Bảng Nguồn (Broken References `#REF!`)
- Nếu người dùng xoá Bảng 1: Các ô ở Bảng 2 đang tham chiếu sang Bảng 1 phải tự động chuyển thành `#REF!`.
- Nếu người dùng thêm/xóa dòng hoặc cột ở Bảng 1 (ví dụ chèn thêm 1 cột bên trái): Tham chiếu `'Table1'!B2` ở Bảng 2 phải tự động dịch chuyển thành `'Table1'!C2`. Điều này đòi hỏi hàm `rewriteTableFormulaReferences` phải mở rộng khả năng lắng nghe thay đổi cấu trúc của bảng ngoại.

---

## 4. So sánh với các Sản phẩm trên Thị trường

| Sản phẩm | Hỗ trợ tính toán liên bảng trong Document? | Cách thức giải quyết |
| :--- | :---: | :--- |
| **Notion** | ❌ Không trong Simple Table | Notion Simple Table chỉ dùng để trình bày văn bản đơn giản. Để liên kết dữ liệu giữa các bảng, Notion yêu cầu chuyển đổi sang **Notion Databases** (sử dụng Relation & Rollup properties). |
| **Google Docs** | ❌ Không hỗ trợ | Bảng trong Google Docs là bảng tĩnh. Để có công thức liên kết, người dùng phải tạo Google Sheets rồi dùng tính năng *Insert > Chart/Table > From Sheets (Linked)*. |
| **Microsoft Word** | ⚠️ Hỗ trợ hạn chế | Hỗ trợ qua trường mã `{ =Table1 A1 + Table2 B2 }` bằng Bookmarks, nhưng cấu hình rất thủ công, không tự động cập nhật thời gian thực (phải ấn F9 để refresh). |
| **Coda** | ✅ Hỗ trợ đầy đủ | Toàn bộ bảng trong Coda bản chất là Database có tên định danh duy nhất (ví dụ: `[Bảng Nhân Viên].Filter(...).Sum()`). |

> **Nhận định**: Đa số các trình soạn thảo tài liệu chọn cách **giữ bảng tài liệu đơn giản và độc lập** để đảm bảo tốc độ phản hồi, tránh đứt gãy tham chiếu khi người dùng di chuyển các đoạn văn bản.

---

## 5. Bản Thiết kế Kiến trúc Đề xuất (Proposed Technical Blueprint)

Nếu triển khai trong tương lai, dưới đây là kiến trúc chuẩn cho UEditor:

### 5.1. Mở rộng Schema TipTap (`extensions.ts`)
Bổ sung thuộc tính `tableName` cho extension `Table`:
```ts
CustomTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      tableName: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-table-name"),
        renderHTML: (attributes) => attributes.tableName ? { "data-table-name": attributes.tableName } : {},
      },
    };
  },
});
```

### 5.2. Mở rộng Cú pháp Tokenizer (`table-formula.ts`)
```ts
// Hỗ trợ cả A1, $A$1 và Table1!A1, 'Bảng Doanh Thu'!$B$2
const CROSS_TABLE_CELL_RE = /^('([^']+)'|([A-Za-z0-9_-]+))!(\$?)([A-Z]+)(\$?)([1-9]\d*)$/i;
const CROSS_TABLE_RANGE_RE = /^('([^']+)'|([A-Za-z0-9_-]+))!(\$?[A-Z]+\$?[1-9]\d*):(\$?[A-Z]+\$?[1-9]\d*)$/i;
```

### 5.3. Global Document Formula Dispatcher
- Thay vì chỉ có `createActiveTableFormulaRecalculationTransaction`, bổ sung thêm:
  - `DocumentFormulaIndex`: Lưu danh mục tất cả các bảng hiện có trong tài liệu theo `tableName -> tablePos`.
  - Khi một ô trong bảng có `tableName` thay đổi, tra cứu đồ thị phụ thuộc toàn cục và đính kèm các transaction cập nhật cho các bảng con liên quan.

---

## 6. Lộ trình Triển khai Dự kiến (Nếu Thực hiện)

1. **Giai đoạn 1: Đặt tên bảng & Quản lý danh mục bảng**:
   - Cho phép bảng có tên hiển thị (Table Caption / Title).
   - Đảm bảo tên bảng là duy nhất trong cùng 1 document (tự động thêm hậu tố `Bảng 1`, `Bảng 2` nếu trùng).
2. **Giai đoạn 2: Nâng cấp Parser & Tokenizer**:
   - Tokenizer hiểu cú pháp `TableName!A1` và `'Tên Có Dấu'!A1:B3`.
   - Trả về `#REF!` nếu `TableName` không tồn tại trong tài liệu.
3. **Giai đoạn 3: Bộ điều phối tính toán toàn tài liệu (Document Engine)**:
   - Xây dựng Global Dependency Graph và cơ chế cập nhật chéo bảng.
   - Kiểm tra vòng lặp đệ quy toàn cục.
4. **Giai đoạn 4: Tương tác chuột chọn ô liên bảng**:
   - Cho phép click chọn ô ở bảng khác trong khi đang gõ công thức.
   - Vẽ khung viền highlight trên bảng nguồn.
5. **Giai đoạn 5: Tự động cập nhật khi cấu trúc bảng nguồn thay đổi**:
   - Đổi tên bảng -> Tự đổi tên trong công thức.
   - Thêm/xóa dòng cột ở bảng nguồn -> Tự dịch chuyển tọa độ ở bảng đích.

---

## 7. Kết luận & Khuyến nghị

1. **Về mặt sản phẩm**: Nhu cầu phổ biến nhất của người dùng văn phòng khi soạn thảo trong editor là tính toán gọn gàng ngay tại bảng hiện hành (tính tổng, thuế VAT, trung bình, làm tròn).
2. **Ưu tiên khuyến nghị**:
   - Hoàn thiện trọn vẹn bộ công thức nội bảng (Giai đoạn 2: `IF`, `IFERROR`, `COUNTA`...) trước.
   - Giữ tài liệu đề xuất này làm cơ sở thiết kế khi sản phẩm có nhu cầu nâng cấp lên tính năng nâng cao dạng Smart Document / Relational Tables.
