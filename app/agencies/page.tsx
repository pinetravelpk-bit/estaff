import {permanentRedirect} from 'next/navigation';
import {CoreGuide} from '../../components/core-guide';
import {pageMetadata} from '../../lib/seo';
import {listAgencies} from '../../lib/users';
import {AgencyDirectory,agencyCityPath} from '../../components/agency-directory';

export const revalidate=600;
export async function generateMetadata(){
  const n=(await listAgencies('approved')).length;
  return pageMetadata('Recruitment & Overseas Employment Agencies in Pakistan',`Directory of ${n} recruitment, overseas employment and staffing agencies in Rawalpindi, Islamabad and Pakistan, with office addresses, phone numbers and services.`,'/agencies');
}

export default async function Agencies({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
  const q=await searchParams;
  // City searches have their own pages, so old ?city= links move there.
  if(q.city)permanentRedirect(agencyCityPath(q.city)+(q.service?'?service='+encodeURIComponent(q.service):''));
  return <AgencyDirectory service={q.service} extra={<CoreGuide path="/agencies" schema={false}/>}/>;
}
