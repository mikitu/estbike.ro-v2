import { Body, ConflictException, Controller, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { operationsGrants } from '../identity/staff-grants';

const code = z.string().regex(/^custom-[a-z0-9]+(?:-[a-z0-9]+)*$/).max(64);
const revision = z.number().int().positive();
const permissions = z.array(z.string().regex(/^[a-z][a-z.]+$/).max(96)).max(80)
  .refine(value=>new Set(value).size===value.length);
export const createDelegatedRole = z.strictObject({ code,permissions });
export const editDelegatedRole = z.strictObject({ expectedRevision:revision,permissions });
export const assignDelegatedRole = z.strictObject({ code,enabled:z.boolean(),expectedRevision:revision });
export const delegatedPolicy = z.object({ permissions:z.array(z.string()) });
export const roleResult = z.object({ code:z.string(),revision });

@Controller('v1/staff')
@UseGuards(SessionGuard)
export class DelegatedRolesController {
  constructor(private readonly database:Database) {}

  @Get('role-policy')
  policy(@Req() {staff}:SessionRequest) {
    return { permissions:this.assignable(staff) };
  }

  @Post('roles')
  create(@Req() {staff}:SessionRequest,@Body() payload:unknown) {
    const input=validate(createDelegatedRole,payload);
    const allowed=this.assignable(staff);
    this.check(input.permissions,allowed);
    return commercialWrite(this.database,staff.id,'staff.role.create',input.code,async connection=>{
      await connection.query('INSERT INTO staff_roles(code,managed) VALUES($1,true)',[input.code]);
      await connection.query(`INSERT INTO staff_role_permissions(role_code,permission) SELECT $1, p FROM unnest($2::text[]) AS p`,
        [input.code,input.permissions]);
      return { code:input.code,revision:1 };
    });
  }

  @Patch('roles/:code')
  edit(@Req() {staff}:SessionRequest,@Param('code') raw:unknown,@Body() payload:unknown) {
    const role=validate(code,raw),input=validate(editDelegatedRole,payload);
    const allowed=this.assignable(staff);
    this.check(input.permissions,allowed);
    return commercialWrite(this.database,staff.id,'staff.role.update',role,async connection=>{
      const result=await connection.query(`UPDATE staff_roles SET revision=revision+1 WHERE code=$1 AND managed AND revision=$2`,
      [role,input.expectedRevision]);
      if (!result.rowCount) throw new ConflictException('Managed role revision changed');
      const {rows}=await connection.query<{permission:string}>('SELECT permission FROM staff_role_permissions WHERE role_code=$1',[role]);
      this.check(rows.map(row=>row.permission),allowed);
      await connection.query('DELETE FROM staff_role_permissions WHERE role_code=$1 AND NOT (permission=ANY($2::text[]))',[role,input.permissions]);
      await connection.query(`INSERT INTO staff_role_permissions(role_code,permission) SELECT $1,p FROM unnest($2::text[]) AS p
        ON CONFLICT DO NOTHING`,[role,input.permissions]);
      return { code:role,revision:input.expectedRevision+1 };
    });
  }

  @Patch('directory/:id/role')
  assign(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() payload:unknown) {
    const id=validate(canonicalId,raw),input=validate(assignDelegatedRole,payload);
    const allowed=this.assignable(staff);
    return commercialWrite(this.database,staff.id,'staff.role.assignment',id,async connection=>{
      const role=await connection.query('SELECT code FROM staff_roles WHERE code=$1 AND managed FOR SHARE',[input.code]);
      if (!role.rowCount) throw new NotFoundException('Managed role not found');
      const {rows}=await connection.query<{permission:string}>('SELECT permission FROM staff_role_permissions WHERE role_code=$1',[input.code]);
      this.check(rows.map(row=>row.permission),allowed);
      const updated=await connection.query(`UPDATE staff_accounts SET profile_revision=profile_revision+1 WHERE id=$1 AND active AND profile_revision=$2`,
        [id,input.expectedRevision]);
      if (!updated.rowCount) throw new ConflictException('Account revision changed');
      if (input.enabled) await connection.query('INSERT INTO staff_account_roles(staff_id,role_code) VALUES($1,$2) ON CONFLICT DO NOTHING',[id,input.code]);
      else await connection.query('DELETE FROM staff_account_roles WHERE staff_id=$1 AND role_code=$2',[id,input.code]);
      return { id };
    });
  }

  private assignable(staff:SessionRequest['staff']):readonly string[] {
    requirePermission(staff,'staff.directory.manage');
    if (!staff.roles.includes('admin')) throw new ForbiddenException('Administrator role required');
    return operationsGrants.filter(grant=>!grant.startsWith('staff.')&&staff.permissions.includes(grant));
  }

  private check(entries:readonly string[],allowed:readonly string[]) {
    if (entries.some(grant=>!allowed.includes(grant))) throw new ForbiddenException('Grant cannot be delegated');
  }
}
