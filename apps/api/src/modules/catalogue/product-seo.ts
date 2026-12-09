import { ConflictException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { appConfig } from '../../core/config';
import { mediaSource } from './product-media-policy';

const seoText = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\x00]*$/).nullable();
export const seoOverrides = z.strictObject({
  title: seoText(160),
  description: seoText(500),
  socialTitle: seoText(160),
  socialDescription: seoText(500),
  socialImage: mediaSource.nullable(),
  allowIndexing: z.boolean(),
});
export type SeoOverrides = z.infer<typeof seoOverrides>;
export const seoWorkspace = z.object({
  settings: seoOverrides,
  automatic: z.object({ title: z.string(), description: z.string(), image: z.string().nullable() }),
  publicOrigin: z.url(),
  canonicalUrl: z.url(),
  path: z.string(),
});

export function productSeo(
  product: { name: string; slug: string; description: string },
  overrides: SeoOverrides | undefined,
  media: { src: string; role: string }[],
) {
  const publicOrigin = appConfig().ESTBIKE_PUBLIC_SITE_ORIGIN;
  const path = '/produse/' + encodeURIComponent(product.slug);
  const settings = overrides ?? {
    title: null, description: null, socialTitle: null, socialDescription: null, socialImage: null, allowIndexing: true,
  };
  return {
    settings: {
      ...settings,
      socialImage: media.some(item => item.src === settings.socialImage) ? settings.socialImage : null,
    },
    automatic: {
      title: product.name + ' | EST BIKE',
      description: product.description,
      image: media.find(item => item.role === 'product')?.src ?? null,
    },
    publicOrigin,
    canonicalUrl: new URL(path, publicOrigin).href,
    path,
  };
}

export type ProductUrlState = { slug: string; isDemo: boolean; firstPublishedAt: Date | null; publishedAt: Date | null };

export function canChangeProductSlug(product: ProductUrlState) {
  return !product.isDemo && product.firstPublishedAt === null && product.publishedAt === null;
}

export async function ensureProductSlug(connection: PoolClient, product: ProductUrlState, candidate?: string) {
  if (!candidate || candidate === product.slug) return;
  if (!canChangeProductSlug(product)) throw new ConflictException('Established product URL requires a redirect');
  const path = '/produse/' + candidate;
  const { rows: [collision] } = await connection.query<{ taken: boolean }>(
    'SELECT EXISTS(SELECT 1 FROM products WHERE slug=$1) OR EXISTS(SELECT 1 FROM website_demo_pages WHERE path=$2) AS taken',
    [candidate, path],
  );
  if (collision.taken) throw new ConflictException('Product slug is already used');
}
