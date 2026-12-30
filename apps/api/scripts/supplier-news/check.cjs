const {Database}=require('../../dist/core/database');
const {scan,snapshot}=require('../../dist/modules/suppliers/news-scan');
const {execFileSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const path=require('node:path');
async function main(){
  const url=new URL(process.env.DATABASE_URL);
  if(process.env.ENVIRONMENT!=='development'||url.hostname!=='127.0.0.1'||url.port!=='5432'||url.pathname!=='/km0_demo_local')throw Error('local only');
  const db=await Database.create();
  try {
    const {rows}=await db.pool.query("SELECT id,code FROM suppliers WHERE code NOT LIKE 'demo-%' ORDER BY code");
    for(const {id,code} of rows){
      if(process.argv.includes('--only') && code!==process.argv[process.argv.indexOf('--only')+1])continue;
      let reason='Sursa nu a putut fi citită. Verifică accesul și exportul.';
      try{
        const args=[path.join(__dirname,'collect.py'),code];
        if(process.argv.includes('--offline'))args.push('--offline');
        let notice;
        const collect=()=>execFileSync('python3',args,{encoding:'utf8',timeout:130000,maxBuffer:100000000,stdio:['ignore','pipe','ignore']});
        let raw;
        try {raw=collect();}
        catch{
          if(args.includes('--offline'))throw Error();
          args.push('--offline');
          raw=collect();
          notice='Acces online indisponibil. Ultimul export local.';
          process.exitCode=2;
        }
        reason='Export invalid sau gol. Ultima referință a fost păstrată.';
        const feed=snapshot.parse(JSON.parse(raw));
        reason='Comparație nereușită. Verifică data sursei și baza locală.';
        const count=await scan(db,id,feed,notice);
        const stale=Date.now()-Date.parse(feed.observed)>86400000;
        console.log(code,feed.entries.length,count,notice?'CACHE':stale?'STALE':feed.complete?'OK':'PARTIAL');
        if(stale)process.exitCode=2;
      }catch(e){
        console.error(code,reason,e.code||e.name,e.issues?.[0]?.path);
        await db.pool.query("INSERT INTO supplier_news_runs(id,supplier_id,scope,status,line_count,issue) VALUES ($1,$2,$3,'error',0,$4)",[randomUUID(),id,code,reason]);
        process.exitCode=2;
      }
    }
  }finally{await db.onApplicationShutdown()}
}
main().catch(()=>{console.error('Verificarea nu a putut porni.');process.exitCode=1});
