const nameRx=/^(?=.*\p{L})[\p{L}\p{M} .'’\-]+$/u, cityRx=/^[\p{L}\p{M}\p{N} .,'’()\-]*$/u;
const emailRx=/^[A-Za-z0-9.!#$%&'*+/=?^_{|}~\x60-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
export const validEmail=v=>{if(typeof v!=='string'||v.length>254||!emailRx.test(v))return false;const local=v.split('@')[0];return local.length<=64&&!local.startsWith('.')&&!local.endsWith('.')&&!local.includes('..');};
export function passwordError(v,isNew=true){if(!v||!v.trim())return 'Password is required.';if(isNew&&v.length<12)return 'Use at least 12 characters.';if(v.length>72||new TextEncoder().encode(v).length>72)return 'Password must not exceed 72 UTF-8 bytes.';return '';}
export function validate(rule,v,all={}){
  const s=typeof v==='string'?v:'';
  switch(rule){
    case 'name':return s.trim()&&s.length<=100&&nameRx.test(s)?'':'Enter a name (letters, spaces, periods, apostrophes or hyphens; max 100 characters).';
    case 'email':return validEmail(s)?'':'Enter a valid email address.';
    case 'password':return passwordError(s);
    case 'loginPassword':return passwordError(s,false);
    case 'phone':return /^[0-9]{10}$/.test(s)?'':'Enter exactly 10 digits.';
    case 'city':return s.length<=100&&cityRx.test(s)?'':'Enter a valid city (max 100 characters).';
    case 'text':return s.trim()&&s.trim().length<=255?'':'This field is required (max 255 characters).';
    case 'choice':return s?'':'Choose an option.';
    case 'date':return /^\d{4}-\d{2}-\d{2}$/.test(s)?'':'Choose a date.';
    case 'futureDate':return /^\d{4}-\d{2}-\d{2}$/.test(s)&&s>=new Date().toISOString().slice(0,10)?'':'Choose today or a future date (UTC).';
    case 'money':return /^\d{1,17}(\.\d{1,2})?$/.test(s)?'':'Enter a non-negative price with at most 17 integer digits and 2 decimals.';
    case 'discount':if(!/^\d{1,17}(\.\d{1,2})?$/.test(s))return 'Enter a valid non-negative price.';if(!/^\d{1,17}(\.\d{1,2})?$/.test(all.originalPrice||''))return '';const cents=x=>{const [whole,fraction='']=x.split('.');return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));};return cents(s)<=cents(all.originalPrice)?'':'Discounted price cannot exceed original price.';
    case 'image':case 'optionalImage':return !v?.size?(rule==='image'?'Choose a JPEG or PNG image.':''):v.size>5*1024*1024?'Image must be at most 5 MB.':!['image/png','image/jpeg'].includes(v.type)?'Choose a JPEG or PNG image.':'';
    default:return '';
  }
}
export function readForm(form){
  const data={};for(const [k,v] of new FormData(form))data[k]=typeof v==='string'&&k!=='password'?v.trim():v;
  return data;
}
export function validateForm(form,data){
  const errors={};for(const input of form.elements){if(!input.name||!input.dataset.rule)continue;const message=validate(input.dataset.rule,data[input.name],data);if(message)errors[input.name]=message;}return errors;
}
