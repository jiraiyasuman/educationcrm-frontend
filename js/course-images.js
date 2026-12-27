import {API_ORIGIN, assetUrl} from './config.js';

const bundled = new Set([
  'advancejava.jpg','android.png','arraycollections.jpg','ccpp.jpg','corejava.jpg',
  'corejavanew.jpg','python.png','servletjsp.jpg','spring.jpg','springboot.jpg'
]);
const bundledUrl = file => assetUrl('uploads/'+file);
const safeFile = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(?:png|jpe?g|webp|gif)$/i;
const backend = new URL(API_ORIGIN);

// Resolve only the configured backend's public uploads and bundled assets.
// Legacy localhost upload URLs are re-homed to Railway, never requested locally.
function storedImage(value) {
  if(typeof value!=='string' || !value.trim())return {};
  const input=value.trim();
  if(bundled.has(input.toLowerCase()))return {local:bundledUrl(input.toLowerCase())};
  if(/^(?:\.\.\/|\.\/)*\/?assets\/uploads\//i.test(input)){
    const file=input.split('/').pop().toLowerCase();
    return bundled.has(file)?{local:bundledUrl(file)}:{};
  }
  let url;
  try {url=new URL(input,backend);}catch{return {};}
  if(url.username||url.password||url.search||url.hash)return {};
  const legacyLoopback=['localhost','127.0.0.1','[::1]'].includes(url.hostname)
    && ['http:','https:'].includes(url.protocol)
    && ['','8081','8080'].includes(url.port);
  if(url.origin!==backend.origin&&!legacyLoopback)return {};
  const match=url.pathname.match(/^\/uploads\/([^/]+)$/);
  if(!match||!safeFile.test(match[1]))return {};
  const file=match[1];
  return {remote:new URL('/uploads/'+file,backend).href,
    local:bundled.has(file.toLowerCase())?bundledUrl(file.toLowerCase()):undefined};
}

export function imageUrl(value){
  const {remote,local}=storedImage(value);
  return remote||local||'';
}

// Course-title matching is intentionally independent of the uploaded UUID filename.
export function courseFallbackUrl(name){
  const title=String(name??'').toLowerCase().replace(/[^a-z0-9+#]+/g,' ').trim();
  const compact=title.replace(/\s/g,'');
  const choices=[
    [/springboot|microservices/, 'springboot.jpg'],
    [/android/, 'android.png'],
    [/python/, 'python.png'],
    [/\bdsa\b|data structures?|algorithms?|arrays?|collections?/, 'arraycollections.jpg'],
    [/servlet|\bjsp\b/, 'servletjsp.jpg'],
    [/advancejava|advancedjava|javaadvanced|javaadvance|enterprisejava|j2ee/, 'advancejava.jpg'],
    [/spring/, 'spring.jpg'],
    [/corejava|java/, 'corejava.jpg'],
    [/c\+\+|\bc\b|cpp/, 'ccpp.jpg']
  ];
  for(const [regex,file] of choices){
    // Check both word-oriented and separator-free spelling variants.
    if(regex.test(title)||regex.test(compact))return bundledUrl(file);
  }
  return assetUrl('images/banner.jpg');
}

export function courseImageSources(value,name){
  const {remote,local}=storedImage(value);
  return [...new Set([remote,local,courseFallbackUrl(name),assetUrl('images/banner.jpg')].filter(Boolean))];
}
