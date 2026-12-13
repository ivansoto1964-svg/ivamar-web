const fs = require('node:fs/promises');
const {openDatabase,initialize,one} = require('./db');
const seed = require('./affiliate-seed.json');

const tables = {
  accounts:'id email password_hash role created_at',
  merchants:'account_id slug name city region website description_es description_en status reviewed_at created_at',
  collections:'id title_es title_en description_es description_en image url provider affiliate active position clicks',
  products:'id collection_id title_es title_en description_es description_en image url provider affiliate active clicks',
  offers:'id merchant_id title_es title_en description_es description_en category kind discount url starts_at ends_at claim_limit status created_at',
  claims:'code offer_id visitor_hash claimed_at redeemed_at redeemed_by',
  site_links:'id url clicks'
};

async function snapshot(db) {
  return db.transaction(async tx=>{
    if (tx.engine==='postgres') await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    const result={version:1,tables:{}};
    for (const [table,columns] of Object.entries(tables)) {
      result.tables[table]=(await tx.query(`SELECT ${columns.split(' ').join(',')} FROM ${table}`)).rows;
    }
    return result;
  });
}

async function restore(db,bundle) {
  if (bundle?.version!==1 || !Object.keys(tables).every(table=>Array.isArray(bundle.tables?.[table]))) {
    throw new Error('This file is not a Savvo data export.');
  }
  await db.transaction(async tx=>{
    const names=[...Object.keys(tables),'sessions'].sort();
    if (tx.engine==='postgres') await tx.query(`LOCK TABLE ${names.join(',')} IN SHARE ROW EXCLUSIVE MODE`);
    for (const name of names.filter(name=>!['collections','site_links'].includes(name))) {
      if (await one(tx,`SELECT 1 FROM ${name} LIMIT 1`)) throw new Error('Import requires an unused target database.');
    }
    const initial=seed.filter(row=>row.id!=='storefront');
    const stored=(await tx.query('SELECT * FROM collections')).rows;
    const baseCollections=stored.length===initial.length && stored.every(row=>{
      const original=initial.find(item=>item.id===row.id);
      return original && Object.entries(original).every(([key,value])=>row[key]===value) &&
        row.position===seed.indexOf(original) && row.provider==='amazon' && row.affiliate && row.active && row.clicks===0;
    });
    const siteLinks=(await tx.query('SELECT * FROM site_links')).rows;
    if (!baseCollections || siteLinks.length!==1 || siteLinks[0].id!=='storefront' ||
        siteLinks[0].url!==seed.find(row=>row.id==='storefront').url || siteLinks[0].clicks!==0) {
      throw new Error('Import requires the original, unused seed catalog.');
    }
    await tx.query('DELETE FROM collections');
    await tx.query('DELETE FROM site_links');
    for (const [table,fields] of Object.entries(tables)) {
      const columns=fields.split(' ');
      for (const row of bundle.tables[table]) {
        if (!row || !columns.every(column=>Object.hasOwn(row,column))) throw new Error('Incomplete row in '+table);
        await tx.query(`INSERT INTO ${table}(${columns.join(',')}) VALUES(${columns.map((_,i)=>'$'+(i+1)).join(',')})`,
          columns.map(column=>row[column]));
      }
    }
  });
}

if (require.main===module) {
  const [mode,filename]=process.argv.slice(2);
  if (!['export','import'].includes(mode)||!filename) {
    console.error('Usage: node src/transfer.js <export|import> <file>');
    process.exitCode=1;
  } else {
    (async()=>{
      const db=await openDatabase({url:process.env.DATABASE_URL,directory:process.env.SAVVO_DB_DIR});
      try {
        await initialize(db);
        if (mode==='export') await fs.writeFile(filename,JSON.stringify(await snapshot(db)),{flag:'wx',mode:0o600});
        else await restore(db,JSON.parse(await fs.readFile(filename,'utf8')));
        console.log('Savvo '+mode+' complete.');
      } finally { await db.close(); }
    })().catch(error=>{console.error(error.message);process.exitCode=1;});
  }
}
module.exports = {snapshot,restore};
