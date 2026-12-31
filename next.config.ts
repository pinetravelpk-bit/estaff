import type {NextConfig} from 'next';
// Google AdSense hosts. Private pages (/admin, /account) keep the strict policy without them.
const google='https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.googleadservices.com https://*.googletagservices.com https://*.adtrafficquality.google https://*.gstatic.com';
const csp=(ads:boolean)=>`default-src 'self'; script-src 'self' 'unsafe-inline'${ads?' '+google:''}; style-src 'self' 'unsafe-inline'${ads?' https://fonts.googleapis.com':''}; img-src 'self' data: blob: https:; font-src 'self' data:${ads?' https://fonts.gstatic.com':''}; connect-src 'self'${ads?' '+google:''}; ${ads?"frame-src 'self' https:; ":''}frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'; upgrade-insecure-requests`;
const strict={key:'Content-Security-Policy',value:csp(false)};
const config:NextConfig={
  poweredByHeader:false,
  // No output:'standalone': the server installs dependencies and runs "next start".
  experimental:{cpus:2},
  async headers(){return [
    {source:'/:path*',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},{key:'Strict-Transport-Security',value:'max-age=31536000; includeSubDomains'},{key:'X-Frame-Options',value:'SAMEORIGIN'},{key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=(), payment=(), usb=()'},{key:'Content-Security-Policy',value:csp(true)}]},
    {source:'/admin/:path*',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'},{key:'Cache-Control',value:'private, no-store'},strict]},
    {source:'/admin',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'},{key:'Cache-Control',value:'private, no-store'},strict]},
    {source:'/account/:path*',headers:[strict]},
    {source:'/account',headers:[strict]},
  ];},
  // Old demo pages now point to the real features.
  async redirects(){return [
    {source:'/workspace',destination:'/hire',permanent:true},
    {source:'/candidate',destination:'/jobs/apply',permanent:true},
  ];},
};
export default config;
