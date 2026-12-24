'use client';
import {useEffect} from 'react';

const KEY='estaff-visit';
const host=(h:string)=>h.replace(/^www\./,'');
const send=(data:object)=>{try{void fetch('/api/visit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data),keepalive:true}).catch(()=>{});}catch{}};

// Tells the server once per arrival which site the visitor came from and where they landed.
// Moving between our own pages, or refreshing, is not a new arrival.
export default function VisitTracker(){
  useEffect(()=>{
    if(location.pathname.startsWith('/admin')||navigator.webdriver)return;
    let saved:string|null=null;try{saved=sessionStorage.getItem(KEY);}catch{}
    let refHost='';try{refHost=host(new URL(document.referrer).host);}catch{}
    const own=refHost===host(location.host);const mark=document.referrer+'|'+location.pathname;
    if(!own&&saved!==mark&&(refHost||saved===null)){
      send({page:location.pathname,ref:document.referrer,query:location.search});
      try{sessionStorage.setItem(KEY,mark);}catch{}
    }
    const tap=(e:MouseEvent)=>{const h=(e.target as Element|null)?.closest?.('a')?.getAttribute('href')||'';if(h.startsWith('tel:'))send({event:'call'});else if(/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(h))send({event:'whatsapp'});};
    document.addEventListener('click',tap,true);return ()=>document.removeEventListener('click',tap,true);
  },[]);
  return null;
}
