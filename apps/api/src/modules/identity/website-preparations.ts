import { BadRequestException, Body, ConflictException, Controller, Header, Headers, HttpCode, NotFoundException, Post, UnauthorizedException } from '@nestjs/common';
import { z } from 'zod';
import { localDemoDatabaseEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { block } from '../adventure/editorial.contract';
import { sessionHash } from './website-account';

const states=z.array(z.strictObject({
  itemId:z.uuid(), status:z.enum(['pending','ready','skip']), intent:z.enum(['owned','explore']).optional(),
})).max(384);
export const preparationRequest=z.strictObject({
  articleId:z.uuid(), checklistId:z.uuid(), revision:z.int().positive(),
  save:z.strictObject({version:z.uuid().nullable(),states}).optional(),
});
export const preparationResponse=z.strictObject({
  revision:z.int().positive(),version:z.uuid().nullable(),states,
});
type Progress=z.infer<typeof preparationResponse>;

@Controller('v1/account/preparation')
export class WebsitePreparations {
  constructor(private readonly database:Database) {}

  @Post()
  @HttpCode(200)
  @Header('Cache-Control','private, no-store')
  async snapshot(@Headers('authorization') credential:string|undefined,@Body() body:unknown) {
    const hash=sessionHash(credential);
    const {articleId,checklistId,revision,save}=validate(preparationRequest,body);
    return this.database.transaction(async db=>{
      const {rows:[account]}=await db.query<{id:string}>(`SELECT a.id FROM website_sessions s JOIN website_accounts a ON a.id=s.account_id
        WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp() FOR UPDATE OF a FOR SHARE OF s`,[hash]);
      if (!account) throw new UnauthorizedException();
      const {rows:[current]}=await db.query(`SELECT b.block,b.revision FROM adventure_articles a JOIN adventure_article_blocks b
        ON b.article_id=a.id AND b.revision=a.published_revision WHERE a.id=$1 AND b.id=$2 AND a.archived_at IS NULL
        AND ($3 OR NOT a.is_demo) FOR SHARE OF a`,[articleId,checklistId,localDemoDatabaseEnabled()]);
      if (!current) throw new NotFoundException();
      if (revision!==current.revision) throw new ConflictException();
      const definition=block.parse(current.block);
      if (definition.hidden || definition.type!=='preparation') throw new NotFoundException();
      const ids=new Set(definition.content.groups.flatMap(g=>g.entries.map(i=>i.itemId)));
      const key=[account.id,articleId,checklistId];
      const {rows:[previous]}=await db.query<Progress>(`SELECT revision,version,states FROM website_preparations
        WHERE account_id=$1 AND article_id=$2 AND checklist_id=$3`,key);
      if (!save) return previous?{...previous,states:previous.states.filter(i=>ids.has(i.itemId))}:{revision,version:null,states:[]};
      if (new Set(save.states.map(i=>i.itemId)).size!==save.states.length || save.states.some(i=>!ids.has(i.itemId)))
        throw new BadRequestException();
      if ((previous?.version??null)!==save.version) {
        if (previous?.revision===revision && JSON.stringify(states.parse(previous.states))===JSON.stringify(save.states)) return previous;
        throw new ConflictException();
      }
      const {rows:[saved]}=await db.query<Progress>(`INSERT INTO website_preparations(account_id,article_id,checklist_id,revision,states)
        VALUES ($1,$2,$3,$4,$5) ON CONFLICT(account_id,article_id,checklist_id)
        DO UPDATE SET version=gen_random_uuid(),revision=excluded.revision,states=excluded.states,updated_at=now()
        RETURNING revision,version,states`,[...key,revision,JSON.stringify(save.states)]);
      return saved;
    });
  }
}
