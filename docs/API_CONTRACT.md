# API contract v2

Nguồn gốc là `nest-kit`. `web-kit` và `flutter-kit` giữ bản sao giống hệt. Muốn đổi thì sửa ở `nest-kit` trước, tăng số phiên bản ở tiêu đề, rồi chép sang hai repo kia.

## Quy ước chung

- Base path: `/api/v1`. Body là JSON, tên field dùng `camelCase`.
- ID luôn là string. Client không suy ra điều gì từ nội dung ID.
- Thời điểm: ISO 8601, giờ UTC, ví dụ `2026-12-22T14:00:00.000Z`. Client tự đổi sang múi giờ người dùng.
- Ngày không kèm giờ: `YYYY-MM-DD`.
- Tiền: `{ "amount": 150000, "currency": "VND" }`. `amount` là số nguyên theo đơn vị nhỏ nhất của loại tiền đó (VND là đồng, USD là cent).

## Thành công

- Một đối tượng: trả thẳng đối tượng, không bọc thêm lớp nào.
- `GET`, `PATCH`: 200. `POST` có tạo mới: 201. `POST` không tạo gì (đăng nhập, refresh): 200. `DELETE`: 204, không có body.

## Danh sách

- Mặc định dùng cursor: `?limit=20&cursor=...` trả `{ "items": [], "nextCursor": "..." }`. `nextCursor` là `null` khi hết dữ liệu.
- Chỉ bảng quản trị cần số trang mới dùng offset: `?page=1&pageSize=20` trả `{ "items": [], "page": 1, "pageSize": 20, "total": 0 }`.
- `limit` và `pageSize` tối đa 100.
- Sắp xếp: `?sort=-createdAt,name` (dấu `-` là giảm dần). Mỗi bộ lọc là một query param có tên riêng.

## Sửa đồng thời

- Tài nguyên sửa được có field `version` (số nguyên) trong response.
- `PATCH` gửi kèm `version` mà client đang có, trong body. `version` đã cũ thì nhận 409 `conflict`: client tải lại tài nguyên rồi mới sửa tiếp.

## Lỗi

```json
{
  "statusCode": 400,
  "errorCode": "validation_failed",
  "message": "Dữ liệu không hợp lệ",
  "fieldErrors": [{ "field": "email", "message": "Email không đúng định dạng" }],
  "requestId": "..."
}
```

- `fieldErrors` chỉ có khi `errorCode` là `validation_failed`.
- Client rẽ nhánh theo `errorCode`, không theo `message`.

| Status | errorCode |
|---|---|
| 400 | `validation_failed` |
| 401 | `missing_credentials`, `invalid_token`, `invalid_credentials`, `refresh_token_invalid`, `refresh_token_expired`, `refresh_token_reused` |
| 403 | `forbidden` |
| 404 | `not_found` |
| 409 | `conflict` |
| 429 | `rate_limited`, kèm header `Retry-After` |
| 500 | `internal_error` |

## Đăng nhập

| Endpoint | Body | Trả về |
|---|---|---|
| `POST /auth/register` | `{ email, password, name }` | 201, giống login |
| `POST /auth/login` | `{ email, password }` | 200, `{ accessToken, refreshToken, expiresIn, user }` |
| `POST /auth/refresh` | `{ refreshToken }` | 200, `{ accessToken, refreshToken, expiresIn }` |
| `POST /auth/logout` | `{ refreshToken }` | 204 |
| `POST /auth/logout-all` | không có | 204 |
| `GET /auth/me` | không có | 200, `user` |

- Access token là JWT, sống 15 phút, gửi qua `Authorization: Bearer`.
- `expiresIn` là thời gian sống của access token, tính bằng giây (15 phút là `900`).
- `user` có dạng `{ id, email, name, role, createdAt }`. `role` là `"user"` hoặc `"admin"`.
- Mỗi refresh token dùng đúng một lần. Dùng lại token cũ thì nhận 401 `refresh_token_reused` và cả phiên đó bị thu hồi.
- Vì vậy client chỉ được có một request refresh đang chạy. Các request khác chờ kết quả của nó. Refresh lỗi thì đăng xuất.
- Web: Next.js server giữ cả hai token trong cookie `HttpOnly`. JavaScript trên trình duyệt không bao giờ thấy token.
- Mobile: lưu token trong secure storage.

## Chưa chốt

Upload file, WebSocket, OTP, đăng nhập Google, và `errorCode` cho các status chưa có trong bảng lỗi (ví dụ 413, 422, 503). Chốt ở `nest-kit` khi làm tới, không tự đặt ra ở phía client.

## Lịch sử phiên bản

- v2 (2026-12-22): thêm mục Sửa đồng thời (`version` khi `PATCH`), đơn vị của `expiresIn`, dạng của `user`; thêm `errorCode` cho status ngoài bảng vào mục Chưa chốt.
- v1 (2026-12-22): bản đầu tiên.
