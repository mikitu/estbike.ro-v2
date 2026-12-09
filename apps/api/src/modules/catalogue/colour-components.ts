import { BadRequestException, Body, ConflictException, Controller, NotFoundException, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, label } from '../../core/commercial';
import { demoContentEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

export type ColourComponents = Record<string, string[]>;

function formatComponent(value: string) {
  const name = value.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ro');
  return name.charAt(0).toLocaleUpperCase('ro') + name.slice(1);
}

export function optionComponents(options: string[], saved: ColourComponents = {}): ColourComponents {
  return Object.fromEntries(options.map(option => {
    const values = Object.hasOwn(saved, option) ? saved[option] : option.split('/').map(formatComponent).filter(Boolean);
    return [option, [...new Set(values)]];
  }));
}

const component = z.string().trim().min(1).max(80).regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .’'-]*$/u).transform(formatComponent);
const option = z.strictObject({
  name: label,
  components: z.array(component).min(1).max(16).refine(values => new Set(values).size === values.length, 'Duplicate component'),
});
export const colourUpdate = z.strictObject({
  expectedVersion: z.number().int().positive(),
  options: z.array(option).min(1).max(100).refine(values => new Set(values.map(value => value.name)).size === values.length, 'Duplicate option'),
});

@Controller('v1/staff/products/:id/colour-components')
@UseGuards(SessionGuard)
export class ColourComponentsController {
  constructor(private readonly database: Database) {}

  @Patch()
  save(@Req() { staff }: SessionRequest, @Param('id') rawId: unknown, @Body() rawBody: unknown) {
    requirePermission(staff, 'products.manage');
    const id = validate(canonicalId, rawId);
    const input = validate(colourUpdate, rawBody);
    return commercialWrite(this.database, staff.id, 'catalogue.product.colours', id, async connection => {
      const { rows: [product] } = await connection.query(
        'SELECT version FROM products WHERE id = $1 AND (NOT is_demo OR $2) FOR UPDATE', [id, demoContentEnabled()],
      );
      if (!product) throw new NotFoundException('Product not found');
      if (product.version !== input.expectedVersion) throw new ConflictException('Product version changed');
      const { rows } = await connection.query<{ colour: string }>(
        "SELECT DISTINCT attributes->>'colour' AS colour FROM product_variants WHERE product_id = $1", [id],
      );
      const colours = new Set(rows.map(row => row.colour));
      if (input.options.some(value => !colours.has(value.name))) throw new BadRequestException('Colour option is not used by this product');
      const values = Object.fromEntries(input.options.map(value => [value.name, value.components]));
      const { rows: [updated] } = await connection.query(
        'UPDATE products SET colour_components = colour_components || $2::jsonb, version = version + 1 WHERE id = $1 RETURNING id, version',
        [id, JSON.stringify(values)],
      );
      return updated;
    });
  }
}
