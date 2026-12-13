const fs = require('node:fs/promises');
const path = require('node:path');
const seed = require('./affiliate-seed.json');

async function openSQLite(directory) {
  const {DatabaseSync} = require('node:sqlite');
  const memory = directory === ':memory:';
  if (!memory) await fs.mkdir(directory,{recursive:true,mode:0o700});
  const db = new DatabaseSync(memory ? ':memory:' : path.join(directory,'savvo.sqlite'));
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000');
  db.function('now',()=>new Date().toISOString());
  db.function('strpos',(value,search)=>String(value).indexOf(String(search))+1);
  db.function('translate',(value,from,to)=>[...String(value)].map(c=>{
    const index=from.indexOf(c);
    return index<0?c:to[index] || '';
  }).join(''));

  let tail = Promise.resolve();
  function queue(fn) {
    const result = tail.then(fn);
    tail = result.catch(()=>{});
    return result;
  }
  async function query(sql,params=[]) {
    const bindings=Object.fromEntries([...new Set(sql.match(/\$[0-9]+/g)||[])].map(key=>{
      const value=params[Number(key.slice(1))-1];
      return [key,value instanceof Date?value.toISOString():typeof value==='boolean'?Number(value):value];
    }));
    try {
      const statement=db.prepare(sql);
      const rows=(Object.keys(bindings).length?statement.all(bindings):statement.all()).map(row=>{
        const plain={...row};
        for (const key of ['affiliate','active','usable']) if (Object.hasOwn(plain,key)) plain[key]=Boolean(plain[key]);
        return plain;
      });
      return {rows};
    } catch (error) {
      if ([1555,2067].includes(error.errcode)) error.code='23505';
      throw error;
    }
  }
  return {
    engine:'sqlite',
    query:(...args)=>queue(()=>query(...args)),
    exec:sql=>queue(()=>db.exec(sql)),
    transaction:fn=>queue(async()=>{
      db.exec('BEGIN IMMEDIATE');
      try {
        const result=await fn({engine:'sqlite',query});
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }),
    close:()=>queue(()=>db.close())
  };
}

async function openDatabase({url,directory='.savvo-db'}={}) {
  if (!url) return openSQLite(directory);

  const {Pool} = require('pg');
  const db = new Pool({connectionString:url, max:6, connectionTimeoutMillis:5000, idleTimeoutMillis:10000});
  db.on('error', error => console.error('PostgreSQL idle client:',error.code || error.name));
  return {
    engine: 'postgres',
    query: (...args) => db.query(...args),
    exec: sql => db.query(sql),
    async transaction(fn) {
      const client = await db.connect();
      try {
        await client.query('BEGIN');
        const result = await fn({engine:'postgres',query:client.query.bind(client)});
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => db.end()
  };
}

async function initialize(db) {
  await db.exec(await fs.readFile(path.join(__dirname,'schema.sql'),'utf8'));
  for (const [position,row] of seed.entries()) {
    if (row.id === 'storefront') {
      await db.query('INSERT INTO site_links(id,url) VALUES ($1,$2) ON CONFLICT DO NOTHING',[row.id,row.url]);
      continue;
    }
    await db.query(`INSERT INTO collections(id,title_es,title_en,description_es,description_en,image,url,position)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING`,
    [row.id,row.title_es,row.title_en,row.description_es,row.description_en,row.image,row.url,position]);
  }
}

async function one(db, sql, params = []) {
  return (await db.query(sql,params)).rows[0] || null;
}

module.exports = {openDatabase,initialize,one};
