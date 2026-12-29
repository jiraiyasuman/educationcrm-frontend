import {ROLE,ROLE_LABEL,dashboardUrl,loginUrl,templateUrl} from './config.js';
import {request,saveSession,getSession,logoutSession,clearSession} from './api.js';
import {el,form,fieldSet,alertBox,btn,errorMessage} from './ui.js';
const root=document.querySelector('#auth-content'),mode=document.body.dataset.mode;
const roleOf=v=>Object.values(ROLE).includes(String(v||'').toUpperCase())?String(v).toUpperCase():null;
let role=roleOf(new URLSearchParams(location.search).get('role'))||document.body.dataset.role||ROLE.STUDENT;
const heading=(title,sub)=>[el('h1',{},title),el('p',{class:'auth-sub'},sub)];
const link=(label,href)=>el('a',{href,class:'text-link'},label);
const picker=()=>el('div',{class:'role-picker','aria-label':'Choose account type'},Object.entries(ROLE_LABEL).map(([r,label])=>el('a',{href:templateUrl((mode==='forgot'?'forgot-password.html?role=':'login.html?role=')+r.toLowerCase()),class:role===r?'selected':'','aria-current':role===r?'page':null},label)));
const session=getSession();
if(mode==='login'){
 root.append(...heading('Welcome back','Sign in to your EducationCRM workspace.'),picker());
 if(new URLSearchParams(location.search).get('expired'))root.append(alertBox('Your session expired. Please sign in again.','info'));
 if(session){const message=alertBox('You have an active '+ROLE_LABEL[session.role]+' session. Sign out before switching accounts.','info');const box=el('div',{class:'active-session'},message,link('Open workspace',dashboardUrl(session.role)),btn('Sign out',async()=>{try{await logoutSession();location.reload();}catch(e){box.append(alertBox(errorMessage(e)));}}));root.append(box);}
 else root.append(form([{name:'email',label:'Email address',type:'email',rule:'email',placeholder:'you@example.com'},{name:'password',label:'Password',type:'password',rule:'loginPassword'}],async v=>{const s=await request('/'+role.toLowerCase()+'/login',{method:'POST',body:v,publicRequest:true});saveSession(s,role);location.replace(dashboardUrl(role));},{label:'Sign in as '+ROLE_LABEL[role]}));
 root.append(el('div',{class:'auth-links'},link('Forgot password?',templateUrl('forgot-password.html?role='+role.toLowerCase())),role===ROLE.STUDENT?link('Create an account',templateUrl('register.html')):el('small',{},'Accounts are provisioned by an administrator.')));
}else if(mode==='register'){
 root.append(...heading('Create your student account','Start learning with EducationCRM.'));
 if(session)root.append(alertBox('Sign out of your current account before registering.','info'),link('Return to workspace',dashboardUrl(session.role)));
 else root.append(form(fieldSet.register,async(v,f)=>{await request('/student/register',{method:'POST',body:v,publicRequest:true});f.reset();f.replaceChildren(alertBox('Account created. You can now sign in.','success'),link('Continue to sign in',loginUrl(ROLE.STUDENT)));},{label:'Create account',columns:2}));
 root.append(el('div',{class:'auth-links'},'Already registered? ',link('Sign in',loginUrl(ROLE.STUDENT))));
}else if(mode==='forgot'){
 root.append(...heading('Forgot password?','Enter the email associated with your '+ROLE_LABEL[role].toLowerCase()+' account.'),picker(),form([{name:'email',label:'Email address',type:'email',rule:'email'}],async(v,f)=>{const data=await request('/'+role.toLowerCase()+'/forgot-password',{method:'POST',body:v,publicRequest:true});f.reset();f.replaceChildren(alertBox(data?.message||'If the account exists, reset instructions will be sent.','success'),link('Back to sign in',loginUrl(role)));},{label:'Send reset link'}),el('div',{class:'auth-links'},link('Back to sign in',loginUrl(role))));
}else if(mode==='reset'){
 // Gmail API sends a URL fragment, not query parameters. Remove immediately from the address bar.
 const params=new URLSearchParams(location.hash.slice(1)),token=params.get('token');role=roleOf(params.get('role'));history.replaceState(null,'',location.pathname);
 root.append(...heading('Choose a new password','Reset links are valid for 15 minutes.'));
 if(!role||!token||token.length!==43||!/^[A-Za-z0-9_-]{43}$/.test(token))root.append(alertBox('This reset link is invalid or incomplete.'),link('Request a new reset link',templateUrl('forgot-password.html')));
 else root.append(form([{name:'password',label:'New password',type:'password',rule:'password',help:'At least 12 characters, maximum 72 UTF-8 bytes.'}],async(v,f)=>{await request('/'+role.toLowerCase()+'/reset-password',{method:'POST',body:{token,password:v.password},publicRequest:true});if(getSession()?.role===role)clearSession();f.reset();f.replaceChildren(alertBox('Password updated. Sign in with your new password.','success'),link('Continue to sign in',loginUrl(role)));},{label:'Update password'}));
}
