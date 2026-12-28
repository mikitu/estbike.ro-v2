import type { operations } from '../contracts/api';
import { apiTransport } from './index';

type Get<K extends keyof operations> = operations[K] extends {responses:{200:{content:{"application/json":infer R}}}} ? R : never;
type Query<K extends keyof operations> = operations[K] extends {parameters:{query?:infer Q}} ? NonNullable<Q> : never;
type Submit = operations['submitAdventureEnquiry'];
type Subscribe = operations['subscribeAdventureDestination'];
export type AdventureEnquiry = Submit['requestBody']['content']['application/json'];
export type PublicAdventurePage = Get<'browsePublicAdventure'>;
export type PublicAdventureDiscovery = Get<'getAdventureDiscovery'>;
export type PublicDestinationPage = Get<'listAdventureDestinations'>;
export type PublicAdventureDiscoveryItem = PublicAdventureDiscovery['items'][number];
export type PublicAdventureRecord = Get<'getPublicAdventure'>;
export type PublicAdventureCard = PublicAdventurePage['items'][number];
export type PublicAdventureSession = Get<'listPublicAdventureSessions'>['items'][number];
export type RideTogetherEvent = Get<'listRideTogetherEvents'>['items'][number];
export type RideTogetherQuery = Query<'listRideTogetherEvents'>;
export type AdventureBrowseQuery = Query<'browsePublicAdventure'>;
export type AdventureDiscoveryQuery = Query<'getAdventureDiscovery'>;

export function createAdventureClient(baseUrl: string) {
  const request = apiTransport(baseUrl);
  const base = '/v1/public/adventure';
  function read<T>(path: string, filters: object = {}) {
    const search = new URLSearchParams();
    for (const [key,value] of Object.entries(filters)) if (value !== undefined) search.set(key,String(value));
    return request<T>(base + path + (search.size ? '?' + search : ''), {}, {});
  }
  return {
    landing: (query: Query<'getPublicAdventureLanding'>) => read<Get<'getPublicAdventureLanding'>>('/content',query),
    destinations: (query: Query<'listAdventureDestinations'>) => read<PublicDestinationPage>('/destinations',query),
    browse: (query: AdventureBrowseQuery) => read<PublicAdventurePage>('/browse',query),
    discovery: (query: AdventureDiscoveryQuery) => read<PublicAdventureDiscovery>('/discovery',query),
    detail: (kind: PublicAdventureCard['kind'], slug: string) =>
      read<PublicAdventureRecord>('/content/'+kind+'/'+encodeURIComponent(slug),{includeConcepts:'true'}),
    events: (query: RideTogetherQuery) => read<Get<'listRideTogetherEvents'>>('/events',query),
    event: (slug: string) => read<Get<'getRideTogetherExperience'>>('/events/'+encodeURIComponent(slug)),
    sessions: (query: Query<'listPublicAdventureSessions'>) => read<Get<'listPublicAdventureSessions'>>('/sessions',query),
    subscribeDestination(slug: string, body: Subscribe['requestBody']['content']['application/json']) {
      return request<Subscribe['responses'][201]['content']['application/json']>(
        base + '/destinations/' + encodeURIComponent(slug) + '/subscriptions',
        { method:'POST',body:JSON.stringify(body) },{},
      );
    },
    submit(body: AdventureEnquiry, key: string, token?: string) {
      const headers = new Headers({ 'idempotency-key':key });
      if (token) headers.set('authorization','Bearer '+token);
      return request<Submit['responses'][201]['content']['application/json']>(base+'/enquiries',{
        method:'POST',headers,body:JSON.stringify(body),
      },{});
    },
  };
}
