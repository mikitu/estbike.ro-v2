import { equal, deepEqual, ok } from "node:assert/strict";
import { test } from "node:test";
import { candidate, count, rememberRegister, sources } from "../lib/register-count-model.ts";

const models="/v1/staff/showroom-manager/models";
test("each alternative replaces just its own filter and resets pagination",()=>{
  const page={items:[], total:7};
  rememberRegister(page,models,undefined,{universe:"moto",discipline:"Sport",manufacturerId:"honda",q:"cb",offset:50,limit:25});
  const source=sources.get(page);
  deepEqual(candidate(source,"discipline","").query,{universe:"moto",manufacturerId:"honda",q:"cb",excludeDiscipline:"Scuter"});
  equal(candidate(source,"discipline","Scuter").query.excludeDiscipline,undefined);
  equal(candidate(source,"universe","velo").query.excludeDiscipline,undefined);
  equal(source.query.discipline,"Sport");
  equal(source.query.offset,"50");
});
test("warehouse paths and implicit defaults",()=>{
  const path="/v1/staff/warehouses/{locationId}";
  const id="00000000-0000-0000-0000-000000000001";
  equal(candidate({path,query:{}},"location",id).params.locationId,id);
  equal(candidate({path,query:{}},"location","../"),undefined);
});
test("clearing categories also clears descendants",()=>{
  deepEqual(candidate({path:"/v1/staff/catalogue/products",query:{categoryId:"x",descendants:"1",status:"draft"}},"categoryId","").query,{scope:"all",status:"draft"});
});
test("counts are independent of page size and never sum a partial response",async()=>{
  for(const total of [0,1,25,100,101,200,201,301,400,517,10037,12425]){
    let requests=0;
    const api={get:async(_, {query:{offset,limit}})=>{
      requests++;
      const size=Math.max(0,Math.min(total-offset,limit,50));
      return {items:Array(size),hasMore:offset+size<total};
    }};
    equal(await count(api,{path:models,query:{}},["scope","demo"]),total);
    ok(requests<20);
  }
  equal(await count({get:async()=>({items:[],hasMore:true})},{path:models,query:{}},["scope","demo"]),null);
});
test("reuse the active total only when all filters match",async()=>{
  const source={path:models,query:{status:"published",offset:"25"},total:90};
  equal(await count({},source,["status","published"]),90);
  equal(await count({get:async()=>({total:0})},source,["status","draft"]),0);
});
