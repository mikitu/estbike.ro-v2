import {PDFDocument,rgb} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { label,requirements,type Checklist,type Progress } from "./preparation";
import type { Article } from "../../../../packages/api-client/editorial";

export async function download(list:Checklist["content"],states:Progress,context:Article["document"]["highlights"],url?:string) {
  const doc=await PDFDocument.create();
  doc.setTitle(list.title);
  doc.registerFontkit(fontkit);
  const response=await fetch(new URL("../../node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf",import.meta.url));
  if(!response.ok) throw Error();
  const font=await doc.embedFont(await response.arrayBuffer(),{subset:true});
  const red=rgb(.78,.04,.08),ink=rgb(.07,.09,.11);
  let page=doc.addPage(), y=804;
  function line(text:string,size=10,x=36,color=ink){
    let row="";
    for(const word of text.split(/\s+/)){
      if(font.widthOfTextAtSize(row+" "+word,size)>550-x && row){draw(row);row="";}
      for(const c of (row?" ":"")+word){
        if(font.widthOfTextAtSize(row+c,size)>550-x){draw(row);row="";}
        row+=c;
      }
    }
    if(row)draw(row);
    function draw(value:string){
      if(y<36){page=doc.addPage();y=804;}
      page.drawText(value,{font,x,y,size,color});y-=size+3;
    }
  }
  line("EST BIKE  /  ADVENTURE                                      "+new Date().toLocaleDateString("ro-RO"),13,36,red);
  line(list.title,19);
  line(context.map(i=>[i.title,i.description].filter(Boolean).join(" · ")).join("   /   "),9);
  if(url)line(url,8);
  for(const group of list.groups){
    if(y<92){page=doc.addPage();y=804;}
    y-=8;
    line(group.title,13,36,red);
    for(const item of group.entries){
      const state=states[item.itemId];
      const ready=state?.status==="ready",skip=state?.status==="skip";
      const intent=skip?"Nu se aplică":state?.intent==="owned"?"Dețin deja":state?.intent==="explore"?"De achiziționat":"";
      line([ready?"[x]":"[  ]",label(item),"·",requirements[item.requirement],intent?"· "+intent:""].join(" "));
      if(item.condition)line(item.condition,8,56);
    }
  }
  const bytes=await doc.save();
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/pdf"}));
  link.download="checklist-est-bike.pdf";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
