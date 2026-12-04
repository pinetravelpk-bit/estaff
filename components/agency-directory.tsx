import {MapPin,BadgeCheck,ArrowRight,Building2} from 'lucide-react';
import {Header,Footer,PageHero} from './ui';
import {Breadcrumbs,StructuredData} from './seo';
import {listSchema,faqSchema,absolute} from '../lib/seo';
import {listAgencies,type Agency} from '../lib/users';
import {allCities,anyCity} from '../lib/pakistan';
import {AGENCY_SERVICES} from './account-agency';
import {listReviews,summary} from '../lib/reviews';
import {Stars} from './reviews';

// Agency directory: the main /agencies page and one page per city (/agencies/in/{city}).
export const svcName=(s:string)=>AGENCY_SERVICES.find(x=>x[0]===s)?.[1]||s;
export const agencyCityPath=(city:string)=>'/agencies/in/'+city;
const inCity=(a:Agency,city:string)=>a.city===city||a.cities.includes(city);
// A city gets its own page once at least this many agencies have an office there.
export const MIN_CITY_AGENCIES=2;

// Cities where enough approved agencies have an office, most agencies first.
export async function directoryCities(){
  const all=await listAgencies('approved');
  return allCities.map(c=>({slug:c.slug,name:c.name,count:all.filter(a=>a.city===c.slug).length})).filter(c=>c.count>=MIN_CITY_AGENCIES).sort((a,b)=>b.count-a.count);
}

function directoryFaqs(city:string,count:number,overseas:number):[string,string][]{
  const where=city||'Pakistan';
  return [
    [`How many recruitment agencies are listed in ${where}?`,`The estaff.pk directory lists ${count} staffing, recruitment and overseas employment ${count===1?'agency':'agencies'}${city?' with an office in '+city:''}, ${overseas} of them recruiting for jobs abroad. Each profile shows the office address, phone number and services.`],
    ...(city==='Rawalpindi'?[['Where are overseas employment agencies in Rawalpindi?','Most are on and around Murree Road: Satellite Town, Rehmanabad (Rawal Mall), Chandni Chowk, Shamsabad and the Satellite Shopping Centre on 6th Road, with others in Saddar and Chaklala.'] as [string,string]]:[]),
    ...(city==='Islamabad'?[['Where are recruitment agencies in Islamabad?','Many are in I-8 Markaz, G-11, G-7, G-9, Blue Area and F-sectors, with more in Ghauri Town and along the GT Road towards Rawat.'] as [string,string]]:[]),
    ['How do I check an overseas employment agency before paying?','In Pakistan, overseas recruitment needs an Overseas Employment Promoter (OEP) licence from the Bureau of Emigration & Overseas Employment. Ask for the licence number, check it with the Bureau, and get the job offer, salary and visa details in writing before paying any fee or handing over your passport.'],
    ['How do I choose a staffing or recruitment agency?','Check which roles and cities the agency covers, how it screens candidates (CNIC, references, police character certificate), what it charges employers, and whether replacement terms are written down. Never pay a fee just to apply.'],
    ['Are agencies in this directory checked?','Agencies that create their own account are reviewed by the estaff.pk team before they appear. Profiles marked “Listed by estaff.pk” were added from public business information and have not been checked. Always confirm fees, licences and terms in writing with the agency directly.'],
    ['How can my agency be listed?','Create a free agency account, complete your profile and wait for approval. If your agency already appears as “Listed by estaff.pk”, contact us to claim and update it.'],
  ];
}

export async function AgencyDirectory({city:citySlug,service,extra}:{city?:string;service?:string;extra?:React.ReactNode}){
  const all=await listAgencies('approved');const revs=await listReviews({status:'approved',target:'agency'});const rating=(id:string)=>summary(revs.filter(r=>r.agencyId===id));
  let rows=all;if(citySlug)rows=rows.filter(a=>inCity(a,citySlug));if(service)rows=rows.filter(a=>a.services.includes(service));
  // Reviewed agencies (own account) first, then listings; each group A to Z.
  rows=[...rows].sort((a,b)=>Number(!!a.listed)-Number(!!b.listed)||a.name.localeCompare(b.name));
  const city=citySlug?anyCity(citySlug)?.name||'':'';const cities=await directoryCities();
  const overseas=rows.filter(a=>a.services.includes('overseas-recruitment')).length;
  const offices=citySlug?rows.filter(a=>a.city===citySlug).length:rows.length;const serving=rows.length-offices;
  const faqs=directoryFaqs(city,rows.length,overseas);
  const path=citySlug?agencyCityPath(citySlug):'/agencies';
  const areas=[...new Set(rows.map(a=>a.area).filter(Boolean) as string[])].slice(0,12);
  return <><Header/><main>
    <PageHero eyebrow="Agency directory" title={city?`Recruitment & overseas employment agencies in ${city}`:'Recruitment & overseas employment agencies in Pakistan'} text={`Staffing agencies, recruitment firms, overseas employment promoters and domestic staff agencies${city?' in '+city:' in Rawalpindi, Islamabad and across Pakistan'}, with office addresses and phone numbers.`}/>
    <section className="container page-content">
      <Breadcrumbs items={[{name:'Home',path:'/'},{name:'Agency directory',path:'/agencies'},...(city?[{name:city,path}]:[])]}/>
      <p className="answer-box lead-answer">{city
        ?`estaff.pk lists ${offices} recruitment and staffing ${offices===1?'agency':'agencies'} with an office in ${city}${serving?`, plus ${serving} more that recruit there`:''}${overseas?`. ${overseas} of them are overseas employment agencies recruiting for jobs abroad`:''}. Compare services and areas, then contact the agency directly. Check any overseas agency’s OEP licence before paying a fee.`
        :`estaff.pk lists ${all.length} recruitment, overseas employment and domestic staffing agencies in Pakistan, most of them in ${cities.slice(0,2).map(c=>`${c.name} (${c.count})`).join(' and ')}. Filter by city or service, compare profiles and contact agencies directly by phone. Job seekers should never pay a fee just to apply.`}</p>
      {cities.length>0&&<div className="area-chips agency-city-links">{cities.map(c=><a key={c.slug} href={agencyCityPath(c.slug)} aria-current={c.slug===citySlug?'page':undefined}><MapPin size={13}/> Agencies in {c.name} ({c.count})</a>)}{citySlug&&<a href="/agencies">All of Pakistan</a>}</div>}
      <form className="job-filter" action={path}>
        {!citySlug&&<label>City<select name="city" defaultValue=""><option value="">All cities</option>{allCities.map(c=><option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>}
        <label>Service<select name="service" defaultValue={service||''}><option value="">All services</option>{AGENCY_SERVICES.map(([s,n])=><option key={s} value={s}>{n}</option>)}</select></label>
        <button className="btn">Search</button>{service&&<a className="qa-link" href={path}>Clear</a>}
      </form>
      <h2>{rows.length} {rows.length===1?'agency':'agencies'}{city?` in ${city}`:''}{service?` · ${svcName(service)}`:''}</h2>
      {areas.length>0&&<p className="agency-areas">Office areas: {areas.join(' · ')}</p>}
      {rows.length===0?<div className="empty-jobs"><h3>{all.length?'No agencies match this search yet.':'The directory is opening.'}</h3><p>Are you a staffing or recruitment agency? List your agency for free and receive enquiries and job applications.</p><a className="btn glow" href="/account/register?type=agency">List your agency</a></div>:
      <div className="agency-grid">{rows.map(a=><a key={a.userId} className="agency-card" href={'/agencies/'+a.slug}>
        <div className="agency-card-top">{a.logo?<img src={a.logo} alt={a.name+' logo'} loading="lazy"/>:<span className="agency-ph"><Building2 size={22}/></span>}<div><h3>{a.name} {!a.listed&&<BadgeCheck size={17} className="agency-check" aria-label="Reviewed by estaff.pk"/>}</h3>{(a.area||a.city)&&<small><MapPin size={13}/> {[a.area,anyCity(a.city)?.name].filter(Boolean).join(', ')}</small>}{(()=>{const s=rating(a.userId);return s.count?<small className="agency-rating"><Stars value={s.average} size={13}/> {s.average.toFixed(1)} ({s.count})</small>:null;})()}</div></div>
        <p>{a.about.split('\n')[0].slice(0,160)}{a.about.split('\n')[0].length>160?'…':''}</p>
        <div className="agency-tags">{a.services.slice(0,4).map(s=><span key={s}>{svcName(s)}</span>)}</div>
        <span className="qa-link">View agency <ArrowRight size={15}/></span>
      </a>)}</div>}
      <section className="agency-cta"><div><h2>Run a staffing or recruitment agency?</h2><p>Create a free profile, appear in this directory and post your jobs to job seekers across Pakistan.</p></div><a className="btn glow" href="/account/register?type=agency">List your agency</a></section>
      <h2 style={{marginTop:48}}>Questions about recruitment agencies{city?' in '+city:''}</h2>
      <div className="faqs">{faqs.map(([qq,a],i)=><details key={qq} open={i===0}><summary>{qq}<span>+</span></summary><p>{a}</p></details>)}</div>
    </section>
    {extra}
    <StructuredData data={[faqSchema(faqs),...(rows.length?[{...listSchema(city?`Recruitment agencies in ${city}`:'Recruitment and staffing agencies in Pakistan',rows.map(a=>({name:a.name,path:'/agencies/'+a.slug}))),url:absolute(path),numberOfItems:rows.length}]:[])]}/>
  </main><Footer/></>;
}
