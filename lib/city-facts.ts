// The facts people (and AI answers) look for first on a city page: what we provide, where,
// how staff work, checks, replacement, cost and the phone number. Shown at the top of every
// city, city-role and area page so each page answers the search on its own.
import {getSettings} from './settings';
import {company} from './company';
import {listOf,shortArea,type LiveFacts} from './national';


const POOL:Record<string,string>={'cooks-chefs':'cook',drivers:'driver','maids-housekeepers':'maid','nannies-babysitters':'nanny','care-attendants':'care-attendant','home-nurses':'home-nurse',gardeners:'gardener','watchmen-caretakers':'watchman','domestic-couples':'domestic-couple','personal-attendants':'personal-attendant'};
const LABEL:Record<string,string>={'cooks-chefs':'Cook','drivers':'Driver','maids-housekeepers':'Maid','nannies-babysitters':'Nanny','care-attendants':'Care attendant','home-nurses':'Home nurse',gardeners:'Gardener','watchmen-caretakers':'Watchman','domestic-couples':'Domestic couple','personal-attendants':'Personal attendant'};
export function contactLine(){const c=getSettings().contact;if(!c.phone)return 'Send a request on estaff.pk';return c.whatsapp===c.phone?`Call or WhatsApp ${c.phone}`:`Call ${c.phone}`;}
export const phoneNumbers=()=>{const c=getSettings().contact;return {phone:c.phone,whatsapp:c.whatsapp};};
// Monthly ranges the team has entered in Admin → Jobs. Until they are filled in, pages say "market competitive salary".
export function salaryRange(role:string){const r=getSettings().pool.salaries[POOL[role]];return r&&r[0]>0&&r[1]>=r[0]?`PKR ${r[0].toLocaleString('en')}–${r[1].toLocaleString('en')} a month`:'';}

// Current phone line and salary ranges, passed into the text builders in national.ts.
export const liveFacts=():LiveFacts=>({contact:contactLine(),pay:salaryRange});

export function cityFacts(city:string,areas:string[],role?:string):[string,string][]{
  const names=areas.map(a=>shortArea(a,city));
  const pay=role?salaryRange(role):Object.keys(POOL).map(r=>[LABEL[r],salaryRange(r)]).filter(([,v])=>v).map(([l,v])=>`${l}: ${v}`).join('; ');
  return [
    ...(role?[]:[['Staff available','Housemaids, cooks, drivers, nannies, elderly care attendants, home nurses, gardeners, watchmen and domestic couples'] as [string,string]]),
    [`Areas in ${city}`,listOf(names,8)+(areas.length>8?', and other localities':'. Other localities on request')],
    ['Working arrangement','Live-in (24 hours), full-time daily or part-time'],
    ['Checks','CNIC and previous employer references; police character certificate requested for home-based roles'],
    ['Replacement','Free replacement for 6 months if the person leaves or does not work out'],
    ['Salary',(pay||'Market competitive salary')+', based on duties, hours and experience. Confirmed in writing before the start'],
    ['Fees','Free to request. The agency fee is agreed in writing before the search starts; job seekers never pay'],
    ['Company',`${company.legalName}, SECP registration ${company.secpCuin}; registered office in Rawalpindi`],
  ];
}
