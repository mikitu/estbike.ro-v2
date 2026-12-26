import type { operations } from '../contracts/api';
import { apiTransport } from './index';

type Get<K extends keyof operations> = operations[K] extends {responses:{200:{content:{"application/json":infer R}}}} ? R : never;
type Query<K extends keyof operations> = operations[K] extends {parameters:{query?:infer Q}} ? NonNullable<Q> : never;
export type ArticlePage = Get<'listEditorialArticles'>;
export type ArticleCard = ArticlePage['items'][number];
export type Article = Get<'getPublishedEditorialArticle'>;
export type ArticleQuery = Query<'listEditorialArticles'>;
export type ArticleBlock = Article['document']['blocks'][number];
export type EditorialContract = Get<'getEditorialContract'>;
export type ReferenceOption = Get<'listEditorialReferences'>['items'][number];
export type StaffArticle = Get<'getEditorialArticle'>;

export function createEditorialClient(baseUrl:string) {
  const request = apiTransport(baseUrl);
  const path = '/v1/public/adventure/articles';
  return {
    list(filters:ArticleQuery = {}) {
      const query = new URLSearchParams();
      for (const [key,value] of Object.entries(filters)) if (value !== undefined) query.set(key,String(value));
      return request<ArticlePage>(path+(query.size?'?'+query:''),{},{});
    },
    redirect(slug:string) {
      return request<Get<'resolveEditorialRedirect'>>(path+'/redirects/'+encodeURIComponent(slug),{},{});
    },
    detail(slug:string) {
      return request<Article>(path+'/'+encodeURIComponent(slug),{},{});
    },
  };
}
