---
name: add-queue-job
description: Thêm job BullMQ 6 chạy nền, job trễ hoặc job định kỳ cho repo này - payload Zod chỉ chứa ID, jobId theo công việc, attempts và backoff, tách lỗi nên thử lại với lỗi không nên, lịch bằng upsertJobScheduler, processor chỉ chạy ở worker. Dùng khi thêm việc chạy nền, gửi email hay thông báo qua queue, job trễ, job định kỳ, hoặc sửa processor.
---

# Thêm job vào queue

Tài liệu dùng trong skill này:

- `docs/ARCHITECTURE.md` mục 9 (cron: cách đã chốt) và mục 10 (queue và worker).
- Skill `nestjs-production`, phần BullMQ. Chỗ skill đó khác repo (`jobId` có `:`, `@Cron()`): `docs/SKILLS.md` mục 3.
- Tài liệu chính thức: `https://docs.nestjs.com/application/queues.md`, `https://docs.bullmq.io`.

File liên quan: `src/modules/<tên>/<tên>.jobs.ts`, `src/modules/<tên>/<tên>.processor.ts`, `src/worker.module.ts`, `src/worker.ts`, `src/infra/queue/`.

## Các bước

1. **Định nghĩa job** trong `src/modules/<tên>/<tên>.jobs.ts`:
   - Tên queue (kebab-case) và tên job.
   - Payload bằng Zod, chỉ chứa ID và giá trị nhỏ cần để tìm lại dữ liệu: `z.object({ userId: z.uuid() })`. Không chứa cả đối tượng, không chứa token, mật khẩu, dữ liệu cá nhân: Redis lưu nguyên văn và dữ liệu có thể đã đổi khi job chạy.
   - Hàm dựng `jobId` theo công việc: `` `welcome-email-${userId}` ``, job theo kỳ thì thêm kỳ: `` `invoice-reminder-${invoiceId}-2026-12` ``. Không có `:`, không toàn chữ số.
   - `attempts` và `backoff` đặt rõ cho job này, ví dụ `{ attempts: 5, backoff: { type: 'exponential', delay: 10_000 } }`. Không dựa vào mặc định (BullMQ mặc định chạy một lần, không thử lại).
2. **Đẩy job** từ service của module, sau khi transaction đã commit: `@InjectQueue('<queue>')` rồi `queue.add(name, payload, { jobId, attempts, backoff })`. Job trễ thêm `delay` (mili giây). Đăng ký queue trong module bằng `BullModule.registerQueue({ name })`.
3. **Processor** trong `src/modules/<tên>/<tên>.processor.ts`:
   - `@Processor('<queue>')`, class `extends WorkerHost`, hàm `process(job)`. Một queue nhiều tên job thì `switch (job.name)`.
   - Dòng đầu `process()`: parse `job.data` bằng schema Zod của job.
   - Nạp dữ liệu mới nhất từ database theo ID trong payload.
   - Khai báo processor trong `providers` của `src/worker.module.ts`, không khai báo trong module mà `AppModule` import, để API không bao giờ chạy job.
4. **Tách lỗi nên thử lại với lỗi không nên**:
   - Nên thử lại (mạng, timeout, dịch vụ ngoài trả 5xx hoặc 429): ném lỗi như thường, BullMQ thử lại theo `backoff`.
   - Không nên thử lại (payload sai schema, bản ghi đã bị xóa, dịch vụ ngoài trả 4xx do dữ liệu sai): ném `UnrecoverableError` từ `bullmq`, job sang failed ngay.
   - Không bắt lỗi rồi coi như xong.
5. **An toàn khi chạy hai lần.** BullMQ có thể chạy lại một job (thử lại, worker chết giữa chừng). Processor phải cho cùng kết quả khi chạy lần hai:
   - Ghi kết quả bằng ràng buộc unique trong database (ví dụ bảng `email_deliveries` unique theo `jobId`), hoặc kiểm trạng thái trước khi làm và cập nhật trạng thái trong cùng transaction.
   - Gọi dịch vụ ngoài có hỗ trợ khóa idempotency thì gửi kèm `jobId`.
   - Thêm job trùng `jobId` khi job cũ còn giữ trong Redis thì BullMQ bỏ qua, nhưng job cũ đã bị xóa thì thêm lại được. Nên `jobId` không thay được bước này.
6. **Job định kỳ** dùng đúng cách đã chốt ở `docs/ARCHITECTURE.md` mục 9:
   - Trong `onApplicationBootstrap()` của processor: `queue.upsertJobScheduler('<tên-lịch>', { pattern: '0 0 7 * * 1', tz: 'Asia/Ho_Chi_Minh' }, { name, data, opts: { attempts, backoff } })`. Pattern có trường giây ở đầu.
   - Không dùng option `repeat` của `Queue.add()`: BullMQ 6 đã bỏ. Không dùng `@Cron()` của `@nestjs/schedule`.
   - Job do scheduler sinh có id nội bộ, nên chống trùng theo kỳ trong database (unique theo kỳ), không theo `jobId`.
   - Bỏ một lịch thì thêm `removeJobScheduler('<tên-lịch>')` trong cùng thay đổi.
7. **Job cha con**: `BullModule.registerFlowProducer()`, đặt `failParentOnFailure` hoặc `ignoreDependencyOnFailure` rõ ràng ở job con. Không dùng `deduplication` trên job trong flow.
8. **Job lỗi hẳn xem lại được**: giữ theo `removeOnFail` ở `src/infra/queue/`; xem bằng `queue.getFailed()`, chạy lại bằng `job.retry('failed', { resetAttemptsMade: true })`. Log lỗi kèm `jobId`, không kèm payload có dữ liệu nhạy cảm.

## Test

- Unit test processor: gọi `process()` hai lần với cùng job, kết quả chỉ có một (một email trong `InMemoryMailTransport`, một dòng trong database).
- Payload sai schema: `process()` ném `UnrecoverableError`.
- Test với Redis thật: job ném `UnrecoverableError` nằm ở failed, không thử lại; `job.retry()` chạy lại được.
- Job trễ và lịch: kiểm `delay` hoặc lịch đã được tạo (`queue.getJobSchedulers()`), không chờ thời gian thật trong test.

## Xong khi

- Test cho thấy chạy hai lần không sinh kết quả trùng.
- Job lỗi hẳn nằm ở failed và xem lại được.
- Processor chỉ được khai báo ở `src/worker.module.ts`.
- Job có `attempts` và `backoff` đặt rõ, `jobId` đúng quy ước.
