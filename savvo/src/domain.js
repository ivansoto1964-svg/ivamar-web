const {randomBytes, randomUUID, createHash, timingSafeEqual, scrypt} = require('node:crypto');
const {promisify} = require('node:util');
const derive = promisify(scrypt);

const categories = {
  food: ['Comida','Food'],
  home: ['Hogar','Home'],
  car: ['Auto','Auto'],
  tools: ['Herramientas','Tools'],
  style: ['Moda','Style'],
  services: ['Servicios','Services'],
  other: ['Otros','Other']
};
const regions = {
  PR: ['Puerto Rico','Puerto Rico'],
  FL: ['Florida','Florida'],
  US: ['Estados Unidos','United States'],
  OTHER: ['Otros lugares','Other locations']
};

class Invalid extends Error {
  constructor(field) { super(field); this.field = field; }
}
const id = () => randomUUID();
const token = () => randomBytes(32).toString('hex');
const digest = value => createHash('sha256').update(value).digest('hex');
const safeId = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(value);
const safeToken = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const normalize = value => String(value || '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const slug = value => normalize(value).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,56) || 'savvo';
const readableCode = code => code.toUpperCase().match(/.{1,4}/g).join('-');
const normalizeCode = value => typeof value === 'string' ? value.replace(/[\s-]/g,'').toLowerCase() : '';
const isCode = code => /^[a-f0-9]{24}$/.test(code);
const makeCode = () => randomBytes(12).toString('hex');

function field(input,key,max,{optional=false}={}) {
  const value = typeof input?.[key] === 'string' ? input[key].trim() : '';
  if ((!optional && !value) || value.length > max) throw new Invalid(key);
  return value;
}
function webUrl(input,key,{optional=false,local=false}={}) {
  const value = field(input,key,900,{optional});
  if (optional && !value) return '';
  if (local && /^\/images\/[a-z0-9-]+\.(?:webp|jpeg|jpg|png)$/i.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return value;
  } catch {}
  throw new Invalid(key);
}
function email(input) {
  const value = field(input,'email',200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new Invalid('email');
  return value;
}
function password(input) {
  const value = typeof input.password === 'string' ? input.password : '';
  if (value.length < 12 || value.length > 128) throw new Invalid('password');
  return value;
}
async function hashPassword(value,salt=randomBytes(16).toString('hex')) {
  return salt+':'+(await derive(value,salt,64)).toString('hex');
}
async function matchPassword(value,stored) {
  const [salt,hash] = stored.split(':');
  const candidate = (await hashPassword(value,salt)).split(':')[1];
  return timingSafeEqual(Buffer.from(candidate,'hex'),Buffer.from(hash,'hex'));
}
const dummyHash = '00000000000000000000000000000000:'+ '0'.repeat(128);
function textFields(body) {
  return ['title_es','title_en','description_es','description_en'].map((key,index)=>field(body,key,index<2?100:700));
}
function merchantFields(body) {
  const name = field(body,'name',100);
  const city = field(body,'city',80);
  const region = field(body,'region',10);
  if (!Object.hasOwn(regions,region)) throw new Invalid('region');
  return [name,city,region,webUrl(body,'website',{optional:true}),field(body,'description_es',500,{optional:true}),field(body,'description_en',500,{optional:true})];
}
function localDate(body,key) {
  const date = field(body,key,16);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(date)) throw new Invalid(key);
  const utc = new Date(date+':00Z');
  if (!Number.isFinite(utc.valueOf()) || utc.toISOString().slice(0,16) !== date) throw new Invalid(key);
  return new Date(utc.getTime()+4*3600000);
}
function offerFields(body) {
  const type = field(body,'kind',10);
  const category = field(body,'category',20);
  const start = localDate(body,'starts_at');
  const end = localDate(body,'ends_at');
  const limit = Number(field(body,'claim_limit',5,{optional:type==='deal'}) || 1);
  if (!Object.hasOwn(categories,category)) throw new Invalid('category');
  if (!['deal','coupon'].includes(type)) throw new Invalid('kind');
  if (end <= start || end <= new Date()) throw new Invalid('ends_at');
  if (!Number.isInteger(limit) || limit<1 || limit>10000) throw new Invalid('claim_limit');
  return [...textFields(body),category,type,field(body,'discount',30,{optional:true}),webUrl(body,'url',{optional:true}),start.toISOString(),end.toISOString(),limit];
}

module.exports = {categories,regions,Invalid,id,token,digest,safeId,safeToken,slug,normalize,readableCode,normalizeCode,isCode,makeCode,field,webUrl,email,password,hashPassword,matchPassword,dummyHash,textFields,merchantFields,offerFields};
