const {one} = require('./db');
const {id,slug,makeCode,digest,normalize,categories,regions} = require('./domain');

const actual = "o.status='published' AND m.status='approved' AND o.starts_at<=now() AND o.ends_at>now()";
const joined = 'FROM offers o JOIN merchants m ON m.account_id=o.merchant_id';
const identity = 'o.*,m.name,m.city,m.region,m.slug,m.status AS merchant_status';
const claimCount = '(SELECT count(*) FROM claims c WHERE c.offer_id=o.id)';

async function searchOffers(db,filters,limit=18) {
  const {q,region,category,page} = filters;
  const sql = `SELECT ${identity} ${joined} WHERE ${actual}
    AND ($1='' OR strpos(translate(lower(concat_ws(' ',o.title_es,o.title_en,o.description_es,o.description_en,m.name,m.city)),
      'áéíóúüñ','aeiouun'),$1)>0)
    AND ($2='' OR o.category=$2) AND ($3='' OR m.region=$3)
    ORDER BY o.created_at DESC,o.id LIMIT $4 OFFSET $5`;
  const rows = (await db.query(sql,[normalize(q),category,region,limit+1,(page-1)*limit])).rows;
  return {rows:rows.slice(0,limit),more:rows.length>limit};
}
function offerFilters(query) {
  const checked = (key,list)=>typeof query[key]==='string' && Object.hasOwn(list,query[key]) ? query[key] : '';
  const q = typeof query.q==='string'?query.q.trim().slice(0,80):'';
  const page = typeof query.page==='string' && /^\d{1,3}$/.test(query.page)?Math.max(1,Number(query.page)):1;
  return {q,region:checked('region',regions),category:checked('category',categories),page};
}
async function register(db,email,password,profile) {
  const accountId = id();
  await db.transaction(async tx=>{
    await tx.query("INSERT INTO accounts(id,email,password_hash,role) VALUES($1,$2,$3,'merchant')",[accountId,email,password]);
    await tx.query(`INSERT INTO merchants(account_id,slug,name,city,region,website,description_es,description_en)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[accountId,slug(profile[0])+'-'+accountId.slice(0,8),...profile]);
  });
  return accountId;
}
async function getOffer(db,offerId) {
  return one(db,`SELECT ${identity},${claimCount} AS claims ${joined} WHERE o.id=$1 AND ${actual}`,[offerId]);
}
async function getClaim(db,code) {
  return one(db,`SELECT c.*, ${identity}, (o.ends_at>now() AND o.status IN ('published','closed') AND m.status='approved') AS usable
    ${joined} JOIN claims c ON c.offer_id=o.id WHERE c.code=$1`,[code]);
}
async function claim(db,offerId,visitor) {
  return db.transaction(async tx=>{
    const offer = await one(tx,`SELECT o.* ${joined} WHERE o.id=$1 AND ${actual} AND o.kind='coupon'${tx.engine==='postgres'?' FOR UPDATE OF o':''}`,[offerId]);
    if (!offer) return null;
    const visitorHash = digest(visitor);
    const existing = await one(tx,'SELECT code FROM claims WHERE offer_id=$1 AND visitor_hash=$2',[offerId,visitorHash]);
    if (existing) return existing;
    const count = await one(tx,'SELECT count(*) AS total FROM claims WHERE offer_id=$1',[offerId]);
    if (Number(count.total)>=offer.claim_limit) return null;
    const code = makeCode();
    await tx.query('INSERT INTO claims(code,offer_id,visitor_hash) VALUES($1,$2,$3)',[code,offerId,visitorHash]);
    return {code};
  });
}
async function redeem(db,code,account) {
  const updated = await one(db,`UPDATE claims SET redeemed_at=now(),redeemed_by=$2
    WHERE code=$1 AND redeemed_at IS NULL AND EXISTS (
      SELECT 1 FROM offers o JOIN merchants m ON m.account_id=o.merchant_id
      WHERE claims.offer_id=o.id AND o.ends_at>now()
      AND o.status IN ('published','closed') AND m.status='approved' AND ($3 OR o.merchant_id=$2)
    ) RETURNING code`,[code,account.id,account.role==='admin']);
  return Boolean(updated);
}
async function merchantOffers(db,accountId=null) {
  return (await db.query(`SELECT ${identity},${claimCount} AS claimed,
    (SELECT count(*) FROM claims c WHERE c.offer_id=o.id AND c.redeemed_at IS NOT NULL) AS redeemed
    ${joined} WHERE o.merchant_id=COALESCE($1,o.merchant_id)
    ORDER BY o.created_at DESC LIMIT 300`,[accountId])).rows;
}
async function saveOffer(db,merchant,offerId,fields) {
  const [es,en,des,den,cat,kind,discount,url,start,end,limit] = fields;
  if (offerId) {
    return db.transaction(async tx=>{
      const current=await one(tx,`SELECT id FROM offers WHERE id=$1 AND merchant_id=$2${tx.engine==='postgres'?' FOR UPDATE':''}`,[offerId,merchant]);
      if (!current) return null;
      const result = await one(tx,`UPDATE offers SET title_es=$3,title_en=$4,description_es=$5,description_en=$6,category=$7,
        kind=$8,discount=$9,url=$10,starts_at=$11,ends_at=$12,claim_limit=$13,status='pending'
        WHERE id=$1 AND merchant_id=$2 AND NOT EXISTS(SELECT 1 FROM claims WHERE offer_id=$1) RETURNING id`,
      [offerId,merchant,es,en,des,den,cat,kind,discount,url,start,end,limit]);
      return result?.id || null;
    });
  }
  const key = id();
  await db.query(`INSERT INTO offers(id,merchant_id,title_es,title_en,description_es,description_en,category,kind,
    discount,url,starts_at,ends_at,claim_limit) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
  [key,merchant,es,en,des,den,cat,kind,discount,url,start,end,limit]);
  return key;
}

module.exports = {actual,joined,identity,searchOffers,offerFilters,register,getOffer,getClaim,claim,redeem,merchantOffers,saveOffer};
