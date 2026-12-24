// Visitor log for the admin "Keywords & visitors" sheet. One small line per visit in
// DATA_DIR/visits/YYYY-MM.jsonl. IP addresses are used for the city lookup and never saved.
import {promises as fs} from 'fs';
import path from 'path';
import crypto from 'crypto';
import {DATA_DIR} from './store';

export type Visit={id:string;at:string;platform:string;kind:string;keyword:string;ref:string;page:string;city:string;region:string;country:string;device:string};
export type ResultKind='call'|'whatsapp'|'request'|'application'|'job-post';
type Line=({t:'v'}&Visit)|{t:'r';id:string;at:string;kind:ResultKind;ref?:string};
export type VisitRow=Visit&{results:{kind:ResultKind;ref?:string}[]};
export const RESULT_LABEL:Record<ResultKind,string>={call:'Tapped call',whatsapp:'Opened WhatsApp',request:'Sent staff request',application:'Applied for a job','job-post':'Posted a job'};

const DIR=path.join(/*turbopackIgnore: true*/ DATA_DIR,'visits');
const KEEP_MONTHS=13;
const fileOf=(iso:string)=>path.join(/*turbopackIgnore: true*/ DIR,iso.slice(0,7)+'.jsonl');
let ready:Promise<unknown>|null=null;
// Creates the folder and removes months older than KEEP_MONTHS (once per server start).
const prepare=()=>ready??=(async()=>{await fs.mkdir(DIR,{recursive:true});const d=new Date();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-KEEP_MONTHS);const oldest=d.toISOString().slice(0,7);for(const f of await fs.readdir(DIR))if(/^\d{4}-\d{2}\.jsonl$/.test(f)&&f.slice(0,7)<oldest)await fs.rm(path.join(/*turbopackIgnore: true*/ DIR,f),{force:true});})();
async function append(l:Line){await prepare();await fs.appendFile(fileOf(l.at),JSON.stringify(l)+'\n');}

export const VISIT_COOKIE='estaff_visit';
export const newVisitId=()=>crypto.randomBytes(8).toString('hex');
export async function addVisit(v:Visit){await append({t:'v',...v});}
export async function addResult(id:string,kind:ResultKind,ref?:string){if(/^[a-f0-9]{16}$/.test(id))await append({t:'r',id,at:new Date().toISOString(),kind,...(ref?{ref}:{})});}

// Called after a form is saved: links the request or application to the visit it came from.
export async function recordResult(req:Request,kind:ResultKind,ref?:string){
  try{const id=(req.headers.get('cookie')||'').match(new RegExp('(?:^|;\\s*)'+VISIT_COOKIE+'=([a-f0-9]{16})'))?.[1];if(id)await addResult(id,kind,ref);}catch(e){console.error('[visits]',e);}
}

export async function listVisits(days:number):Promise<VisitRow[]>{
  const from=new Date(Date.now()-days*86400000).toISOString();
  let files:string[]=[];try{files=(await fs.readdir(DIR)).filter(f=>/^\d{4}-\d{2}\.jsonl$/.test(f)&&f.slice(0,7)>=from.slice(0,7)).sort();}catch{return [];}
  const rows=new Map<string,VisitRow>();
  for(const f of files)for(const line of (await fs.readFile(path.join(/*turbopackIgnore: true*/ DIR,f),'utf8')).split('\n')){
    if(!line)continue;let l:Line;try{l=JSON.parse(line);}catch{continue;}
    if(l.t==='v'){if(l.at>=from){const {t:_,...v}=l;rows.set(l.id,{...v,results:[]});}}
    else{const v=rows.get(l.id);if(v&&!v.results.some(r=>r.kind===l.kind&&r.ref===l.ref))v.results.push({kind:l.kind,ref:l.ref});}
  }
  return [...rows.values()].sort((a,b)=>b.at.localeCompare(a.at));
}
