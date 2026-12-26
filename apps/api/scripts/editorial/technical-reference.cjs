const {commercialWrite}=require('../../dist/modules/audit/commercial-write');

// A sourced technical trim for local editorial discovery, without offers, stock or sales bindings.
async function technicalReference(db,actor,model,stableId,{code,label,year,slug,universe,specs}) {
  const id=stableId('configuration:'+code);
  const lookup=async()=> (await db.pool.query(`SELECT id,vehicle_id,model_year,is_demo,specifications @> $2::jsonb AS matches
    FROM vehicle_variants WHERE code=$1`,[code,{...specs,editorialOnly:true}])).rows;
  if(!(await lookup()).length)await commercialWrite(db,actor,'showroom.local.technical-reference',model.id,async conn=>{
    const {rows:[vehicle]}=await conn.query('SELECT id FROM vehicles WHERE id=$1 AND is_demo AND universe=$2 AND slug=$3 AND archived_at IS NULL FOR UPDATE',[model.id,universe,slug]);
    if(!vehicle)throw Error('Verifică identitatea modelului '+slug);
    await conn.query('INSERT INTO vehicle_model_years(vehicle_id,model_year) VALUES($1,$2) ON CONFLICT DO NOTHING',[model.id,year]);
    await conn.query(`INSERT INTO vehicle_variants(id,vehicle_id,code,label,model_year,specifications,is_demo,publication_state)
      VALUES($1,$2,$3,$4,$5,$6,true,'published')`,[id,model.id,code,label,year,{...specs,editorialOnly:true}]);
  });
  const [row,...rest]=await lookup();
  if(rest.length||!row?.matches||!row.is_demo||row.id!==id||row.vehicle_id!==model.id||row.model_year!==year)
    throw Error('Verifică varianta '+code);
  return {kind:'configuration',id};
}
module.exports={technicalReference};
