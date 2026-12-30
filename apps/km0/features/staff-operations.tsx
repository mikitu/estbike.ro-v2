import Link from "next/link";
import { StatusLinks } from "../components/status-links";
import { ActionLink } from "../components/actions";
import { CataloguePicker } from "../components/catalogue-picker";
import { DataTable, Pagination } from "../components/management";
import { Action, Field, SelectField, TextField } from "../components/operations";
import { Register, searchParams } from "../components/register";
import { hasAllPermissions } from "../lib/access";
import { saleModes } from "../lib/operations";
import { date, dateTime, pageQuery, reference } from "../lib/presentation";
import { TaxonomyDrawer } from "./catalogue-taxonomy/drawer";
import type { RegisterProps } from "./supply";

export type StaffSection = "activitate"|"audit"|"sarcini"|"notificari"|"utilizatori"|"roluri"|"listari"|"calendar"|"performanta-service";
const tasks = { open:"Deschisă", done:"Finalizată",cancelled:"Anulată" } as const;
const appointments = { confirmed:"Confirmată",in_progress:"În lucru",completed:"Finalizată",cancelled:"Anulată" } as const;
const modes = { quote_required:"Necesită ofertă",direct_purchase:"Cumpărare directă (istoric)",availability_confirmation:"Confirmare disponibilitate",enquiry_only:"Doar solicitare" } as const;

function href(path:string, values:Record<string,string|undefined>) {
  const params = new URLSearchParams();
  for (const [name,value] of Object.entries(values)) if (value) params.set(name,value);
  return params.size ? path+"?"+params : path;
}

export async function StaffOperations(props: RegisterProps & { section:StaffSection }) {
  const { api,principal,path,query,section } = props;
  if (section === "activitate" || section === "audit") {
    const page = await api.get(section === "audit" ? "/v1/staff/audit" : "/v1/staff/activity",{ query:searchParams(query) });
    return <Register path={path} query={query} page={page} hint={section==="audit" ? "Jurnalul global al operațiilor autorizate." : "Operațiile auditate atribuite contului tău."}
      search="Caută eveniment sau referință">
      <DataTable columns={["Înregistrat","Acțiune","Resursă","Operator","Referință cerere"]} rows={page.items.map(item=>({
        key:item.id,cells:[dateTime(item.at),item.action,item.resource,item.actor ?? "Sistem",item.requestId ?? "—"],
      }))} />
    </Register>;
  }
  if (section === "sarcini") return Tasks(props);
  if (section === "calendar" || section === "performanta-service") return Calendar({ ...props,summary:section==="performanta-service" });
  if (section === "notificari") {
    const unread = query.unread === "1" ? "1" : undefined;
    const page = await api.get("/v1/staff/notifications",{ query:{ ...pageQuery(query.offset,query.limit),unread } });
    return <div className="operation-stack">
      <nav className="register-tabs" aria-label="Filtru notificări">
        <Link href={path} aria-current={!unread?"page":undefined}>Toate</Link>
        <Link href={path+"?unread=1"} aria-current={unread?"page":undefined}>Necitite</Link>
      </nav>
      <DataTable emptyTitle="Nicio notificare în această selecție" columns={["Sarcină atribuită","Primită","Stare","Acțiuni"]}
        rows={page.items.map(item=>({ key:item.id,cells:[
          <Link key="task" href={href("/operatiuni/sarcini",{ taskId:item.taskId })}>{item.title}</Link>,
          dateTime(item.createdAt),item.readAt?"Citită":"Necitită",
          item.readAt ? dateTime(item.readAt) : <Action key="read" principal={principal} operation="readNotification" target={item.id} title="Marchează ca citită" />,
        ] }))} />
      <Pagination resize base={path} state={{ unread }} page={page} />
    </div>;
  }
  if (section === "roluri") {
    const { api,principal }=props;
    const canDelegate=principal.roles?.includes("admin") && hasAllPermissions(principal,["staff.directory.manage"]);
    const [page,policy]=await Promise.all([api.get("/v1/staff/roles",{ query:searchParams(query) }),
      canDelegate?api.get("/v1/staff/role-policy",{}):undefined]);
    const state={ q:query.q,limit:String(page.limit),offset:String(page.offset) };
    const current=page.items.find(item=>item.code===query.edit&&item.managed);
    return <Register path={path} query={query} page={page} hint="Roluri, granturi delegate și roluri de sistem." search="Caută după codul rolului"
      action={policy?{ href:href(path,{ ...state,nou:"1" }),label:"Rol delegat nou" }:undefined}>
      <DataTable columns={["Rol","Conturi","Permisiuni","Acțiuni"]} rows={page.items.map(item=>({ key:item.code,cells:[
        item.code,item.members,<details key="grants"><summary>Vezi permisiunile ({item.permissions.length})</summary>
          <ul>{item.permissions.map(grant=><li key={grant}>{grant}</li>)}</ul></details>,
        item.managed&&policy?<ActionLink key="edit" href={href(path,{ ...state,edit:item.code })}>Editează rolul</ActionLink>:"Rol de sistem",
      ] }))} />
      {policy&&(query.nou==="1"||current)&&<TaxonomyDrawer title={current?"Editează rolul delegat":"Rol delegat nou"} returnTo={href(path,state)} editable>
        <Action principal={principal} operation={current?"roleEdit":"roleCreate"} title="Salvează rolul">
          {current?<><input type="hidden" name="code" value={current.code} /><input type="hidden" name="revision" value={current.revision} /></>:
            <Field name="code" label="Cod cu prefixul custom-" max={64} />}
          <fieldset><legend>Permisiuni delegate</legend>{policy.permissions.map(permission=><label className="check-field" key={permission}>
            <input type="checkbox" name="permission" value={permission} defaultChecked={current?.permissions.includes(permission)} />{permission}
          </label>)}</fieldset>
        </Action>
      </TaxonomyDrawer>}
    </Register>;
  }
  if (section === "utilizatori") {
    const page = await api.get("/v1/staff/directory",{ query:searchParams(query) });
    const back = href(path,{ q:query.q,limit:String(page.limit),offset:String(page.offset) });
    const selected = page.items.find(item=>item.id===query.edit);
    const canEdit = hasAllPermissions(principal,["staff.directory.manage"]);
    const managed = selected?.active&&canEdit&&principal.roles?.includes("admin")
      ? (await api.get("/v1/staff/roles",{ query:{ q:"custom-",limit:100 } })).items.filter(role=>role.managed) : [];
    return <Register path={path} query={query} page={page} hint="Conturile echipei, rolurile și starea autentificării prin email." search="Caută după nume sau email">
      <DataTable columns={["Nume","Email","Stare","Roluri","Acces prin email","Acțiuni"]}
        rows={page.items.map(item=>({ key:item.id,cells:[item.name,item.email,item.active?"Activ":"Inactiv",
          item.roles.join(", ")||"—",item.emailLoginEnabled?"Activat":"Dezactivat",
          item.active&&canEdit ? <ActionLink key="edit" href={href(path,{ q:query.q,limit:String(page.limit),offset:String(page.offset),edit:item.id })}>Editează profilul</ActionLink> : "—",
        ] }))} />
      {selected?.active && canEdit && <TaxonomyDrawer title="Editează profilul staff" returnTo={back} editable>
        <Action principal={principal} operation="staffProfile" target={selected.id} title="Salvează profilul">
          <input type="hidden" name="revision" value={selected.revision} /><Field name="name" label="Nume afișat" value={selected.name} max={100} />
        </Action>
        {managed.length>0&&<Action principal={principal} operation="roleAssign" target={selected.id} title="Actualizează rolul delegat">
          <input type="hidden" name="revision" value={selected.revision} />
          <label>Rol delegat<select name="code" required><option value="">Alege rolul</option>
            {managed.map(role=><option key={role.code} value={role.code}>{role.code}{selected.roles.includes(role.code)?" · atribuit":""}</option>)}
          </select></label>
          <SelectField name="active" label="Acțiune" options={["1","0"]} labels={{ "1":"Atribuie","0":"Retrage atribuirea" }} />
        </Action>}
      </TaxonomyDrawer>}
    </Register>;
  }
  const page = await api.get("/v1/staff/showroom/listings",{ query:searchParams(query) });
  const state = { q:query.q,limit:String(page.limit),offset:String(page.offset) };
  const selected = page.items.find(item=>item.id===query.edit);
  const canEdit = hasAllPermissions(principal,["vehicles.manage"]);
  return <Register path={path} query={query} page={page} hint="Listările comerciale asociate variantelor din fișele modelelor." search="Caută model sau cod de variantă">
    <DataTable columns={["Model","Variantă","An","Mod comercial","Publicare","Acțiuni"]} rows={page.items.map(item=>({
      key:item.id,cells:[
        <Link key="model" href={"/operatiuni/vehicule/"+item.vehicleId+"#variante"}>{item.manufacturer} {item.model}</Link>,
        item.variant+" · "+item.code,item.year,modes[item.saleMode],item.publishedAt?dateTime(item.publishedAt):"Ciornă",
        !item.isDemo && canEdit ? <ActionLink key="edit" href={href(path,{ ...state,edit:item.id })}>Editează listarea</ActionLink> : "—",
      ],
    }))} />
    {selected && !selected.isDemo && canEdit && <TaxonomyDrawer title="Editează listarea" returnTo={href(path,state)} editable>
      <Action principal={principal} operation="showroomListing" target={selected.id} title="Salvează modul comercial">
        <input type="hidden" name="revision" value={selected.revision} />
        <SelectField name="saleMode" label="Mod comercial" options={saleModes} labels={modes} value={selected.saleMode==="direct_purchase"?undefined:selected.saleMode} />
      </Action>
    </TaxonomyDrawer>}
  </Register>;
}

async function Tasks({ api,principal,path,query }: RegisterProps) {
  const status = Object.keys(tasks).find(key=>key===query.status) as keyof typeof tasks | undefined;
  const id = reference(query.taskId);
  const page = await api.get("/v1/staff/tasks",{ query:{ ...searchParams(query),status,taskId:id } });
  const state = { status,taskId:id };
  const back = href(path,{ ...state,q:query.q,limit:String(page.limit),offset:String(page.offset) });
  const edited = page.items.find(item=>item.id===query.edit);
  const canAssign = hasAllPermissions(principal,["staff.tasks.assign"]);
  return <Register path={path} query={query} state={state} page={page} hint="Sarcinile create de tine sau atribuite contului tău."
    search="Caută după titlu sau descriere" action={{ href:href(path,{ ...state,nou:"1" }),label:"Sarcină nouă" }}
    controls={<><StatusLinks page={page} options={tasks} link={key=>href(path,{status:key,q:query.q,taskId:id})}/>
      {(status||id)&&<ActionLink href={path}>Toate sarcinile</ActionLink>}</>}>
    <DataTable emptyTitle="Nicio sarcină în această selecție" columns={["Sarcină","Termen","Responsabil","Creată de","Stare","Acțiuni"]}
      rows={page.items.map(item=>({ key:item.id,cells:[
        <div key="task"><strong>{item.title}</strong>{item.detail&&<small>{item.detail}</small>}</div>,
        item.dueOn?date(item.dueOn):"—",item.assignee,item.createdBy,tasks[item.status],
        item.status==="cancelled" ? "—" :
          <ActionLink key="edit" href={href(path,{ ...state,q:query.q,limit:String(page.limit),offset:String(page.offset),edit:item.id })}>Gestionează</ActionLink>,
      ] }))} />
    {query.nou==="1" && <TaxonomyDrawer title="Sarcină nouă" returnTo={back} editable>
      <Action principal={principal} operation="taskCreate" title="Creează sarcina">
        <TaskFields />
        {canAssign && <CataloguePicker kind="staff" name="assigneeId" label="Responsabil opțional" required={false} />}
      </Action>
    </TaxonomyDrawer>}
    {edited && edited.status!=="cancelled" && <TaxonomyDrawer title={edited.title} returnTo={back}>
      {edited.canEdit && <Action principal={principal} operation="taskEdit" target={edited.id} title="Salvează sarcina">
        <input type="hidden" name="revision" value={edited.revision} />
        <TaskFields item={edited} />
        {canAssign ? <CataloguePicker kind="staff" name="assigneeId" label="Responsabil" selected={{ id:edited.assigneeId,label:edited.assignee }} />
          : <input type="hidden" name="assigneeId" value={edited.assigneeId} />}
      </Action>}
      <Action principal={principal} operation="taskState" target={edited.id} title={edited.status==="done"?"Redeschide sarcina":"Finalizează sarcina"}>
        <input type="hidden" name="revision" value={edited.revision} /><input type="hidden" name="status" value={edited.status==="done"?"open":"done"} />
      </Action>
      {edited.canEdit && <Action principal={principal} operation="taskState" target={edited.id} title="Anulează sarcina" confirmation="Confirmi anularea sarcinii?">
        <input type="hidden" name="revision" value={edited.revision} /><input type="hidden" name="status" value="cancelled" />
      </Action>}
    </TaxonomyDrawer>}
  </Register>;
}

function TaskFields({ item }: { item?:{ title:string;detail:string|null;dueOn:string|null } }) {
  return <>
    <Field name="title" label="Titlu" value={item?.title} max={120} />
    <TextField name="detail" label="Detalii" value={item?.detail??undefined} optional />
    <Field name="dueOn" label="Scadență" type="date" value={item?.dueOn??undefined} optional />
  </>;
}

async function Calendar({ api,path,query,summary }: RegisterProps & { summary:boolean }) {
  const today = new Intl.DateTimeFormat("sv-SE",{ timeZone:"Europe/Bucharest" }).format(new Date());
  const from = query.from || today;
  const to = query.to || new Date(Date.parse(from)+30*86_400_000).toISOString().slice(0,10);
  const dates = { from,to };
  const paging = { ...pageQuery(query.offset,query.limit),...dates };
  const page = summary ? await api.get("/v1/staff/workshop/calendar/summary",{ query:paging })
    : await api.get("/v1/staff/workshop/calendar",{ query:paging });
  return <div className="operation-stack">
    <form action={path} className="table-card query-tools">
      <Field name="from" label="De la" type="date" value={from} /><Field name="to" label="Până la" type="date" value={to} />
      <input type="hidden" name="limit" value={page.limit} /><button className="action-button">Aplică intervalul</button>
    </form>
    <DataTable emptyTitle="Nicio programare în acest interval"
      columns={summary?["Zi","Confirmate","În lucru","Finalizate","Anulate"]:["Zi confirmată","Vehicul","Locație","Stare","Acțiuni"]}
      rows={page.items.map(item=>"id" in item ? { key:item.id,cells:[
        date(item.day),item.manufacturer+" "+item.model,item.location??"—",appointments[item.status],
        <ActionLink key="open" href={"/operatiuni/programari/"+item.id}>Deschide programarea</ActionLink>,
      ] }:{ key:item.day,cells:[date(item.day),item.confirmed,item.inProgress,item.completed,item.cancelled] })} />
    <Pagination resize base={path} state={dates} page={page} />
  </div>;
}
