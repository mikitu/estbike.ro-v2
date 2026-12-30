import {websiteApiBase} from "../../../lib/website-api";
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  const base=await websiteApiBase();
  if(!base||!/^\w{8}-[a-f0-9-]{27}$/i.test(id))return new Response(null,{status:404});
  const result=await fetch(new URL("/v1/public/showroom-assets/"+id,base),{cache:"no-store",redirect:"error"});
  if(!result.ok||result.headers.get("content-type")?.split(";")[0]!=="application/pdf")return new Response("Document indisponibil.",{status:404});
  return new Response(result.body,{headers:{"Content-Type":"application/pdf","Content-Disposition":"attachment; filename=document.pdf","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}
