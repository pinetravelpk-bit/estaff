import {denyIfNotAdmin} from '../../../../lib/admin-guard';
import {go} from '../../../../lib/http';
import {saveGscKey,removeGscKey,refreshGsc} from '../../../../lib/gsc';

export const dynamic='force-dynamic';
const at=(msg:string)=>go('/admin/keywords?tab=connect&msg='+msg);
// Connects, refreshes or disconnects Google Search Console.
export async function POST(req:Request){
  const deny=await denyIfNotAdmin();if(deny)return deny;
  const f=await req.formData();const action=String(f.get('_action')||'');
  if(action==='connect'){
    const file=f.get('key');if(!file||typeof file==='string'||!file.size||file.size>20000||!await saveGscKey(await file.text()))return at('invalid-key');
    await refreshGsc(true);return at('connected');
  }
  if(action==='refresh'){await refreshGsc(true);return at('refreshed');}
  if(action==='disconnect'){await removeGscKey();return at('disconnected');}
  return at('');
}
