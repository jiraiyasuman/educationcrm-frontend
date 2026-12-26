import {readForm,validateForm} from './validation.js';
import {imageUrl} from './api.js';
import {assetUrl} from './config.js';
export function el(tag,attrs={},...children){
  const n=document.createElement(tag);
  Object.entries(attrs).forEach(([k,v])=>{if(v===undefined||v===null||v===false)return;if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else if(k.startsWith('on')&&typeof v==='function')n.addEventListener(k.slice(2),v);else if(k==='checked'||k==='disabled'||k==='required')n[k]=Boolean(v);else n.setAttribute(k,String(v));});
  children.flat(Infinity).forEach(c=>{if(c!==null&&c!==undefined)n.append(c instanceof Node?c:document.createTextNode(String(c)));});return n;
}
export const icon=(name,cls='')=>el('i',{class:'bi bi-'+name+' '+cls,'aria-hidden':'true'});
export const btn=(label,fn,kind='secondary',i)=>el('button',{class:'btn app-btn btn-'+kind,type:'button',onclick:fn},i?icon(i):null,label);
export const pill=(value)=>el('span',{class:'status-pill '+(/^(read|active|purchased|false)/i.test(value)?'good':/unread|follow up|banned|true/i.test(value)?'warn':'neutral')},value??'—');
export const fmt=(v)=>v===null||v===undefined||v===''?'—':String(v);
export const money=v=>v===null||v===undefined||v===''?'—':Number.isFinite(Number(v))?new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(Number(v)):fmt(v);
export const date=v=>v?String(v).replace('T',' ').slice(0,16):'—';
export const empty=(message='No records found.')=>el('div',{class:'empty'},icon('inbox'),el('p',{},message));
export function alertBox(message,kind='danger'){return el('div',{class:'app-alert '+kind,role:kind==='danger'?'alert':'status'},icon(kind==='danger'?'exclamation-circle':kind==='success'?'check-circle':'info-circle'),el('span',{},message));}
export function errorMessage(e){return e?.status===429?e.message+' Retry in approximately '+(e.retryAfter||60)+' seconds.':e?.message||'Something went wrong.';}
export function field(def){
  const {name,label,type='text',rule,value='',options,placeholder,help,readonly=false,maxLength}=def;
  const id='f-'+name+'-'+Math.random().toString(36).slice(2,8);
  const common={id,name,class:'form-control field-input','data-rule':rule,placeholder,readonly:readonly?'readonly':null,maxlength:maxLength,
  autocomplete:type==='password'?(rule==='loginPassword'?'current-password':'new-password'):name==='email'?'email':name==='phoneno'?'tel':'off','aria-describedby':id+'-err'};
  let input;
  if(options){input=el('select',{...common,class:'form-select field-input'},el('option',{value:''},'Select…'),Object.entries(options).map(([k,v])=>el('option',{value:k},v)));input.value=value;}
  else if(type==='textarea'){input=el('textarea',{...common,rows:4},value);}
  else{input=el('input',{...common,type,value:type==='file'?undefined:value,accept:type==='file'?'image/png,image/jpeg':undefined,inputmode:rule==='phone'?'numeric':rule==='money'||rule==='discount'?'decimal':undefined});}
  return el('div',{class:'form-field'},el('label',{for:id,class:'form-label'},label),input,help?el('small',{class:'field-help'},help):null,el('div',{id:id+'-err',class:'field-error','aria-live':'polite'}));
}
export function showErrors(form,errors={}){
  for(const input of form.elements){if(!input.name)continue;const err=errors[input.name];input.classList.toggle('is-invalid',Boolean(err));input.setAttribute('aria-invalid',err?'true':'false');const e=input.parentElement.querySelector('.field-error');if(e)e.textContent=err||'';}
}
export function form(fields,onSubmit,{label='Save changes',success,columns=1}={}){
  const box=el('div',{class:'form-message','aria-live':'polite'});
  const submit=el('button',{type:'submit',class:'btn app-btn btn-primary'},label);
  const f=el('form',{novalidate:true,class:'app-form'},box,el('div',{class:'fields-grid columns-'+columns},fields.map(field)),el('div',{class:'form-actions'},submit));
  f.addEventListener('submit',async ev=>{ev.preventDefault();if(submit.disabled)return;box.replaceChildren();const values=readForm(f);const errors=validateForm(f,values);showErrors(f,errors);if(Object.keys(errors).length){f.querySelector('.is-invalid')?.focus();return;}submit.disabled=true;submit.textContent='Please wait…';
    try{await onSubmit(values,f);if(success)box.replaceChildren(alertBox(success,'success'));}
    catch(e){showErrors(f,e?.errors||{});box.replaceChildren(alertBox(errorMessage(e)));}finally{submit.disabled=false;submit.textContent=label;}
  });
  return f;
}
export function table(columns,rows,actions){
  if(!rows?.length)return empty();
  const header=el('thead',{},el('tr',{},columns.map(([label])=>el('th',{scope:'col'},label)),actions?el('th',{scope:'col'},'Actions'):null));
  const body=el('tbody',{},rows.map(row=>el('tr',{},columns.map(([,renderer])=>el('td',{},typeof renderer==='function'?renderer(row):fmt(row[renderer]))),actions?el('td',{class:'row-actions'},actions(row)):null)));
  return el('div',{class:'table-scroll'},el('table',{class:'table app-table align-middle'},header,body));
}
export function img(value,alt){const source=imageUrl(value);const place=el('div',{class:'course-image placeholder-art'},icon('journal-code'));if(!source)return place;const picture=el('img',{src:source,alt,loading:'lazy',class:'course-image'});picture.onerror=()=>{const filename=source.split('/').pop();const valid=/^(advancejava\.jpg|android\.png|arraycollections\.jpg|ccpp\.jpg|corejava\.jpg|corejavanew\.jpg|python\.png|servletjsp\.jpg|spring\.jpg|springboot\.jpg)$/.test(filename);if(valid&&!picture.dataset.fallback){picture.dataset.fallback='1';picture.src=assetUrl('uploads/'+filename);}else picture.replaceWith(place);};return picture;}
export function modal(title,content){const d=el('dialog',{class:'app-dialog'},el('div',{class:'dialog-header'},el('h2',{},title),btn('Close',()=>d.close(),'light','x-lg')),el('div',{class:'dialog-body'},content));d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();return d;}
export function textDetails(obj,fields){return el('dl',{class:'detail-grid'},fields.map(([label,key,render])=>[el('dt',{},label),el('dd',{},render?render(obj[key]):fmt(obj[key]))]));}
const memberFields=[{name:'name',label:'Full name',rule:'name',maxLength:100},{name:'email',label:'Email address',type:'email',rule:'email',maxLength:254},{name:'phoneno',label:'Phone number',rule:'phone',maxLength:10},{name:'city',label:'City (optional)',rule:'city',maxLength:100}];
export const fieldSet={
 member:memberFields,
 register:[...memberFields,{name:'password',label:'Password',type:'password',rule:'password',help:'At least 12 characters, maximum 72 UTF-8 bytes.'}],
 profile:[{name:'name',label:'Full name',rule:'name',maxLength:100},{name:'phoneno',label:'Phone number',rule:'phone',maxLength:10},{name:'city',label:'City (optional)',rule:'city',maxLength:100}]
};
