// Shared validation rules for all dynamically generated EducationCRM forms.
export const LIMITS = Object.freeze({nameMin:3,name:100,city:100,text:255,email:254,phone:10,password:72,orderId:255,image:5*1024*1024});
const emailRx=/^[A-Za-z0-9.!#$%&'*+/=?^_{|}~\x60-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
const moneyRx=/^[0-9]{1,17}(\.[0-9]{1,2})?$/;
const orderIdRx=/^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const asciiSpaceTrim=s=>s.replace(/^ +| +$/g,'');
const humanRules=new Set(['name','city','text']);
const noControl=s=>!/[\u0000-\u001f\u007f-\u009f]/.test(s);
export const isAlphabetText=s=>typeof s==='string'&&!/[^A-Za-z ]/.test(s)&&/[A-Za-z]/.test(s);
export const validEmail=v=>{if(typeof v!=='string'||v.length>LIMITS.email||!noControl(v)||!emailRx.test(v))return false;const local=v.split('@')[0];return local.length<=64&&!local.startsWith('.')&&!local.endsWith('.')&&!local.includes('..');};
export function passwordError(v,isNew=true){if(typeof v!=='string'||!v.trim())return 'Password is required.';if(isNew&&v.length<12)return 'Use at least 12 characters.';if(v.length>LIMITS.password||new TextEncoder().encode(v).length>LIMITS.password)return 'Password must not exceed 72 UTF-8 bytes.';return '';}
function alphabetError(s,label,max,min=1,optional=false){
  if(s.length>max)return label+' must not exceed '+max+' characters.';
  if(optional&&asciiSpaceTrim(s)==='')return '';
  if(s===''||asciiSpaceTrim(s)==='')return label+' is required.';
  if(!isAlphabetText(s))return label+' must contain only English letters and spaces.';
  if(asciiSpaceTrim(s).length<min)return label+' must contain at least '+min+' characters.';
  return '';
}
function realDate(s){
  if(!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s)||s.length!==10||s.startsWith('0000'))return false;
  const d=new Date(s+'T00:00:00Z');
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;
}
const validMoney=s=>typeof s==='string'&&noControl(s)&&moneyRx.test(s);
const cents=x=>{const [whole,fraction='']=x.split('.');return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));};
export function validate(rule,v,all={},label='This field'){
  const s=typeof v==='string'?v:'';
  switch(rule){
    case 'name':return alphabetError(s,label==='This field'?'Name':label,LIMITS.name,LIMITS.nameMin);
    case 'email':return validEmail(s)?'':'Enter a valid email address.';
    case 'password':return passwordError(s);
    case 'loginPassword':return passwordError(s,false);
    case 'phone':return s.length===LIMITS.phone&&/^[0-9]{10}$/.test(s)?'':'Enter exactly 10 digits.';
    case 'city':return alphabetError(s,'City',LIMITS.city,1,true);
    case 'text':return alphabetError(s,label,LIMITS.text);
    case 'orderId':return s.length<=LIMITS.orderId&&noControl(s)&&orderIdRx.test(s)?'':'Enter an order ID using letters, digits, underscores or hyphens (max 255 characters).';
    case 'choice':return s&&noControl(s)?'':'Choose an option.';
    case 'courseChoice':return s.trim()&&s.length<=LIMITS.text&&noControl(s)?'':'Choose a valid course from the catalog.';
    case 'optionalChoice':return noControl(s)?'':'Choose a valid option.';
    case 'date':return realDate(s)?'':'Choose a valid date.';
    case 'futureDate':return realDate(s)&&s>=new Date().toISOString().slice(0,10)?'':'Choose today or a future date (UTC).';
    case 'money':return validMoney(s)?'':'Enter a non-negative price with at most 17 integer digits and 2 decimals.';
    case 'discount':if(!validMoney(s))return 'Enter a valid non-negative price with at most 17 integer digits and 2 decimals.';if(!validMoney(all.originalPrice))return '';return cents(s)<=cents(all.originalPrice)?'':'Discounted price cannot exceed original price.';
    case 'image':case 'optionalImage':
      if(!v||!v.name)return rule==='image'?'Choose a JPEG or PNG image.':'';
      if(v.size===0)return 'The selected file is empty.';
      if(v.size>LIMITS.image)return 'Image must be at most 5 MB.';
      return ['image/png','image/jpeg'].includes(v.type)?'':'Choose a JPEG or PNG image.';
    default:return 'This field has no configured validation rule.';
  }
}
// Do not silently trim invalid characters before validation. Passwords and
// selected values remain exact; text normalization happens only after success.
export function readForm(form){return Object.fromEntries(new FormData(form));}
export function normalizeForm(form,data){
  const values={...data};
  for(const input of form.elements){
    const k=input.name,r=input.dataset?.rule;
    if(k&&humanRules.has(r)&&typeof values[k]==='string')values[k]=asciiSpaceTrim(values[k]);
  }
  return values;
}
export function validateForm(form,data,definitions=[]){
  const errors={};
  const byName=new Map(definitions.map(d=>[d.name,d]));
  for(const input of form.elements){
    if(!input.name||input.disabled)continue;
    const rule=input.dataset?.rule,def=byName.get(input.name),v=data[input.name];
    let message=validate(rule,v,data,def?.label||'This field');
    if(!message&&(['choice','optionalChoice','courseChoice'].includes(rule))&&v!==''&&
      !(def?.options?Object.hasOwn(def.options,v):Array.from(input.options||[]).some(o=>o.value===v&&!o.disabled))){
      message='Choose one of the available options.';
    }
    if(message)errors[input.name]=message;
  }
  return errors;
}
