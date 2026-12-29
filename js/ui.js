import {readForm,normalizeForm,validateForm,LIMITS} from './validation.js';
import {courseImageSources} from './course-images.js';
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
  const {name,label,type='text',rule:configuredRule,value='',options,placeholder,help,readonly=false,maxLength}=def;
  const rule=configuredRule||(options?'choice':'text');
  const id='f-'+name+'-'+Math.random().toString(36).slice(2,8);
  const required=!['city','optionalImage','optionalChoice'].includes(rule);
  const lengths={name:LIMITS.name,city:LIMITS.city,text:LIMITS.text,email:LIMITS.email,phone:LIMITS.phone,password:LIMITS.password,loginPassword:LIMITS.password,orderId:LIMITS.orderId,money:20,discount:20};
  const human=['name','city','text'].includes(rule);
  const guidance=help||(human?'English letters and spaces only.':undefined);
  const common={id,name,class:'form-control field-input','data-rule':rule,placeholder,required,readonly:readonly?'readonly':null,maxlength:maxLength??lengths[rule],
    autocomplete:type==='password'?(rule==='loginPassword'?'current-password':'new-password'):rule==='email'?'email':rule==='phone'?'tel':'off',
    'aria-describedby':id+'-err'+(guidance?' '+id+'-help':'')};
  let input;
  if(options){input=el('select',{...common,class:'form-select field-input'},el('option',{value:''},rule==='optionalChoice'?'All statuses':'Select…'),Object.entries(options).map(([k,v])=>el('option',{value:k},v)));input.value=value;}
  else if(type==='textarea'){input=el('textarea',{...common,rows:4},value);}
  else{input=el('input',{...common,type,value:type==='file'?undefined:value,accept:type==='file'?'image/png,image/jpeg':undefined,
    inputmode:rule==='phone'?'numeric':rule==='money'||rule==='discount'?'decimal':rule==='email'?'email':undefined,
    min:rule==='futureDate'?new Date().toISOString().slice(0,10):undefined,
    pattern:human?'[A-Za-z ]*':rule==='phone'?'[0-9]{10}':undefined});}
  return el('div',{class:'form-field'},el('label',{for:id,class:'form-label'},label+(required?' *':'')),input,
    guidance?el('small',{id:id+'-help',class:'field-help'},guidance):null,el('div',{id:id+'-err',class:'field-error','aria-live':'polite'}));
}
function showFieldError(input,err){
  input.classList.toggle('is-invalid',Boolean(err));
  input.setAttribute('aria-invalid',err?'true':'false');
  const e=input.parentElement?.querySelector('.field-error');if(e)e.textContent=err||'';
}
export function showErrors(form,errors={}){
  for(const input of form.elements){if(input.name)showFieldError(input,errors[input.name]);}
}
export function form(fields,onSubmit,{label='Save changes',success,columns=1}={}){
  const definitions=fields.map(d=>({...d,rule:d.rule||(d.options?'choice':'text')}));
  const box=el('div',{class:'form-message','aria-live':'polite'});
  const submit=el('button',{type:'submit',class:'btn app-btn btn-primary'},label);
  const f=el('form',{novalidate:true,class:'app-form'},box,el('div',{class:'fields-grid columns-'+columns},definitions.map(field)),el('div',{class:'form-actions'},submit));
  const touched=new Set();
  let attempted=false;
  // input covers typing, paste and drag/drop; change covers selects and files;
  // focusout also checks required fields left blank.
  const live=ev=>{
    const input=ev.target;
    if(!input.name||!input.dataset?.rule)return;
    touched.add(input.name);
    const errors=validateForm(f,readForm(f),definitions);
    for(const control of f.elements){
      if(control.name&&(attempted||touched.has(control.name)||control.classList.contains('is-invalid')))
        showFieldError(control,errors[control.name]);
    }
  };
  for(const event of ['input','change','focusout'])f.addEventListener(event,live);
  f.addEventListener('reset',()=>{touched.clear();attempted=false;showErrors(f);box.replaceChildren();});
  f.addEventListener('submit',async ev=>{
    ev.preventDefault();if(submit.disabled)return;attempted=true;box.replaceChildren();
    const raw=readForm(f);const errors=validateForm(f,raw,definitions);showErrors(f,errors);
    if(Object.keys(errors).length){box.replaceChildren(alertBox('Please correct the highlighted fields.'));f.querySelector('.is-invalid')?.focus();return;}
    const values=normalizeForm(f,raw);
    submit.disabled=true;submit.textContent='Please wait…';
    try{await onSubmit(values,f);if(success)box.replaceChildren(alertBox(success,'success'));}
    catch(e){showErrors(f,e?.errors||{});box.replaceChildren(alertBox(errorMessage(e)));}
    finally{submit.disabled=false;submit.textContent=label;}
  });
  return f;
}
export function table(columns,rows,actions){
  if(!rows?.length)return empty();
  const header=el('thead',{},el('tr',{},columns.map(([label])=>el('th',{scope:'col'},label)),actions?el('th',{scope:'col'},'Actions'):null));
  const body=el('tbody',{},rows.map(row=>el('tr',{},columns.map(([,renderer])=>el('td',{},typeof renderer==='function'?renderer(row):fmt(row[renderer]))),actions?el('td',{class:'row-actions'},actions(row)):null)));
  return el('div',{class:'table-scroll'},el('table',{class:'table app-table align-middle'},header,body));
}
export function img(value,alt){
  const sources=courseImageSources(value,alt);
  const place=el('div',{class:'course-image placeholder-art','aria-label':alt||'Course image unavailable'},icon('journal-code'));
  const picture=el('img',{alt:alt||'Course',loading:'lazy',decoding:'async',referrerpolicy:'no-referrer',class:'course-image'});
  let index=0;
  // Register before setting src. Advance exactly once per failed URL; never loop.
  picture.addEventListener('error',()=>{
    index++;
    if(index<sources.length)picture.src=sources[index];
    else picture.replaceWith(place);
  });
  picture.src=sources[index];
  return picture;
}
export function modal(title,content){const d=el('dialog',{class:'app-dialog'},el('div',{class:'dialog-header'},el('h2',{},title),btn('Close',()=>d.close(),'light','x-lg')),el('div',{class:'dialog-body'},content));d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();return d;}
export function textDetails(obj,fields){return el('dl',{class:'detail-grid'},fields.map(([label,key,render])=>[el('dt',{},label),el('dd',{},render?render(obj[key]):fmt(obj[key]))]));}
const memberFields=[{name:'name',label:'Full name',rule:'name',maxLength:100},{name:'email',label:'Email address',type:'email',rule:'email',maxLength:254},{name:'phoneno',label:'Phone number',rule:'phone',maxLength:10},{name:'city',label:'City (optional)',rule:'city',maxLength:100}];
export const fieldSet={
 member:memberFields,
 register:[...memberFields,{name:'password',label:'Password',type:'password',rule:'password',help:'At least 12 characters, maximum 72 UTF-8 bytes.'}],
 profile:[{name:'name',label:'Full name',rule:'name',maxLength:100},{name:'phoneno',label:'Phone number',rule:'phone',maxLength:10},{name:'city',label:'City (optional)',rule:'city',maxLength:100}]
};
