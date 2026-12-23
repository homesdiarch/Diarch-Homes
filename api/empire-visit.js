const hosts = new Set(['https://www.diarchhomes.com','https://diarchhomes.com','https://diarch-homes-f1lo.vercel.app']);
const slots = ['सुबह 10 से 12','दोपहर 12 से 3','शाम 3 से 5'];
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  const fail = status => res.status(status).json({ok:false});
  if (req.method !== 'POST') return fail(405);
  if (!hosts.has(req.headers.origin) || !/^application\/json\b/i.test(req.headers['content-type']||'')) return fail(403);
  const {name,mobile,date,slot,company} = req.body || {};
  const today = new Date(Date.now()+19800000).toISOString().slice(0,10);
  if (company || typeof name !== 'string' || !name.trim() || name.length>60 ||
      /[\x00-\x1f<>]/.test(name) || typeof mobile!=='string' || !/^[6-9]\d{9}$/.test(mobile) ||
      typeof date!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date<today ||
      !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date ||
      !slots.includes(slot)) return fail(400);
  try {
    const url = new URL(process.env.NEODOVE_EMPIRE_WEBSITE_URL);
    if(url.protocol!=='https:' || !url.hostname.endsWith('.neodove.com') ||
       !/^\/integration\/custom\/[\w-]+\/leads$/.test(url.pathname)) return fail(503);
    const response = await fetch(url, {
      method:'POST',redirect:'error',signal:AbortSignal.timeout(9000),
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name:name.trim(),mobile:Number(mobile),project:'Vaidic Empire',
        visit_date:date,visit_time:slot,detail:'Vaidic Empire website | '+date+' | '+slot})
    });
    const raw = (await response.text()).trim();
    let result;
    try {result=JSON.parse(raw)} catch {}
    const plainSuccess = /^(?:ok|success|lead (?:added|created)(?: successfully)?)[.!]?$/i.test(raw);
    const success = plainSuccess || result?.success === true || result?.status === true ||
      /^(success|ok|created|200|201)$/i.test(String(result?.status)) ||
      /(?:successfully|lead created|lead added)/i.test(result?.message || '');
    const summary = (s)=>String(s || '').replace(/[0-9]+|[\w-]{18,}|https?:\S+|\S+@\S+/g,'*').replace(/[^a-zA-Z *.:_-]/g,'').slice(0,95);
    if(!response.ok || !success || result?.error || result?.success===false ||
       /fail|error|invalid/i.test(String(result?.status)+' '+String(result?.message))) {
      console.warn('Empire CRM rejected',response.status,response.headers.get('content-type'),raw.length,summary(result?.message || result?.error || (result?Object.keys(result).join(' '):raw)));
      return fail(502);
    }
    return res.status(200).json({ok:true});
  } catch {
    console.warn('Empire CRM unavailable');
    return fail(503);
  }
}
