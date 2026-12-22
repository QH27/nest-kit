---
name: debug-with-evidence
description: Tìm và sửa lỗi bằng bằng chứng - ghi điều đang xảy ra, nêu một giả thuyết nhỏ nhất, thu bằng chứng, tách triệu chứng với nguyên nhân gốc, sửa nhỏ nhất rồi chạy lại đúng kịch bản lỗi, báo cáo đủ 5 mục. Dùng khi có bug, test đỏ, lỗi build, app không khởi động, hoặc hành vi khác mong đợi.
---

# Debug có bằng chứng

Chưa có bằng chứng thì chưa sửa code. Mỗi bước dưới đây ghi lại kết quả, để cuối cùng báo cáo được.

## Các bước

1. **Ghi rõ ba điều**:
   - Điều đang xảy ra: lệnh đã chạy, request đã gửi, output hoặc lỗi nguyên văn.
   - Điều mong đợi: theo test, `docs/API_CONTRACT.md` hoặc yêu cầu.
   - Chỗ hai thứ tách nhau: bước, file, dòng, hay request đầu tiên cho kết quả khác.
   - Tái hiện được bằng một lệnh hoặc một test trước đã. Chưa tái hiện được thì việc đầu tiên là tìm cách tái hiện.
2. **Nêu một giả thuyết nhỏ nhất** giải thích được chỗ tách nhau. Một giả thuyết, không phải danh sách.
3. **Nói trước** nếu giả thuyết đúng thì phải thấy gì, và thấy gì thì giả thuyết sai.
4. **Thu bằng chứng**, chọn cách rẻ nhất trả lời được bước 3:
   - Stack trace đầy đủ, đọc từ frame đầu tiên trong code của repo.
   - Giá trị biến tại chỗ nghi ngờ.
   - Request và response thật: `curl -i`, hoặc Supertest in status, header, body.
   - Một test nhỏ tái hiện lỗi.
   - Log có chủ đích: một dòng log ở đúng chỗ, ghi giá trị cần xem, xóa sau khi xong. Không log token, mật khẩu, dữ liệu cá nhân.
   - Câu SQL Prisma sinh ra (`PRISMA_LOG_QUERIES=true`), trạng thái job trong BullMQ, dữ liệu trong database test.
   - Lỗi nghi do thư viện: đọc tài liệu và type của đúng bản đang cài (`npm ls <gói>`), không dựa vào trí nhớ.
5. **Bằng chứng trái giả thuyết thì bỏ giả thuyết**, quay lại bước 2 với điều vừa biết. Không sửa code theo giả thuyết đã sai.
6. **Phân biệt triệu chứng với nguyên nhân gốc.** Hỏi: sửa chỗ này thì lỗi có thể quay lại từ đường khác không? Ví dụ: 500 khi body có `null` là triệu chứng; schema cho `null` lọt qua là nguyên nhân. Thêm `try/catch`, giá trị mặc định hay kiểm `null` ở chỗ nổ thường chỉ che triệu chứng.
7. **Sửa nhỏ nhất ở nguyên nhân gốc.** Không refactor, không đổi tên, không format lại phần không liên quan. Thấy lỗi khác thì ghi vào báo cáo, không sửa luôn.
8. **Chạy lại đúng kịch bản lỗi ban đầu** ở bước 1 và thấy kết quả đúng. Thêm test giữ lỗi này không quay lại nếu chưa có. Chạy lại toàn bộ test liên quan: `npm test`, `npm run test:e2e`, `npm run build`.

## Lỗi hay gặp trong repo này

- `Nest can't resolve dependencies of X (?)`: provider thiếu trong module, chưa `exports`, hoặc class bị `import type`.
- `Cannot find module './x'`: import tương đối thiếu đuôi `.js`, hoặc chưa `npx prisma generate`.
- Body lỗi không đúng contract: lỗi không đi qua `src/common/http-exception.filter.ts`, hoặc loại lỗi chưa có trong bảng đổi lỗi ở `docs/ARCHITECTURE.md` mục 6.
- Route trả 403 cho mọi user: route chưa khai báo `@Can()`, `@Can.Anyone()` hay `@Public()`.
- E2e chạy được ở máy này mà không ở chỗ khác: cấu hình nằm trong `main.ts` thay vì `configureApp()`, hoặc biến môi trường được đọc trước khi test đặt.
- Job chạy hai lần sinh dữ liệu trùng: processor chưa an toàn khi chạy lại (skill `add-queue-job`).

## Báo cáo

Đủ 5 mục:

1. **Phát hiện**: điều đang xảy ra, điều mong đợi, chỗ tách nhau, cách tái hiện.
2. **Bằng chứng**: từng giả thuyết đã thử, điều đã thấy, giả thuyết nào bị bỏ và vì sao.
3. **Nguyên nhân gốc**: file và dòng, giải thích vì sao nó gây ra triệu chứng.
4. **Cách sửa**: thay đổi đã làm, vì sao đó là thay đổi nhỏ nhất.
5. **Kiểm chứng**: lệnh đã chạy lại, kết quả, test mới thêm.

## Xong khi

- Báo cáo đủ 5 mục trên.
- Kịch bản lỗi ban đầu chạy lại cho kết quả đúng.
- Thiếu bằng chứng ở mục nào thì nói rõ đang thiếu gì và cần gì để có, không đoán, không điền cho đủ.
