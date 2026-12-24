// Works out which platform a visitor came from, using the referring site and link tags.
export type Source={platform:string;kind:'search'|'ads'|'ai'|'social'|'referral'|'direct';keyword:string};

// First match wins, so more specific hosts come before general ones.
const HOSTS:[RegExp,string,Source['kind']][]=[
  [/(^|\.)gemini\.google\.com$/,'Gemini','ai'],[/(^|\.)(chatgpt\.com|chat\.openai\.com|openai\.com)$/,'ChatGPT','ai'],[/(^|\.)perplexity\.ai$/,'Perplexity','ai'],[/(^|\.)copilot\.microsoft\.com$/,'Copilot','ai'],[/(^|\.)claude\.ai$/,'Claude','ai'],
  [/^(mail\.google\.com|com\.google\.android\.gm)$/,'Gmail','referral'],[/^(maps\.google\.|com\.google\.android\.apps\.maps$|business\.google\.)/,'Google Maps','search'],
  [/^(www\.)?google\.[a-z.]+$|^com\.google\.android\.googlequicksearchbox$/,'Google','search'],
  [/(^|\.)bing\.com$/,'Bing','search'],[/(^|\.)yahoo\.[a-z.]+$/,'Yahoo','search'],[/(^|\.)duckduckgo\.com$/,'DuckDuckGo','search'],[/(^|\.)(yandex\.[a-z.]+|ya\.ru)$/,'Yandex','search'],[/(^|\.)search\.brave\.com$/,'Brave Search','search'],[/(^|\.)ecosia\.org$/,'Ecosia','search'],[/(^|\.)baidu\.com$/,'Baidu','search'],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/,'Facebook','social'],[/(^|\.)instagram\.com$/,'Instagram','social'],[/(^|\.)(tiktok\.com)$/,'TikTok','social'],[/(^|\.)(youtube\.com|youtu\.be)$/,'YouTube','social'],[/(^|\.)(linkedin\.com|lnkd\.in)$|^com\.linkedin\.android$/,'LinkedIn','social'],[/^(t\.co|x\.com|twitter\.com)$/,'X (Twitter)','social'],[/(^|\.)(whatsapp\.com|wa\.me)$/,'WhatsApp','social'],[/(^|\.)pinterest\.[a-z.]+$/,'Pinterest','social'],[/(^|\.)reddit\.com$/,'Reddit','social'],
];
const byHost=(h:string)=>HOSTS.find(([re])=>re.test(h));

export function trafficSource(referrer:string,query:string):Source{
  const q=new URLSearchParams(query);let host='',refQ='';
  try{const u=new URL(referrer);host=u.hostname.toLowerCase();refQ=u.searchParams.get('q')||u.searchParams.get('text')||u.searchParams.get('p')||'';}catch{}
  const utm=(q.get('utm_source')||'').toLowerCase().slice(0,60);const paid=/cpc|ppc|paid|ads/i.test(q.get('utm_medium')||'');
  const hit=byHost(host);
  // The searched words are only known when an ad tag carries them or a smaller search engine passes them on.
  const keyword=(q.get('utm_term')||(hit?.[2]==='search'?refQ:'')).trim().slice(0,120);
  if(q.has('gclid')||q.has('gbraid')||q.has('wbraid')||(paid&&/google/.test(utm)))return {platform:'Google Ads',kind:'ads',keyword};
  if(paid&&/facebook|fb|instagram|ig|meta/.test(utm))return {platform:'Facebook / Instagram Ads',kind:'ads',keyword};
  if(utm==='google_jobs_apply')return {platform:'Google Jobs',kind:'search',keyword};
  if(hit)return {platform:hit[1],kind:hit[2],keyword};
  if(utm){
    const u=byHost(utm);if(u)return {platform:u[1],kind:u[2],keyword};
    const named=([['chatgpt','ChatGPT','ai'],['openai','ChatGPT','ai'],['perplexity','Perplexity','ai'],['gemini','Gemini','ai'],['copilot','Copilot','ai'],['google','Google','search'],['bing','Bing','search'],['facebook','Facebook','social'],['fb','Facebook','social'],['instagram','Instagram','social'],['ig','Instagram','social'],['whatsapp','WhatsApp','social'],['tiktok','TikTok','social'],['linkedin','LinkedIn','social'],['youtube','YouTube','social']] as [string,string,Source['kind']][]).find(([k])=>utm===k);
    return named?{platform:named[1],kind:named[2],keyword}:{platform:utm,kind:'referral',keyword};
  }
  if(q.has('fbclid'))return {platform:'Facebook',kind:'social',keyword};
  return host?{platform:host.replace(/^www\./,''),kind:'referral',keyword}:{platform:'Direct / unknown',kind:'direct',keyword:''};
}

export const deviceOf=(ua:string)=>/iPad|Tablet|(Android(?!.*Mobile))/i.test(ua)?'Tablet':/Mobi|iPhone|Android/i.test(ua)?'Mobile':'Desktop';
export const isBot=(ua:string)=>!ua||/bot\b|bot\/|crawl|spider|slurp|headless|lighthouse|pagespeed|facebookexternalhit|preview|curl|wget|python|axios|node-fetch|go-http|java\/|scrapy|monitor|uptime/i.test(ua);
