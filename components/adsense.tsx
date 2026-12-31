'use client';
import {usePathname} from 'next/navigation';

// Google AdSense. React places this async script inside <head> on every public page.
// Admin and account pages hold private data, so they never load it.
const CLIENT='ca-pub-6692893401731713';
export default function AdSense(){
  const path=usePathname()||'/';
  if(/^\/(admin|account)(\/|$)/.test(path))return null;
  return <script async src={'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+CLIENT} crossOrigin="anonymous"/>;
}
