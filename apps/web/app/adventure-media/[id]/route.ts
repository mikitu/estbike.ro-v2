import { websiteApiBase } from "../../../lib/website-api";

export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) return new Response(null,{status:404});
  const base=await websiteApiBase();
  if (!base) return new Response(null,{status:503});
  try {
    const media=await fetch(new URL("/v1/public/adventure/media/"+id,base),{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
    return new Response(media.ok?media.body:null,{status:media.status,headers:{
      "content-type":media.headers.get("content-type")??"application/octet-stream",
      "content-disposition":media.headers.get("content-disposition")??"inline",
      "x-content-type-options":"nosniff","cache-control":"private, no-store",
    }});
  } catch { return new Response(null,{status:503}); }
}
