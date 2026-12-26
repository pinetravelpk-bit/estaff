import {Phone,MessageCircle,ArrowRight} from 'lucide-react';
import {cityFacts,phoneNumbers} from '../lib/city-facts';
import {waHref} from '../lib/wa';

export function CityFacts({title,city,areas,role}:{title:string;city:string;areas:string[];role?:string}){
  const {phone,whatsapp}=phoneNumbers();
  return <section className="city-facts-box" aria-label={title}>
    <h2>{title}</h2>
    <table><tbody>{cityFacts(city,areas,role).map(([k,v])=><tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}
      {phone&&<tr><th scope="row">Phone{whatsapp===phone?' / WhatsApp':''}</th><td><a href={'tel:'+phone.replace(/[^0-9+]/g,'')}><strong>{phone}</strong></a></td></tr>}</tbody></table>
    <div className="city-facts-cta">{phone&&<a className="btn" href={'tel:'+phone.replace(/[^0-9+]/g,'')}><Phone size={16}/> Call {phone}</a>}{whatsapp&&<a className="btn outline" href={waHref(whatsapp)} target="_blank" rel="noopener"><MessageCircle size={16}/> WhatsApp</a>}<a className="btn outline" href="/hire">Request staff <ArrowRight size={16}/></a></div>
  </section>;
}
