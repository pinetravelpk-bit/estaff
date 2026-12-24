// Approximate city for an IP address, looked up offline in DATA_DIR/geo (DB-IP City Lite, CC BY 4.0).
// Nothing is sent to another service. If the files are missing, the city is simply unknown.
import path from 'path';
import {open,type Reader} from 'maxmind';
import {DATA_DIR} from './store';

type Row={city?:string;country_code?:string;state1?:string};
const readers:Record<string,Promise<Reader<any>|null>>={};
const load=(v:'ipv4'|'ipv6')=>readers[v]??=open<any>(path.join(/*turbopackIgnore: true*/ DATA_DIR,'geo',`dbip-city-${v}.mmdb`)).catch(()=>{console.error('[geo] dbip-city-'+v+'.mmdb not available');return null;});

export async function lookupCity(ip:string):Promise<{city:string;region:string;country:string}>{
  const none={city:'',region:'',country:''};
  try{const r=await load(ip.includes(':')?'ipv6':'ipv4');const x=r?.get(ip) as Row|null|undefined;return x?{city:x.city||'',region:x.state1||'',country:x.country_code||''}:none;}catch{return none;}
}
