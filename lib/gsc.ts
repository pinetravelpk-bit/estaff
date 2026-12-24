// Google Search Console: keywords, positions, clicks and impressions for our pages.
// Uses a read-only service-account key uploaded in Admin → Keywords & visitors.
// Google shares totals per keyword and page (2–3 days late), never the keyword of one visitor.
import {promises as fs} from 'fs';
import path from 'path';
import crypto from 'crypto';
import {DATA_DIR} from './store';

const DIR=path.join(/*turbopackIgnore: true*/ DATA_DIR,'gsc');
const KEY=path.join(/*turbopackIgnore: true*/ DIR,'key.json'),DATA=path.join(/*turbopackIgnore: true*/ DIR,'data.json');
const SCOPE='https://www.googleapis.com/auth/webmasters.readonly',TOKEN_URL='https://oauth2.googleapis.com/token',API='https://www.googleapis.com/webmasters/v3';
export const GSC_DAYS=90;const STALE_MS=12*3600_000,RETRY_MS=3600_000,PAGE_ROWS=25000,MAX_ROWS=150000;

type Key={client_email:string;private_key:string};
// [date, keyword, page path, country (3 letters), device, clicks, impressions, position]
export type GscRow=[string,string,string,string,string,number,number,number];
export type GscData={site:string;at:string;triedAt:string;error:string;rows:GscRow[]};
const empty:GscData={site:'',at:'',triedAt:'',error:'',rows:[]};

async function put(file:string,text:string){await fs.mkdir(DIR,{recursive:true,mode:0o700});const tmp=file+'.'+process.pid+'.tmp';await fs.writeFile(tmp,text,{mode:0o600});await fs.rename(tmp,file);}
async function readKey():Promise<Key|null>{try{return JSON.parse(await fs.readFile(KEY,'utf8'));}catch{return null;}}
export async function gscAccount(){return (await readKey())?.client_email||'';}
export async function gscData():Promise<GscData>{try{return {...empty,...JSON.parse(await fs.readFile(DATA,'utf8'))};}catch{return empty;}}

export async function saveGscKey(text:string):Promise<boolean>{
  try{
    const k=JSON.parse(text);
    if(k.type!=='service_account'||!/^[^\s@]+@[^\s@]+\.gserviceaccount\.com$/.test(k.client_email||''))return false;
    crypto.createPrivateKey(k.private_key);
    await put(KEY,JSON.stringify({client_email:k.client_email,private_key:k.private_key}));return true;
  }catch{return false;}
}
export async function removeGscKey(){await fs.rm(KEY,{force:true});await fs.rm(DATA,{force:true});}

async function token(k:Key){
  const b=(o:object)=>Buffer.from(JSON.stringify(o)).toString('base64url');const t=Math.floor(Date.now()/1000);
  const body=b({alg:'RS256',typ:'JWT'})+'.'+b({iss:k.client_email,scope:SCOPE,aud:TOKEN_URL,iat:t-30,exp:t+3000});
  const jwt=body+'.'+crypto.sign('RSA-SHA256',Buffer.from(body),k.private_key).toString('base64url');
  const r=await fetch(TOKEN_URL,{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt}),signal:AbortSignal.timeout(20000),cache:'no-store'});
  if(!r.ok)throw new Error('Google did not accept the key file. Create a new key and upload it again.');
  return (await r.json()).access_token as string;
}
async function call(tok:string,url:string,body?:object){
  const r=await fetch(url,{method:body?'POST':'GET',headers:{authorization:'Bearer '+tok,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(60000),cache:'no-store'});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){const m=String(j?.error?.message||'');throw new Error(/has not been used|disabled/i.test(m)?'Turn on the “Google Search Console API” in Google Cloud (step 1), wait a few minutes and refresh.':`Google Search Console error ${r.status}: ${m.slice(0,200)}`);}
  return j;
}
const pathOf=(u:string)=>{try{const p=decodeURIComponent(new URL(u).pathname);return p.length>1?p.replace(/\/$/,''):p;}catch{return u;}};
const day=(ago:number)=>new Date(Date.now()-ago*86400000).toISOString().slice(0,10);

async function fetchAll(k:Key):Promise<{site:string;rows:GscRow[]}>{
  const tok=await token(k);
  const sites=((await call(tok,API+'/sites')).siteEntry||[]) as {siteUrl:string;permissionLevel:string}[];
  const ours=sites.filter(s=>/(^sc-domain:|\/\/(www\.)?)estaff\.pk\/?$/.test(s.siteUrl)&&s.permissionLevel!=='siteUnverifiedUser');
  // The domain property covers every version of the site, so prefer it.
  const site=(ours.find(s=>s.siteUrl.startsWith('sc-domain:'))||ours.find(s=>s.siteUrl==='https://estaff.pk/')||ours[0])?.siteUrl;
  if(!site)throw new Error('This account cannot see estaff.pk yet. Add its email as a user in Search Console (step 4), then refresh.');
  const rows:GscRow[]=[];
  for(let start=0;start<MAX_ROWS;start+=PAGE_ROWS){
    const j=await call(tok,`${API}/sites/${encodeURIComponent(site)}/searchAnalytics/query`,{startDate:day(GSC_DAYS),endDate:day(0),dimensions:['date','query','page','country','device'],rowLimit:PAGE_ROWS,startRow:start,dataState:'all'});
    const part=(j.rows||[]) as {keys:string[];clicks:number;impressions:number;position:number}[];
    for(const r of part)rows.push([r.keys[0],r.keys[1],pathOf(r.keys[2]),r.keys[3],r.keys[4],r.clicks,r.impressions,Math.round(r.position*10)/10]);
    if(part.length<PAGE_ROWS)break;
  }
  return {site,rows};
}
let running:Promise<void>|null=null;
// Refreshes at most twice a day unless forced. A failed refresh keeps the last good data.
export async function refreshGsc(force=false){
  const k=await readKey();if(!k)return;const old=await gscData();
  if(!force&&((old.at&&Date.now()-Date.parse(old.at)<STALE_MS)||(old.triedAt&&Date.now()-Date.parse(old.triedAt)<RETRY_MS)))return;
  return running??=(async()=>{
    const t=new Date().toISOString();
    try{const {site,rows}=await fetchAll(k);await put(DATA,JSON.stringify({site,rows,at:t,triedAt:t,error:''}));}
    catch(e){const m=(e as Error).name==='TimeoutError'?'Google took too long to answer. Try again later.':(e as Error).message;console.error('[gsc]',m);await put(DATA,JSON.stringify({...old,triedAt:t,error:m}));}
  })().finally(()=>{running=null;});
}

// ---------- calculations ----------
const A3:Record<string,string>={PK:'pak',IN:'ind',AE:'are',SA:'sau',QA:'qat',KW:'kwt',OM:'omn',BH:'bhr',US:'usa',GB:'gbr',CA:'can',AU:'aus',DE:'deu',FR:'fra',IT:'ita',ES:'esp',NL:'nld',NO:'nor',SE:'swe',TR:'tur',MY:'mys',SG:'sgp',PH:'phl',BD:'bgd',AF:'afg',IE:'irl',CN:'chn'};
const NAME=(a2:string)=>{try{return new Intl.DisplayNames(['en'],{type:'region'}).of(a2)||a2;}catch{return a2;}};
export const countryName=(c:string)=>{if(!c)return '';if(c.length===2)return NAME(c);const a2=Object.entries(A3).find(([,v])=>v===c)?.[0];return a2?NAME(a2):c.toUpperCase();};
// Google shows 10 results per page, so position 14 is page 2, number 4.
export function googleSpot(position:number){const p=Math.max(1,Math.round(position));return {page:Math.ceil(p/10),number:(p-1)%10+1};}

type Sum={clicks:number;impressions:number;w:number};
const add=(m:Map<string,Sum>,k:string,r:GscRow)=>{const s=m.get(k)||{clicks:0,impressions:0,w:0};s.clicks+=r[5];s.impressions+=r[6];s.w+=r[7]*r[6];m.set(k,s);};
const pos=(s:Sum)=>s.impressions?Math.round(s.w/s.impressions*10)/10:0;

export type KeywordRow={keyword:string;page:string;position:number;change:number|null;clicks:number;impressions:number;ctr:number};
export function keywordRows(rows:GscRow[],days:number,country=''):KeywordRow[]{
  const last=rows.reduce((m,r)=>r[0]>m?r[0]:m,'');if(!last)return [];
  const back=(n:number)=>new Date(Date.parse(last)-n*86400000).toISOString().slice(0,10);
  const from=back(days-1),prevFrom=back(days*2-1);const cur=new Map<string,Sum>(),prev=new Map<string,Sum>();
  for(const r of rows){if(country&&r[3]!==country)continue;const k=r[1]+'\t'+r[2];if(r[0]>=from)add(cur,k,r);else if(r[0]>=prevFrom)add(prev,k,r);}
  const compare=days*2<=GSC_DAYS;
  return [...cur].map(([k,s])=>{const [keyword,page]=k.split('\t');const p=prev.get(k);const position=pos(s);return {keyword,page,position,change:compare&&p?Math.round((pos(p)-position)*10)/10:null,clicks:s.clicks,impressions:s.impressions,ctr:s.impressions?s.clicks/s.impressions:0};}).sort((a,b)=>b.clicks-a.clicks||b.impressions-a.impressions);
}

export type Likely={sure:'day'|'month';items:{keyword:string;position:number;clicks:number}[]};
// The keywords that brought clicks to the page a Google visitor landed on: first around the day of
// the visit, otherwise over the 28 days before it. This is a likely match, not a certain one.
export function likelyKeywords(rows:GscRow[]){
  const byPage=new Map<string,GscRow[]>();for(const r of rows)if(r[5]>0){const l=byPage.get(r[2]);if(l)l.push(r);else byPage.set(r[2],[r]);}
  return (page:string,at:string,country:string):Likely|null=>{
    const list=byPage.get(page.length>1?page.replace(/\/$/,''):page);if(!list)return null;
    const c=A3[country];const d=(n:number)=>new Date(Date.parse(at)+n*86400000).toISOString().slice(0,10);
    const top=(f:(r:GscRow)=>boolean)=>{const m=new Map<string,Sum>();for(const r of list)if(f(r)&&(!c||r[3]===c))add(m,r[1],r);return [...m].map(([keyword,s])=>({keyword,position:pos(s),clicks:s.clicks})).sort((a,b)=>b.clicks-a.clicks).slice(0,3);};
    // Google counts days in Pacific time, so a visit can fall on the day before.
    const near=top(r=>r[0]===d(0)||r[0]===d(-1));if(near.length)return {sure:'day',items:near};
    const month=top(r=>r[0]>=d(-28)&&r[0]<=d(0));return month.length?{sure:'month',items:month}:null;
  };
}
