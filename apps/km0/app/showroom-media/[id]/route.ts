import { requireSession } from "../../../lib/session";
import { reference } from "../../../lib/presentation";

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  const id=reference((await params).id);
  if (!id) return new Response(null,{status:404});
  const session=await requireSession();
  if (!session.principal.permissions.some(item=>item==="vehicles.read"||item==="manufacturers.read"))
    return new Response(null,{status:404});
  const download=new URL(request.url).searchParams.get("download")==="1";
  const file=await session.api.showroomFile(id,download);
  const headers=new Headers({"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":"sandbox; default-src 'none'"});
  for (const name of ["Content-Type","Content-Disposition"]) {
    const value=file.headers.get(name);
    if (value) headers.set(name,value);
  }
  return new Response(file.ok?file.body:null,{status:file.status,headers});
}
