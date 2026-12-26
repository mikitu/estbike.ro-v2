import { websiteApiBase } from "../../../../lib/website-api";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const base = await websiteApiBase();
  if (!base || !/^[a-f0-9-]{36}$/i.test(id)) return new Response(null, {status:404});
  const response = await fetch(new URL("/v1/public/showroom-assets/"+id,base),{cache:"no-store"});
  const type = response.headers.get("content-type") ?? "";
  if (!response.ok || !/^image\/(png|jpeg|webp)$/.test(type)) return new Response(null,{status:404});
  return new Response(response.body,{headers:{
    "Content-Type":type,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",
  }});
}
