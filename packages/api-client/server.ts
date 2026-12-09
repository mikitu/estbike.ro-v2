import { env } from 'node:process';
import type { operations } from '../contracts/api';
import { apiTransport } from './index';

type Options = { signal?: AbortSignal; requestId?: string };
type Query = NonNullable<operations['listRequests']['parameters']['query']>;
type Page = operations['listRequests']['responses'][200]['content']['application/json'];
type Detail = operations['getRequest']['responses'][200]['content']['application/json'];
type StatusUpdate = operations['updateRequestStatus']['requestBody']['content']['application/json'];

export function createStaffClient(baseUrl: string, getToken: () => string | Promise<string>) {
  const send = apiTransport(baseUrl);
  const headers = async () => {
    const token = await getToken();
    if (!token) throw new Error('Missing operator credential.');
    return { authorization: 'Bearer ' + token };
  };

  return {
    async listRequests(filters: Query = {}, options: Options = {}) {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value !== undefined) query.set(key, String(value));
      return send<Page>('/v1/requests?' + query, { headers: await headers() }, options);
    },
    async getRequest(id: string, options: Options = {}) {
      return send<Detail>('/v1/requests/' + encodeURIComponent(id), { headers: await headers() }, options);
    },
    async updateStatus(id: string, payload: StatusUpdate, options: Options = {}) {
      return send<Detail>('/v1/requests/' + encodeURIComponent(id) + '/status', {
        method: 'PATCH', headers: await headers(), body: JSON.stringify(payload),
      }, options);
    },
  };
}

export function staffApiBaseUrl() {
  const url = env.ESTBIKE_API_BASE_URL;
  if (!url) throw new Error('Set ESTBIKE_API_BASE_URL in the server environment.');
  return url;
}
