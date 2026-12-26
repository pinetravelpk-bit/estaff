// WhatsApp link for a Pakistani number, usable in server and browser code.
export const waHref=(n:string)=>{const d=n.replace(/[^0-9]/g,'');return d?'https://wa.me/'+(d.startsWith('0')?'92'+d.slice(1):d):'';};
