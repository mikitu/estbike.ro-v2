import Link from "next/link";
import { DataTable,Feedback,Pagination,ValueList } from "../components/management";
import { Action,Field } from "../components/operations";
import type { Principal } from "../lib/access";
import { date,pageQuery,reference } from "../lib/presentation";
import type { Km0Api } from "../lib/staff-api";

export async function Catalogue({api,principal,path,id,offset,limit}:{
  api:Km0Api;principal:Principal;path:string;id?:string;offset?:string;limit?:string;
}) {
  if (id) {
    const recordId=reference(id);
    if (!recordId) return <Feedback title="Referință invalidă">Verifică identificatorul înregistrării.</Feedback>;
    const item=await api.get("/v1/staff/customers/{id}",{params:{id:recordId}});
    return <div className="operation-stack"><Link href={path}>Înapoi la listă</Link>
      <section className="table-card message"><h2>{item.name}</h2><ValueList fields={[
        ["Referință",item.id],["E-mail",item.email],["Telefon",item.phone],["Creat",date(item.createdAt)],
      ]}/></section>
    </div>;
  }
  const page=await api.get("/v1/staff/customers",{query:pageQuery(offset,limit)});
  return <div className="operation-stack">
    <DataTable columns={["Client","E-mail","Telefon","Creat"]} rows={page.items.map(item=>({key:item.id,cells:[
      <Link key="name" href={path+"/"+item.id}>{item.name}</Link>,item.email??"—",item.phone??"—",date(item.createdAt),
    ]}))}/>
    <Pagination resize base={path} state={{}} page={page}/>
    <Action principal={principal} operation="customer" title="Adaugă client">
      <Field name="name" label="Nume"/><Field name="email" label="E-mail" type="email" optional/><Field name="phone" label="Telefon" type="tel" optional/>
    </Action>
  </div>;
}
