import Link from 'next/link';
import {after} from 'next/server';
import {Users,Search,Trophy,PhoneCall} from 'lucide-react';
import {requireAdmin} from '../../../lib/admin-guard';
import {listVisits,RESULT_LABEL,type VisitRow} from '../../../lib/visits';
import {gscAccount,gscData,refreshGsc,keywordRows,likelyKeywords,googleSpot,countryName} from '../../../lib/gsc';
import {PageHead,Flash,Empty,fmtDate} from '../../../components/admin-ui';

export const metadata={title:'Keywords & visitors'};
const MSG={'invalid-key':'That file is not a Google service-account key. Upload the .json file you downloaded in step 3.',connected:'Key saved. See the connection status below.',refreshed:'Refreshed. See the connection status below.',disconnected:'Search Console disconnected and its key deleted.'};
const RANGES=[7,28,90];const PER_PAGE=100;
const RESULT_HREF:Record<string,string>={request:'/admin/enquiries',application:'/admin/applications','job-post':'/admin/jobs'};

function Spot({position}:{position:number}){const s=googleSpot(position);return <span className={'kw-spot '+(position<=3.4?'top':s.page===1?'good':s.page===2?'mid':'low')} title={'Average position '+position}>Page {s.page} · #{s.number}</span>;}
function Results({v}:{v:VisitRow}){return v.results.length?<div className="kw-results">{v.results.map((r,i)=>RESULT_HREF[r.kind]?<Link key={i} href={RESULT_HREF[r.kind]}>{RESULT_LABEL[r.kind]}</Link>:<span key={i}>{RESULT_LABEL[r.kind]}</span>)}</div>:<span className="adm-muted">Browsed only</span>;}

export default async function Keywords({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
  await requireAdmin();const q=await searchParams;
  const tab=q.tab==='rankings'||q.tab==='connect'?q.tab:'visitors';const days=RANGES.includes(Number(q.days))?Number(q.days):28;const page=Math.max(1,Number(q.p)||1);
  const [visits,g,account]=await Promise.all([listVisits(days),gscData(),gscAccount()]);after(()=>refreshGsc());
  const url=(o:Record<string,string|number|undefined>)=>'/admin/keywords?'+new URLSearchParams(Object.entries({tab,days,q:q.q,platform:q.platform,country:q.country,result:q.result,...o}).filter(([,v])=>v!==undefined&&v!=='').map(([k,v])=>[k,String(v)]));
  const platforms=[...visits.reduce((m,v)=>m.set(v.platform,(m.get(v.platform)||0)+1),new Map<string,number>())].sort((a,b)=>b[1]-a[1]);
  const term=(q.q||'').toLowerCase().trim();const find=likelyKeywords(g.rows);
  const pager=(total:number)=>total>PER_PAGE&&<div className="kw-pager">{page>1&&<Link className="adm-btn small" href={url({p:page-1})}>← Newer</Link>}<span>{(page-1)*PER_PAGE+1}–{Math.min(total,page*PER_PAGE)} of {total}</span>{page*PER_PAGE<total&&<Link className="adm-btn small" href={url({p:page+1})}>Next →</Link>}</div>;
  const slice=<T,>(r:T[])=>r.slice((page-1)*PER_PAGE,page*PER_PAGE);
  const filters=(extra:React.ReactNode,ph:string)=><form className="adm-filters" action="/admin/keywords"><input type="hidden" name="tab" value={tab}/><input name="q" defaultValue={q.q} placeholder={ph}/>{extra}<select name="days" defaultValue={days} aria-label="Period">{RANGES.map(d=><option key={d} value={d}>Last {d} days</option>)}</select><button className="adm-btn">Filter</button>{(q.q||q.platform||q.country||q.result)&&<Link href={`/admin/keywords?tab=${tab}&days=${days}`}>Clear</Link>}<a className="adm-btn" href={`/api/admin/keywords/export?tab=${tab}&days=${days}${q.country?'&country='+encodeURIComponent(q.country):''}`}>Download sheet (CSV)</a></form>;

  let body:React.ReactNode;
  if(tab==='visitors'){
    const rows=visits.map(v=>({v,likely:v.platform==='Google'?find(v.page,v.at,v.country):null})).filter(({v,likely})=>(!q.platform||v.platform===q.platform)&&(q.result!=='yes'||v.results.length>0)&&(!term||[v.platform,v.page,v.city,v.region,v.keyword,...(likely?.items.map(i=>i.keyword)||[])].join(' ').toLowerCase().includes(term)));
    const google=visits.filter(v=>v.kind==='search').length,acted=visits.filter(v=>v.results.length).length;
    body=<>
      <section className="adm-kpis kw-kpis">
        {([[Users,'Visits',visits.length,`last ${days} days`,'green'],[Search,'From search engines',google,'Google, Bing and others','blue'],[PhoneCall,'Took action',acted,'called, requested or applied','violet'],[Trophy,'Top platform',platforms[0]?.[0]||'—',platforms[0]?platforms[0][1]+' visits':'no visits yet','sun']] as const).map(([I,label,value,sub,tone])=><div key={label} className={'adm-kpi t-'+tone}><span className="adm-kpi-icon"><I size={20}/></span><strong className={typeof value==='string'?'kw-word':''}>{value}</strong><span>{label}</span><small>{sub}</small></div>)}
      </section>
      {platforms.length>0&&<div className="adm-tabs kw-platforms"><Link className={!q.platform?'on':''} href={url({platform:'',p:''})}>All <b>{visits.length}</b></Link>{platforms.slice(0,12).map(([p,n])=><Link key={p} className={q.platform===p?'on':''} href={url({platform:p,p:''})}>{p} <b>{n}</b></Link>)}</div>}
      {filters(<><input type="hidden" name="platform" value={q.platform||''}/><select name="result" defaultValue={q.result||''} aria-label="Result"><option value="">All visitors</option><option value="yes">Took action only</option></select></>,'Search keyword, page, city or platform…')}
      <p className="adm-note"><strong>Likely keyword:</strong> Google does not tell any website the exact words one visitor typed. For Google visitors we show the keywords that brought clicks to the same page, from Search Console: “that day” is a closer match than “last 28 days”. Google’s data arrives 2–3 days late. The city is approximate, especially on mobile internet.</p>
      <section className="adm-card">{rows.length===0?<Empty title={visits.length?'No visitors match this filter':'No visits recorded yet'} text={visits.length?undefined:'New visitors appear here as soon as they arrive. Your own visits are not counted while you are signed in.'}/>:<><div className="adm-table-wrap"><table className="adm-table kw-table"><thead><tr><th>Time</th><th>Came from</th><th>Keyword</th><th>Google position</th><th>Landing page</th><th>Location</th><th>Device</th><th>Result</th></tr></thead><tbody>
        {slice(rows).map(({v,likely})=><tr key={v.id}><td className="kw-time">{fmtDate(v.at)}</td><td><strong>{v.platform}</strong></td>
          <td>{v.keyword?<><strong>{v.keyword}</strong><small className="kw-exact">Exact</small></>:likely?<>{likely.items.map((i,n)=><div key={i.keyword} className={n?'kw-more':''}>{i.keyword}</div>)}<small>{likely.sure==='day'?'Likely · clicks that day':'Possible · last 28 days'}</small></>:<span className="adm-muted">{v.platform==='Google'?(account?'Hidden by Google or not in yet':'Connect Search Console'):'Not shared'}</span>}</td>
          <td>{likely?<Spot position={likely.items[0].position}/>:'—'}</td>
          <td className="kw-page"><a href={v.page} target="_blank">{v.page}</a></td><td>{v.city||'Unknown'}<small>{[v.region!==v.city&&v.region,countryName(v.country)].filter(Boolean).join(', ')}</small></td><td>{v.device}</td><td><Results v={v}/></td></tr>)}
      </tbody></table></div>{pager(rows.length)}</>}</section>
    </>;
  }else if(tab==='rankings'){
    const all=keywordRows(g.rows,days,q.country);const rows=all.filter(r=>!term||(r.keyword+' '+r.page).toLowerCase().includes(term));
    const countries=[...g.rows.reduce((m,r)=>m.set(r[3],(m.get(r[3])||0)+r[6]),new Map<string,number>())].sort((a,b)=>b[1]-a[1]).slice(0,30);
    const clicks=all.reduce((n,r)=>n+r.clicks,0);
    body=!account&&!g.rows.length?<section className="adm-card"><Empty title="Connect Google Search Console" text="Keyword rankings, positions and clicks come from your free Search Console account."><Link className="adm-btn primary" href="/admin/keywords?tab=connect">Connect now</Link></Empty></section>:<>
      <section className="adm-kpis kw-kpis">
        {([[Search,'Keywords',new Set(all.map(r=>r.keyword)).size,'found on Google','blue'],[Trophy,'On Google page 1',new Set(all.filter(r=>googleSpot(r.position).page===1).map(r=>r.keyword)).size,'positions 1–10','green'],[Users,'Clicks',clicks,`last ${days} days`,'violet']] as const).map(([I,label,value,sub,tone])=><div key={label} className={'adm-kpi t-'+tone}><span className="adm-kpi-icon"><I size={20}/></span><strong>{value}</strong><span>{label}</span><small>{sub}</small></div>)}
      </section>
      {filters(<select name="country" defaultValue={q.country||''} aria-label="Searcher location"><option value="">All countries</option>{countries.map(([c])=><option key={c} value={c}>{countryName(c)}</option>)}</select>,'Search keyword or page…')}
      <p className="adm-note">Positions are Google’s averages for this period, so the place one person sees can differ. Google leaves out rare keywords to protect privacy. {g.at&&'Updated '+fmtDate(g.at)+'.'}</p>
      <section className="adm-card">{rows.length===0?<Empty title={g.rows.length?'No keywords match this filter':'No keyword data yet'} text={g.error||(g.rows.length?undefined:'Google has not reported any searches for this site yet.')}/>:<><div className="adm-table-wrap"><table className="adm-table kw-table"><thead><tr><th>Keyword</th><th>Google position</th><th>Change</th><th>Ranking page</th><th>Clicks</th><th>Times seen</th><th>Click rate</th></tr></thead><tbody>
        {slice(rows).map(r=><tr key={r.keyword+r.page}><td><strong>{r.keyword}</strong></td><td><Spot position={r.position}/><small>average {r.position}</small></td><td>{r.change===null?'—':r.change>0?<span className="kw-up">▲ {r.change}</span>:r.change<0?<span className="kw-down">▼ {-r.change}</span>:'='}</td><td className="kw-page"><a href={r.page} target="_blank">{r.page}</a></td><td>{r.clicks}</td><td>{r.impressions}</td><td>{(r.ctr*100).toFixed(1)}%</td></tr>)}
      </tbody></table></div>{pager(rows.length)}</>}</section>
    </>;
  }else body=<section className="adm-card kw-connect">
    <header><h2>Google Search Console</h2></header>
    {account?<>
      <p><strong>Key saved for:</strong> <code>{account}</code></p>
      <p>{g.error?<span className="kw-down">Problem: {g.error}</span>:g.at?<span className="kw-up">Connected to {g.site}. {g.rows.length.toLocaleString('en')} rows, updated {fmtDate(g.at)}.</span>:'Not checked yet.'}</p>
      <form method="post" action="/api/admin/keywords" className="adm-row"><button className="adm-btn primary" name="_action" value="refresh">Refresh now</button><button className="adm-btn danger" name="_action" value="disconnect" data-confirm="Disconnect Search Console and delete the key?">Disconnect</button></form>
      <p className="adm-muted">The site refreshes this by itself twice a day.</p>
    </>:<p>Not connected. Follow these steps once; it is free.</p>}
    <ol className="kw-steps">
      <li>Open <a href="https://console.cloud.google.com/apis/library/searchconsole.googleapis.com" target="_blank" rel="noopener">Google Search Console API</a>, create a project if asked, and press <strong>Enable</strong>.</li>
      <li>Open <a href="https://console.cloud.google.com/iam-admin/serviceaccounts" target="_blank" rel="noopener">Service accounts</a>, press <strong>Create service account</strong>, name it <em>estaff-keywords</em> and press Done. It needs no roles.</li>
      <li>Click the new account, open <strong>Keys → Add key → Create new key → JSON</strong>. A file downloads. Keep it private and do not send it to anyone.</li>
      <li>In <a href="https://search.google.com/search-console/users" target="_blank" rel="noopener">Search Console → Settings → Users and permissions</a>, press <strong>Add user</strong>, paste the account’s email (it ends in <em>gserviceaccount.com</em>) and choose <strong>Restricted</strong>.</li>
      <li>Upload the file here:
        <form method="post" action="/api/admin/keywords" encType="multipart/form-data" className="adm-row"><input type="file" name="key" accept=".json,application/json" required/><button className="adm-btn primary" name="_action" value="connect">{account?'Replace key':'Connect'}</button></form></li>
    </ol>
  </section>;

  return <>
    <PageHead title="Keywords & visitors" sub="Where each visitor came from, the page they landed on, and how that page ranks on Google."/>
    <Flash msg={q.msg} map={MSG}/>
    <div className="adm-tabs">{([['visitors','Visitors'],['rankings','Keyword rankings'],['connect','Google connection']] as const).map(([t,l])=><Link key={t} className={tab===t?'on':''} href={`/admin/keywords?tab=${t}&days=${days}`}>{l}</Link>)}</div>
    {body}
    {tab==='visitors'&&<p className="adm-muted kw-credit"><a href="https://db-ip.com" target="_blank" rel="noopener">IP Geolocation by DB-IP</a>. IP addresses are not saved.</p>}
  </>;
}
