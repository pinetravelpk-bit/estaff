import {notFound} from 'next/navigation';
import {pageMetadata} from '../../../../lib/seo';
import {anyCity} from '../../../../lib/pakistan';
import {AgencyDirectory,directoryCities,agencyCityPath} from '../../../../components/agency-directory';

// One directory page per city that has agencies, e.g. /agencies/in/rawalpindi.
export const revalidate=600;
export async function generateStaticParams(){return (await directoryCities()).map(c=>({city:c.slug}));}
export async function generateMetadata({params}:{params:Promise<{city:string}>}){
  const {city}=await params;const c=anyCity(city);const n=(await directoryCities()).find(x=>x.slug===city)?.count||0;
  if(!c||!n)return {title:'Not found',robots:{index:false,follow:false}};
  return pageMetadata(`Recruitment & Overseas Employment Agencies in ${c.name}`,`${n} recruitment, overseas employment and staffing ${n===1?'agency':'agencies'} in ${c.name}: office addresses, phone numbers, areas and services. Check OEP licences before paying any fee.`,agencyCityPath(city));
}
export default async function CityAgencies({params,searchParams}:{params:Promise<{city:string}>;searchParams:Promise<Record<string,string|undefined>>}){
  const {city}=await params;const q=await searchParams;
  if(!anyCity(city)||!(await directoryCities()).some(x=>x.slug===city))notFound();
  return <AgencyDirectory city={city} service={q.service}/>;
}
