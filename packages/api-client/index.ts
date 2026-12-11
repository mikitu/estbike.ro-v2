import type { operations } from '../contracts/api';

type Request = operations['submitRequest']['requestBody']['content']['application/json'];
type VehicleAccessories = operations['publicVehicleAccessories'];
type VehicleAccessoryQuery = VehicleAccessories['parameters']['query'];
type VehicleAccessoryPage = VehicleAccessories['responses'][200]['content']['application/json'];
type Receipt = operations['submitRequest']['responses'][201]['content']['application/json'];
type Options = { signal?: AbortSignal; requestId?: string };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly requestId: string | null,
    message: string,
    readonly validation: readonly string[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function apiTransport(baseUrl: string, timeout = 8000) {
  const base = new URL(baseUrl);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) {
    throw new Error('Set the API base URL to an HTTP or HTTPS endpoint.');
  }

  return async function send<T>(path: string, init: RequestInit, options: Options): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('accept', 'application/json');
    if (init.body) headers.set('content-type', 'application/json');
    if (options.requestId) headers.set('x-request-id', options.requestId);
    const deadline = AbortSignal.timeout(timeout);
    const signal = options.signal ? AbortSignal.any([options.signal, deadline]) : deadline;
    const response = await fetch(new URL(path, base), { ...init, headers, signal, redirect: 'error', cache: 'no-store' });
    if (response.ok) return response.status === 204 ? undefined as T : await response.json() as T;
    const body: unknown = await response.json().catch(() => null);
    const problem = body && typeof body === 'object' && 'message' in body ? body.message : undefined;
    const message = typeof problem === 'string' ? problem : 'EST BIKE API request failed';
    const validation = Array.isArray(problem) ? problem.filter((entry): entry is string => typeof entry === 'string') : [];
    throw new ApiError(response.status, response.headers.get('x-request-id'), message, validation);
  };
}

export function createPublicClient(baseUrl: string) {
  const send = apiTransport(baseUrl);
  return {
    getVehicleAccessories(modelId: string, filters: VehicleAccessoryQuery, options: Options = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined) query.set(key, String(value));
      return send<VehicleAccessoryPage>('/v1/public/vehicles/' + encodeURIComponent(modelId) + '/accessories?' + query, {}, options);
    },
    submitRequest(payload: Request, options: Options & { idempotencyKey?: string } = {}) {
      const headers = new Headers();
      if (options.idempotencyKey) headers.set('idempotency-key', options.idempotencyKey);
      return send<Receipt>('/v1/requests', { method: 'POST', headers, body: JSON.stringify(payload) }, options);
    },
  };
}
