import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { requestContext } from './request-context.js';

const REQUEST_ID_HEADER = 'X-Request-Id';
// Giá trị này đi vào log và body lỗi, nên chỉ nhận chuỗi ngắn không có ký tự lạ.
const ACCEPTED_REQUEST_ID = /^[\w.-]{1,128}$/;

// Đăng ký bằng app.use() trong configure-app.ts, trước body parser, guard và route:
// mọi response, kể cả 401, 404, 429 và lỗi parse body, đều có header này.
export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header(REQUEST_ID_HEADER);
  const requestId = incoming !== undefined && ACCEPTED_REQUEST_ID.test(incoming) ? incoming : randomUUID();
  res.setHeader(REQUEST_ID_HEADER, requestId);
  requestContext.run({ requestId }, next);
}
