import {NextResponse} from 'next/server';
import {isAdmin,rateLimited,clientIp} from '../../../lib/auth';
import {lookupCity} from '../../../lib/geo';
import {trafficSource,deviceOf,isBot} from '../../../lib/traffic-source';
import {addVisit,recordResult,newVisitId,VISIT_COOKIE} from '../../../lib/visits';

export const dynamic='force-dynamic';
const str=(v:unknown,max:number)=>typeof v==='string'?v.replace(/[\u0000-\u001f]/g,' ').slice(0,max):'';

// Records where a visitor came from (once per arrival) and taps on call / WhatsApp links.
export async function POST(req:Request){
  const done=()=>new NextResponse(null,{status:204});
  const site=req.headers.get('sec-fetch-site');if(site&&site!=='same-origin')return done();
  const ua=req.headers.get('user-agent')||'';
  if(isBot(ua)||rateLimited('visit:'+clientIp(req),300,60*60*1000)||await isAdmin())return done();
  let b:Record<string,unknown>;try{const t=await req.text();if(t.length>6000)return done();b=JSON.parse(t);}catch{return done();}
  if(!b||typeof b!=='object')return done();
  if(b.event==='call'||b.event==='whatsapp'){await recordResult(req,b.event);return done();}
  const page=str(b.page,300);if(!page.startsWith('/')||page.startsWith('/admin'))return done();
  const ref=str(b.ref,1000);const s=trafficSource(ref,str(b.query,2000));let host='';try{host=new URL(ref).hostname;}catch{}
  const id=newVisitId();
  await addVisit({id,at:new Date().toISOString(),platform:s.platform,kind:s.kind,keyword:s.keyword,ref:host,page,...await lookupCity(clientIp(req)),device:deviceOf(ua)});
  const res=done();res.cookies.set(VISIT_COOKIE,id,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/api'});return res;
}
