import {API_ORIGIN, API_PREFIX, ROLE, loginUrl, assetUrl} from './config.js';
const STORAGE = 'educationcrm.session.v1';
export class ApiError extends Error {
  constructor(message, status=0, errors={}, retryAfter=0) { super(message); this.status=status; this.errors=errors; this.retryAfter=retryAfter; }
}
export function getSession() {
  try {
    const s=JSON.parse(sessionStorage.getItem(STORAGE));
    if (!s || !Object.values(ROLE).includes(s.role) || typeof s.accessToken!=='string' || !Number.isFinite(s.expiresAt) || Date.now()>=s.expiresAt) {
      sessionStorage.removeItem(STORAGE); return null;
    }
    return s;
  } catch { return null; }
}
export function saveSession(data, role) {
  const expiresAt=Math.min(Date.parse(data.expiresAt), Date.now()+Math.min(Number(data.expiresIn),900)*1000);
  if (data.role!==role || typeof data.accessToken!=='string' || !data.accessToken || !Number.isFinite(expiresAt) || expiresAt<=Date.now()) throw new ApiError('The server returned an invalid session.');
  const s={role,accessToken:data.accessToken,expiresAt};
  sessionStorage.setItem(STORAGE,JSON.stringify(s)); return s;
}
export function clearSession(){ sessionStorage.removeItem(STORAGE); }
let cooldownUntil=0;
export function cooldownSeconds(){return Math.max(0,Math.ceil((cooldownUntil-Date.now())/1000));}
export async function request(path,{method='GET',body,query,publicRequest=false,logout=false,signal,timeoutMs=20000}={}){
  if (!path.startsWith('/') || path.startsWith('//')) throw new ApiError('Invalid API path.');
  if (!logout && cooldownSeconds()) throw new ApiError('Request limit reached. Please wait before trying again.',429,{},cooldownSeconds());
  const session=publicRequest?null:getSession();
  if (!publicRequest && !session) throw new ApiError('Your session has expired. Sign in again.',401);
  const url=new URL(API_PREFIX+path,API_ORIGIN);
  Object.entries(query||{}).forEach(([key,value])=>{if(value!==undefined&&value!==null&&value!=='')url.searchParams.set(key,String(value));});
  const headers={Accept:'application/json'};
  if(session)headers.Authorization='Bearer '+session.accessToken;
  if(body!==undefined && !(body instanceof FormData))headers['Content-Type']='application/json';
  const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),timeoutMs);
  const onAbort=()=>controller.abort(); signal?.addEventListener('abort',onAbort,{once:true});
  if(signal?.aborted)controller.abort();
  let response;
  try {
    response=await fetch(url,{method,headers,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      body:body===undefined?undefined:body instanceof FormData?body:JSON.stringify(body),signal:controller.signal});
  } catch(e) { if(signal?.aborted)throw e; throw new ApiError('Unable to reach the API. Check the Railway backend deployment and CORS settings.'); }
  finally {clearTimeout(timer);signal?.removeEventListener('abort',onAbort);}
  let data=null; const text=await response.text();
  if(text){try{data=JSON.parse(text);}catch{if(response.ok)throw new ApiError('Unexpected response from the server.',response.status);}}
  if(!response.ok){
    let retry=0;
    if(response.status===429){const raw=response.headers.get('Retry-After');retry=Number(raw)||Math.ceil((Date.parse(raw)-Date.now())/1000)||60;retry=Math.max(1,retry);cooldownUntil=Date.now()+retry*1000;}
    if(response.status===401 && !publicRequest)clearSession();
    throw new ApiError(typeof data?.message==='string'?data.message:response.status===403?'Access denied.':response.status===429?'Too many requests.':response.status===401?'Invalid or expired credentials.':'Request failed ('+response.status+').',response.status,data?.errors||{},retry);
  }
  return data;
}
export async function logoutSession(){
  const s=getSession(); if(!s){clearSession();return;}
  try{await request('/'+s.role.toLowerCase()+'/logout',{method:'POST',logout:true});}
  catch(e){if(e.status!==401)throw e;}
  clearSession();
}
export function monitorSession(onTick){
  const tick=()=>{const s=getSession();if(!s){clearSession();location.replace(loginUrl(document.body.dataset.role||'STUDENT')+'&expired=1');return;} onTick?.(Math.max(0,Math.ceil((s.expiresAt-Date.now())/1000)));};
  tick(); const id=setInterval(tick,1000);document.addEventListener('visibilitychange',tick);return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',tick);};
}
export function imageUrl(value){
  if(typeof value!=='string'||!value)return '';
  try{const u=new URL(value,API_ORIGIN);if(u.origin===new URL(API_ORIGIN).origin && /^\/uploads\/[^/]+$/.test(u.pathname)&&!u.search&&!u.hash)return u.href;}catch{}
  const filename=value.split('/').pop();
  return /^(advancejava\.jpg|android\.png|arraycollections\.jpg|ccpp\.jpg|corejava\.jpg|corejavanew\.jpg|python\.png|servletjsp\.jpg|spring\.jpg|springboot\.jpg)$/.test(filename)?assetUrl('uploads/'+filename):'';
}
