const { randomUUID } = require("node:crypto");
const { isDeepStrictEqual } = require("node:util");
const { Database } = require("../../dist/core/database");
const { AdventureContent } = require("../../dist/modules/adventure/content.repository");
const { contentInput } = require("../../dist/modules/adventure/contracts");
const { commercialWrite } = require("../../dist/modules/audit/commercial-write");

const slug = "piatra-craiului-mtb";
const assetPrefix = "/assets/adventure/velo/piatra-craiului-repere/";
const landmarks = [
  { name:"Prăpăstiile Zărneștilor", latitude:45.52413, longitude:25.27691, source:"https://www.openstreetmap.org/node/576014669" },
  { name:"La Table", latitude:45.51758, longitude:25.22806, source:"https://www.openstreetmap.org/node/1674387388" },
  { name:"Cabana Brusturet", latitude:45.47154, longitude:25.22605, source:"https://www.openstreetmap.org/node/1674387575" },
];
const gallery = [
  { file:"magura-creasta.jpg", caption:"Măgura · gospodării și culmi în lumina serii", alt:"Case în fânețele din Măgura", credit:"Marek Ślusarczyk · CC BY 3.0", source:"https://commons.wikimedia.org/wiki/File:01_Magura,_Romania_-_Piatra_Craiului_mountains.jpg" },
  { file:"prapastii.webp", caption:"Prăpăstiile Zărneștilor · drumul prin cheile de calcar", alt:"Drum de pietriș între pereții de calcar", credit:"Xulescu g · CC BY-SA 4.0", source:"https://commons.wikimedia.org/wiki/File:Prapastiile_Zarnestilor_3.jpg" },
  { file:"/assets/adventure/velo/mtb.webp", caption:"Ciclism montan pe o potecă pietroasă", alt:"Ciclist între conifere", credit:"EST BIKE Adventure", source:"EST BIKE · imagine generată cu ImageGen", illustrative:true },
  { file:"ciocanu-galma.jpg", caption:"Ciocanu · vedere spre Gâlma Danciului", alt:"Case și fânețe la Ciocanu", credit:"Dpvue · CC BY-SA 4.0", source:"https://commons.wikimedia.org/wiki/File:G%C3%A2lma_Danciului,_Ciocanu,_D%C3%A2mbovicioara,_Arge%C8%99.jpg" },
  { file:"la-table-imprejurimi.jpg", caption:"La Table · peisaj din împrejurimi", alt:"Poieni și conifere în apropiere de La Table", credit:"Giuseppe Milo · CC BY 2.0", source:"https://commons.wikimedia.org/wiki/File:Piatra_Craiului,_Southern_Carpathians_-_Romania_-_Landscape_photography_(36815374365).jpg" },
];
const hero = { file:"hero.webp", alt:"Ciclist MTB pe o potecă de munte, cu o creastă calcaroasă în fundal", credit:"EST BIKE Adventure",
  source:"EST BIKE · copertă aprobată, generată cu ImageGen", illustrative:true };

async function importLocal() {
  const target = new URL(process.env.DATABASE_URL ?? "");
  if (process.env.ENVIRONMENT !== "development" || target.hostname !== "127.0.0.1" ||
    target.port !== "5432" || target.pathname !== "/km0_demo_local") throw new Error("Importul este limitat la baza locală km0_demo_local.");
  const apply = process.argv.includes("--apply");
  const db = await Database.create();
  try {
    return await db.transaction(async connection => {
      await connection.query(apply ? "SET TRANSACTION ISOLATION LEVEL SERIALIZABLE" : "SET TRANSACTION ISOLATION LEVEL SERIALIZABLE READ ONLY");
      const rows = async (query, params = []) => (await connection.query(query, params)).rows;
      const [actor] = await rows("SELECT a.id FROM staff_accounts a JOIN staff_account_roles r ON r.staff_id=a.id WHERE a.active AND r.role_code='admin' ORDER BY a.id LIMIT 1");
      const [current] = await rows("SELECT * FROM adventure_content WHERE slug=$1 AND kind='route' AND publication='published' AND editorial_concept AND NOT is_demo", [slug]);
      if (!actor || !current || (await rows("SELECT 1 FROM adventure_route_versions WHERE route_id=$1", [current.id])).length) throw new Error("Fișa locală nu corespunde stării editoriale aprobate.");
      if (current.details.points?.length !== landmarks.length) throw new Error("Lista reperelor a fost editată. Verifică manual potrivirea.");
      const points = current.details.points.map(point => {
        const landmark = landmarks.find(entry => entry.name === point.name);
        if (!landmark) throw new Error("Reper necunoscut.");
        const position = {latitude:landmark.latitude, longitude:landmark.longitude};
        if (point.position && !isDeepStrictEqual(point.position,position)) throw new Error("Coordonatele canonice au fost modificate.");
        return {...point,position};
      });
      const existingMedia = await rows("SELECT role,reference FROM adventure_media WHERE content_id=$1",[current.id]);
      const assets = [hero,...gallery].map((item,index) => ({...item, position:index, role:index===0 ? "hero" : "gallery",
        reference:item.file.startsWith("/") ? item.file : assetPrefix+item.file}));
      const missing = assets.filter(asset => !existingMedia.some(item => item.reference===asset.reference && item.role===asset.role));
      const changed = !isDeepStrictEqual(current.details.points,points);
      if (apply && changed) {
        const {subtitle,...details} = current.details;
        const repo = new AdventureContent({pool:connection,transaction:callback=>callback(connection)});
        const payload = contentInput.parse({kind:"route",slug,title:current.title,summary:current.summary,blocks:current.blocks,
          featured:current.featured,seoTitle:current.seo_title ?? undefined,seoDescription:current.seo_description ?? undefined,
          editorialConcept:true,expectedRevision:current.revision,subtitle,details:{...details,points},
          universes:(await rows("SELECT universe FROM adventure_universes WHERE content_id=$1",[current.id])).map(row=>row.universe),
          disciplines:await rows("SELECT universe,discipline FROM adventure_disciplines WHERE content_id=$1",[current.id]),
          links:await rows("SELECT target_id AS id, role FROM adventure_links WHERE source_id=$1",[current.id])});
        await repo.save(actor.id,payload,current.id);
        await repo.changePublication(actor.id,current.id,{expectedRevision:current.revision+1,publication:"published"});
      }
      if (apply && missing.length) {
        // The existing curated-media importer uses repository-relative assets served by WEB.
        await commercialWrite({transaction:callback=>callback(connection)},actor.id,"adventure.media.add",current.id,async client => {
          if (missing.some(asset=>asset.role==="hero")) {
            const prior = existingMedia.find(entry=>entry.role==="hero")?.reference;
            if (prior !== "/assets/adventure/velo/piatra-craiului.webp") throw new Error("Coperta canonică a fost editată.");
            await client.query("UPDATE adventure_media SET role='gallery',position=1000 WHERE content_id=$1 AND role='hero'",[current.id]);
          }
          for (const asset of missing) await client.query(
            `INSERT INTO adventure_media (id,content_id,role,reference,caption,alt,credit,provenance,rights,illustrative,position,created_by)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'cleared',$9,$10,$11)`,
            [randomUUID(),current.id,asset.role,asset.reference,asset.caption ?? null,asset.alt,asset.credit,asset.source,asset.illustrative ?? false,asset.position,actor.id]);
        });
      }
      return {slug, points:points.length, coordinateSources:landmarks.map(item=>item.source), changed, mediaToAdd:missing.length, applied:apply};
    });
  } finally { await db.onApplicationShutdown(); }
}
importLocal().then(report=>console.log(JSON.stringify(report))).catch(error=>{console.error(error.message);process.exitCode=1;});
