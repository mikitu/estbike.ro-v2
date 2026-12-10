import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, Get, Module, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, label, page, pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { searchPage } from '../../core/search-page';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

import { SmartBillComparisonController } from './smartbill-comparison';
import { DelegatedRolesController } from './delegated-roles';
import { ReferencesConfigController } from './references-and-config';
import { EstimatesController } from './estimates';
import { SalesRegisterController } from './sales-register';
import { OffersController } from './offers';
import { WorkshopOrdersController } from './workshop-orders';
import { OperationalRegistersController } from './operational-registers';

const q = z.string().trim().max(120).regex(/^[^\x00]*$/).default('');
const search = pageQuery.extend({ q });
const date = z.iso.date().refine(value=>value.slice(0,4)>='1000');
const taskState = z.enum(['open','done','cancelled']);
const revision = z.number().int().positive();
const shortDetail = z.string().trim().min(1).max(2000);
const fields = { title: label, detail: shortDetail.nullable(), dueOn: date.nullable() };
export const taskCreate = z.strictObject({ ...fields, assigneeId: canonicalId.optional() });
export const taskPatch = z.discriminatedUnion('type',[
  z.strictObject({ type:z.literal('state'), expectedRevision:revision,status:taskState }),
  z.strictObject({ type:z.literal('edit'), expectedRevision:revision,...fields,assigneeId:canonicalId }),
]);
export const updateStaffProfile = z.strictObject({ name: z.string().trim().min(1).max(100), expectedRevision:revision });
export const staffAuditRow = z.object({
  id:canonicalId,action:z.string(),resource:z.string(),actor:z.string().nullable(),requestId:z.string().nullable(),
  at:z.iso.datetime(),source:z.string(),
});
export const staffTask = z.object({
  id:canonicalId,title:z.string(),detail:z.string().nullable(),dueOn:z.iso.date().nullable(),status:taskState,
  revision,assigneeId:canonicalId,assignee:z.string(),createdBy:z.string(),canEdit:z.boolean(),
});
export const staffNotification = z.object({
  id:canonicalId,taskId:canonicalId,title:z.string(),createdAt:z.iso.datetime(),readAt:z.iso.datetime().nullable(),
});
export const staffDirectoryEntry = z.object({
  id:canonicalId,name:z.string(),email:z.string(),active:z.boolean(),emailLoginEnabled:z.boolean(),
  roles:z.array(z.string()),revision,
});
export const staffRole = z.object({ code:z.string(),permissions:z.array(z.string()),members:z.number().int(),managed:z.boolean(),revision });

@Controller('v1/staff')
@UseGuards(SessionGuard)
class StaffOperationsController {
  constructor(private readonly database: Database) {}

  @Get('activity')
  activity(@Req() { staff }: SessionRequest,@Query() query: unknown) {
    return this.timeline(query,staff.id);
  }

  @Get('audit')
  audit(@Req() { staff }: SessionRequest,@Query() query: unknown) {
    requirePermission(staff,'staff.audit.read');
    return this.timeline(query,null);
  }

  private timeline(query: unknown,actor: string | null) {
    return searchPage(this.database,query,`SELECT e.id,e.action,e.resource_id AS resource,a.display_name AS actor,
      e.request_id AS "requestId",e.recorded_at AS at,e.source
      FROM audit_events e LEFT JOIN staff_accounts a ON a.id=e.actor_id
      WHERE ($4::uuid IS NULL OR e.actor_id=$4)
        AND strpos(lower(concat_ws(' ',e.action,e.resource_id,e.request_id,a.display_name)),lower($1))>0
      ORDER BY e.recorded_at DESC,e.id DESC`,[actor]);
  }

  @Get('tasks')
  async tasks(@Req() { staff }: SessionRequest,@Query() values: unknown) {
    const filter = validate(search.extend({ status:taskState.optional(),taskId:canonicalId.optional() }),values);
    const { rows } = await this.database.pool.query(
      `SELECT t.id,t.title,t.detail,to_char(t.due_on,'YYYY-MM-DD') AS "dueOn",t.status,t.revision,
      t.assignee_id AS "assigneeId",a.display_name AS assignee,c.display_name AS "createdBy",t.created_by=$1 AS "canEdit"
      FROM staff_tasks t JOIN staff_accounts a ON a.id=t.assignee_id JOIN staff_accounts c ON c.id=t.created_by
      WHERE ($1 IN (t.assignee_id,t.created_by)) AND ($2::text IS NULL OR t.status=$2) AND ($6::uuid IS NULL OR t.id=$6)
      AND strpos(lower(concat_ws(' ',t.title,t.detail)),lower($3))>0
      ORDER BY t.due_on NULLS LAST,t.created_at DESC,t.id LIMIT $4 OFFSET $5`,
      [staff.id,filter.status??null,filter.q,filter.limit+1,filter.offset,filter.taskId??null]);
    return page(rows,filter);
  }

  @Post('tasks')
  create(@Req() { staff }: SessionRequest,@Body() payload: unknown) {
    const input = validate(taskCreate,payload);
    const assignee = input.assigneeId ?? staff.id;
    if (assignee !== staff.id) requirePermission(staff,'staff.tasks.assign');
    const id = randomUUID();
    return commercialWrite(this.database,staff.id,'staff.task.create',id,async connection => {
      if (!(await connection.query('SELECT 1 FROM staff_accounts WHERE id=$1 AND active',[assignee])).rowCount)
        throw new NotFoundException('Active assignee not found');
      await connection.query('INSERT INTO staff_tasks (id,title,detail,due_on,assignee_id,created_by) VALUES($1,$2,$3,$4,$5,$6)',
        [id,input.title,input.detail,input.dueOn,assignee,staff.id]);
      if (assignee !== staff.id) await connection.query(
        'INSERT INTO staff_notifications (id,recipient_id,task_id) VALUES($1,$2,$3)',[randomUUID(),assignee,id]);
      return { id };
    });
  }

  @Patch('tasks/:id')
  async change(@Req() { staff }: SessionRequest,@Param('id') raw: unknown,@Body() payload: unknown) {
    const id = validate(canonicalId,raw);
    const input = validate(taskPatch,payload);
    if (input.type==='edit' && input.assigneeId!==staff.id) requirePermission(staff,'staff.tasks.assign');
    return commercialWrite(this.database,staff.id,'staff.task.'+input.type,id,async connection => {
      const { rows:[current] } = await connection.query<{ revision:number; creator:string; assignee:string; status:string }>(
        'SELECT revision,created_by AS creator,assignee_id AS assignee,status FROM staff_tasks WHERE id=$1 AND ($2 IN (created_by,assignee_id)) FOR UPDATE',
        [id,staff.id]);
      if (!current || (input.type==='edit' && current.creator!==staff.id) ||
        (input.type==='state' && input.status==='cancelled' && current.creator!==staff.id)) throw new NotFoundException('Editable task not found');
      if (current.revision!==input.expectedRevision || current.status==='cancelled') throw new ConflictException('Task revision changed or cancelled');
      if (input.type==='state') await connection.query('UPDATE staff_tasks SET status=$2,revision=revision+1 WHERE id=$1',[id,input.status]);
      else {
        if (!(await connection.query('SELECT 1 FROM staff_accounts WHERE id=$1 AND active',[input.assigneeId])).rowCount)
          throw new NotFoundException('Active assignee not found');
        await connection.query('UPDATE staff_tasks SET title=$2,detail=$3,due_on=$4,assignee_id=$5,revision=revision+1 WHERE id=$1',
          [id,input.title,input.detail,input.dueOn,input.assigneeId]);
        if (input.assigneeId!==current.assignee && input.assigneeId!==staff.id) await connection.query(
          'INSERT INTO staff_notifications (id,recipient_id,task_id) VALUES($1,$2,$3)',[randomUUID(),input.assigneeId,id]);
      }
      return { id };
    });
  }

  @Get('notifications')
  async notifications(@Req() { staff }: SessionRequest,@Query() values: unknown) {
    const filter = validate(pageQuery.extend({ unread:z.enum(['1']).optional() }),values);
    const { rows } = await this.database.pool.query(`SELECT n.id,n.task_id AS "taskId",t.title,n.created_at AS "createdAt",n.read_at AS "readAt"
      FROM staff_notifications n JOIN staff_tasks t ON t.id=n.task_id
      WHERE n.recipient_id=$1 AND t.assignee_id=$1 AND (NOT $2 OR n.read_at IS NULL)
      ORDER BY n.created_at DESC,n.id DESC LIMIT $3 OFFSET $4`,[staff.id,Boolean(filter.unread),filter.limit+1,filter.offset]);
    return page(rows,filter);
  }

  @Patch('notifications/:id')
  async readNotification(@Req() { staff }: SessionRequest,@Param('id') raw: unknown,@Body() payload: unknown) {
    const id = validate(canonicalId,raw);
    validate(z.strictObject({}),payload);
    return commercialWrite(this.database,staff.id,'staff.notification.read',id,async connection=>{
      const result = await connection.query(`UPDATE staff_notifications SET read_at=COALESCE(read_at,clock_timestamp())
        WHERE id=$1 AND recipient_id=$2`,[id,staff.id]);
      if (!result.rowCount) throw new NotFoundException('Notification not found');
      return { id };
    });
  }

  @Get('directory')
  directory(@Req() { staff }: SessionRequest,@Query() values: unknown) {
    requirePermission(staff,'staff.directory.read');
    return searchPage(this.database,values,`SELECT a.id,a.display_name AS name,a.email,a.active,a.email_login_enabled AS "emailLoginEnabled",
        a.profile_revision AS revision,ARRAY(SELECT r.role_code FROM staff_account_roles r WHERE r.staff_id=a.id ORDER BY r.role_code) AS roles
      FROM staff_accounts a WHERE strpos(lower(concat_ws(' ',a.display_name,a.email,a.id::text)),lower($1))>0 ORDER BY a.display_name,a.id`);
  }

  @Get('task-assignees')
  assignees(@Req() { staff }: SessionRequest,@Query() values: unknown) {
    if (!['workshop.appointments.manage','locations.all'].every(grant=>staff.permissions.includes(grant)))
      requirePermission(staff,'staff.tasks.assign');
    return searchPage(this.database,values,`SELECT id,display_name AS label FROM staff_accounts
      WHERE active AND strpos(lower(concat_ws(' ',display_name,id::text,email)),lower($1))>0 ORDER BY display_name,id`);
  }

  @Patch('directory/:id')
  profile(@Req() { staff }: SessionRequest,@Param('id') raw: unknown,@Body() payload: unknown) {
    requirePermission(staff,'staff.directory.manage');
    const id = validate(canonicalId,raw);
    const input = validate(updateStaffProfile,payload);
    return commercialWrite(this.database,staff.id,'staff.profile.update',id,async connection => {
      const result = await connection.query(`UPDATE staff_accounts SET display_name=$2,profile_revision=profile_revision+1
       WHERE id=$1 AND profile_revision=$3 AND active`,[id,input.name,input.expectedRevision]);
      if (!result.rowCount) throw new ConflictException('Active staff profile revision changed');
      return { id };
    });
  }

  @Get('roles')
  roles(@Req() { staff }: SessionRequest,@Query() values: unknown) {
    requirePermission(staff,'staff.directory.read');
    return searchPage(this.database,values,`SELECT r.code,ARRAY(SELECT p.permission FROM staff_role_permissions p
        WHERE p.role_code=r.code ORDER BY p.permission) AS permissions,r.managed,r.revision,
        (SELECT count(*)::int FROM staff_account_roles a WHERE a.role_code=r.code) AS members
      FROM staff_roles r WHERE strpos(lower(r.code),lower($1))>0 ORDER BY r.code`);
  }
}
@Module({ imports:[IdentityModule],controllers:[StaffOperationsController,OperationalRegistersController,WorkshopOrdersController,OffersController,SalesRegisterController,EstimatesController,ReferencesConfigController,DelegatedRolesController,SmartBillComparisonController] })
export class StaffOperationsModule {}
