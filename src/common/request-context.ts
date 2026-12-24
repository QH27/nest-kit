import { AsyncLocalStorage } from 'node:async_hooks';

interface RequestContext {
  requestId: string;
}

// Giữ request ID cho mọi code chạy trong một request: logger, filter lỗi. requestIdMiddleware mở context.
export const requestContext = new AsyncLocalStorage<RequestContext>();

// undefined khi code chạy ngoài request: lúc khởi động, lúc tắt, trong worker.
export function currentRequestId(): string | undefined {
  return requestContext.getStore()?.requestId;
}
