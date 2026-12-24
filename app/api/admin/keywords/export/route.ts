import {denyIfNotAdmin} from '../../../../../lib/admin-guard';
import {gscData,keywordRows,likelyKeywords,googleSpot,countryName} from '../../../../../lib/gsc';
import {listVisits,RESULT_LABEL} from '../../../../../lib/visits';

export const dynamic='force-dynamic';
// Search words come from strangers, so stop spreadsheets from running them as formulas.
const cell=(v:unknown)=>{let s=String(v??'');if(typeof v!=='number'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
// Downloads the visitor or keyword sheet for Excel / Google Sheets.
export async function GET(req:Request){
  const deny=await denyIfNotAdmin();if(deny)return deny;
  const q=new URL(req.url).searchParams;const days=[7,28,90].includes(Number(q.get('days')))?Number(q.get('days')):28;const g=await gscData();let rows:unknown[][];
  const kind=q.get('tab')==='rankings'?'keyword-rankings':'visitors';
  if(kind==='keyword-rankings')rows=[['Keyword','Ranking page','Google page','Number on page','Average position','Change','Clicks','Impressions','CTR %'],...keywordRows(g.rows,days,q.get('country')||'').map(r=>{const s=googleSpot(r.position);return [r.keyword,'https://estaff.pk'+r.page,s.page,s.number,r.position,r.change??'',r.clicks,r.impressions,Math.round(r.ctr*1000)/10];})];
  else{const find=likelyKeywords(g.rows);rows=[['Time (Pakistan)','Platform','Exact keyword','Likely keywords','Google position of top keyword','Landing page','City (approx.)','Country','Device','Result'],...(await listVisits(days)).map(v=>{const l=v.platform==='Google'?find(v.page,v.at,v.country):null;return [new Date(v.at).toLocaleString('sv-SE',{timeZone:'Asia/Karachi'}),v.platform,v.keyword,l?.items.map(i=>i.keyword).join(' | ')||'',l?.items[0]?.position??'','https://estaff.pk'+v.page,v.city,countryName(v.country),v.device,v.results.map(r=>RESULT_LABEL[r.kind]).join(', ')];})];}
  return new Response('\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n'),{headers:{'content-type':'text/csv; charset=utf-8','content-disposition':`attachment; filename="estaff-${kind}-${new Date().toISOString().slice(0,10)}.csv"`,'cache-control':'private, no-store'}});
}
