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

type StartWebsiteLogin = operations['startWebsiteEmailLogin'];
type VerifyWebsiteLogin = operations['verifyWebsiteEmailLogin'];
type WebsiteChallenge = StartWebsiteLogin['responses'][202]['content']['application/json'];
type WebsiteSession = VerifyWebsiteLogin['responses'][200]['content']['application/json'];
type WebsiteAccount = operations['websiteAccount']['responses'][200]['content']['application/json'];
export type WebsiteSavedLists = operations['readWebsiteSavedLists']['responses'][200]['content']['application/json'];
export type WebsiteListChanges = operations['updateWebsiteSavedLists']['requestBody']['content']['application/json'];

export function createWebsiteAccountClient(baseUrl: string, bridgeSecret: string) {
  const send = apiTransport(baseUrl, 20000);
  const bridgeHeaders = { 'x-estbike-auth-key': bridgeSecret };
  return {
    requestCode(payload: StartWebsiteLogin['requestBody']['content']['application/json']) {
      return send<WebsiteChallenge>('/v1/account/email/start', { method: 'POST', headers: bridgeHeaders, body: JSON.stringify(payload) }, {});
    },
    verifyCode(payload: VerifyWebsiteLogin['requestBody']['content']['application/json']) {
      return send<WebsiteSession>('/v1/account/email/verify', { method: 'POST', headers: bridgeHeaders, body: JSON.stringify(payload) }, {});
    },
    profile(token: string) {
      return send<WebsiteAccount>('/v1/account/me', { headers: { authorization: 'Bearer ' + token } }, { signal: AbortSignal.timeout(4000) });
    },
    preparation(token:string,payload:operations['websitePreparation']['requestBody']['content']['application/json']) {
      return send<operations['websitePreparation']['responses'][200]['content']['application/json']>('/v1/account/preparation', {
        method:'POST',headers:{authorization:'Bearer '+token},body:JSON.stringify(payload),
      },{signal:AbortSignal.timeout(5000)});
    },
    savedLists(token: string) {
      return send<WebsiteSavedLists>('/v1/account/saved', { headers: { authorization: 'Bearer ' + token } }, { signal: AbortSignal.timeout(5000) });
    },
    updateSavedLists(token: string, payload: WebsiteListChanges) {
      return send<WebsiteSavedLists>('/v1/account/saved', {
        method: 'POST', headers: { authorization: 'Bearer ' + token }, body: JSON.stringify(payload),
      }, { signal: AbortSignal.timeout(8000) });
    },
    logout(token: string) {
      return send<void>('/v1/account/logout', { method: 'POST', headers: { authorization: 'Bearer ' + token } }, { signal: AbortSignal.timeout(4000) });
    },
  };
}
