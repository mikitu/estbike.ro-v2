import { requireSession } from "../../../lib/session";
import { reference } from "../../../lib/presentation";

export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}) {
  const id=reference((await params).id);
  if (!id) return new Response(null,{status:404});
  const session=await requireSession();
  if (!session.principal.permissions.includes("workshop.appointments.manage")) return new Response(null,{status:404});
  const file=await session.api.certificationFile(id);
  const headers=new Headers({"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":"sandbox; default-src 'none'"});
  for (const name of ["Content-Type","Content-Disposition"]) {
    const value=file.headers.get(name);
    if (value) headers.set(name,value);
  }
  return new Response(file.ok?file.body:null,{status:file.status,headers});
}
