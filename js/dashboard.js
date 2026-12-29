import {startDashboardClock} from './clock.js';
import {createCheckout,checkPayment,openPayment,paymentNotice} from './payments.js';
import {ROLE,ROLE_LABEL,INQUIRY_STATUS,INQUIRY_TYPE,CALL_TYPE,FEEDBACK_STATUS,dashboardUrl,loginUrl} from './config.js';
import {request,getSession,monitorSession,logoutSession,clearSession,cooldownSeconds} from './api.js';
import {el,icon,btn,pill,fmt,money,date,empty,alertBox,errorMessage,form,table,img,modal,textDetails,fieldSet} from './ui.js';
const role=document.body.dataset.role,session=getSession(),root=document.querySelector('#content'),global=document.querySelector('#global-message');
if(!session||session.role!==role){location.replace(session?dashboardUrl(session.role):loginUrl(role));throw new Error('Not signed in to this portal');}
const admin=role===ROLE.ADMIN,employee=role===ROLE.EMPLOYEE,student=role===ROLE.STUDENT;
const menus={
 ADMIN:[['overview','Overview','grid-1x2'],['courses','Course management','book'],['students','Students','mortarboard'],['employees','Employees','people'],['inquiries','Inquiries','chat-left-text'],['followups','Follow-ups','calendar-event'],['orders','Student orders','receipt'],['employee-orders','Employee orders','clipboard-check'],['feedback','Feedback','chat-dots'],['sales','Sales analytics','bar-chart'],['profile','Account','person-circle']],
 EMPLOYEE:[['overview','Overview','grid-1x2'],['courses','Course catalog','book'],['inquiries','Inquiries','chat-left-text'],['followups','Follow-ups','calendar-event'],['employee-orders','My assigned orders','receipt'],['profile','My profile','person-circle']],
 STUDENT:[['overview','Overview','grid-1x2'],['courses','Course catalog','book'],['purchased','My courses','mortarboard'],['orders','My orders','receipt'],['feedback','Send feedback','chat-dots'],['profile','My profile','person-circle']]
};
const menu=menus[role];
const descriptions={courses:'Browse available courses and details.',students:'Find and manage student accounts.',employees:'Create and manage employee accounts.',inquiries:'Track inquiry conversations and outcomes.',followups:'Schedule and review follow-up calls.',orders:'Review verified purchase records.','employee-orders':'Review orders associated with employees.',feedback:student?'Share your experience with our team.':'Review student feedback and read status.',sales:'Explore revenue and sales over time.',profile:'Review your account details.',purchased:'View your verified course purchases.'};
document.querySelector('#role-label').textContent=ROLE_LABEL[role]+' workspace';document.querySelector('#user-role').textContent=ROLE_LABEL[role];
const nav=document.querySelector('#sidebar-nav');for(const [key,label,i] of menu)nav.append(el('a',{href:'#'+key,'data-route':key},icon(i),label));
document.querySelector('#menu-toggle').onclick=()=>{const opened=document.querySelector('#sidebar').classList.toggle('open');document.querySelector('#menu-toggle').setAttribute('aria-expanded',String(opened));};
// Display wall-clock time independently of the 15-minute JWT session.
startDashboardClock(document.querySelector('#dashboard-clock'));
monitorSession();
document.querySelector('#logout').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await logoutSession();location.replace(loginUrl(role));}catch(err){global.replaceChildren(alertBox('Sign out could not be confirmed by the server. '+errorMessage(err)),btn('Retry sign out',()=>b.click()),btn('Clear this browser session only',()=>{if(confirm('The server has not confirmed token revocation. End this browser session anyway?')){clearSession();location.replace(loginUrl(role));}},'light'));}finally{b.disabled=false;}};
const heading=(title,description,actions=[])=>el('div',{class:'panel-head'},el('div',{},el('h2',{},title),description?el('p',{},description):null),el('div',{class:'course-actions'},actions));
const panel=(title,description,body,actions=[])=>el('section',{class:'panel'},heading(title,description,actions),body);
const today=()=>new Date().toISOString().slice(0,10);
const queryField=(name,label,rule='email')=>({name,label,type:rule==='email'?'email':'text',rule});
const loadText=()=>el('p',{class:'loading-text',role:'status'},'Loading records…');
function showError(target,error,retry){if(!getSession()){location.replace(loginUrl(role)+'&expired=1');return;}target.replaceChildren(alertBox(errorMessage(error)),retry?btn('Try again',retry):null);}
const targetGeneration=new WeakMap();
function generation(target){const g=(targetGeneration.get(target)||0)+1;targetGeneration.set(target,g);return g;}
async function load(target,call,render){const g=generation(target);target.replaceChildren(loadText());try{const data=await call();if(targetGeneration.get(target)===g)target.replaceChildren(render(data));}catch(e){if(targetGeneration.get(target)===g)showError(target,e,()=>load(target,call,render));}}
function paged(target,path,query,render){let page=0,busy=false;
 const go=async n=>{if(busy||n<0||n>10000)return;busy=true;const g=generation(target);target.replaceChildren(loadText());
  try{const data=await request(path,{query:{...query,page:n,size:12}});if(targetGeneration.get(target)!==g)return;page=data.page;target.replaceChildren(render(data.content||[]),el('div',{class:'pagination-bar'},el('span',{},'Page '+(data.totalPages?data.page+1:0)+' of '+data.totalPages+' · '+data.totalElements+' records'),el('div',{},el('button',{class:'btn app-btn btn-secondary',disabled:page<=0,onclick:()=>go(page-1)},'Previous'),el('button',{class:'btn app-btn btn-secondary',disabled:page+1>=data.totalPages,onclick:()=>go(page+1)},'Next'))));}
  catch(e){if(targetGeneration.get(target)===g)showError(target,e,()=>go(n));}finally{busy=false;}
 };go(0);return ()=>go(page);
}
function actionDialog(title,description,action,done){let d;const content=el('div',{},el('p',{},description),form([],async()=>{await action();d.close();done?.();},{label:'Confirm'}));d=modal(title,content);}
function detailsDialog(title,call,fields){const box=el('div');modal(title,box);load(box,call,data=>textDetails(data,fields));}
const accountFields=[['Name','name'],['Email','email'],['Phone','phoneno'],['City','city'],['Role','role'],['Status','banned',v=>v?'Banned':'Active']];
const courseFields=[['Course','name'],['Description','description'],['Original price','originalPrice',money],['Discounted price','discountedPrice',money],['Updated','updatedOn']];
const orderCols=[['Order ID','orderId'],['Course','courseName'],['Student','userEmail'],['Amount',r=>money(r.amount)],['Purchased',r=>date(r.purchasedAt)]];
const employeeOrderCols=[['Order ID','orderId'],['Employee email','employeeEmail']];
const followCols=[['Phone','phoneNumber'],['Follow-up date','followUpDate'],['Employee','employeeEmail']];
function overview(){
 const welcome=el('section',{class:'dashboard-hero'},el('div',{},el('h2',{},'Welcome to your '+ROLE_LABEL[role].toLowerCase()+' workspace'),el('p',{},admin?'Manage learning operations, people and sales from one place.':employee?'Keep customer conversations moving and organize your follow-ups.':'Explore courses, review your purchases and manage your learning profile.')),icon(admin?'shield-check':employee?'briefcase':'mortarboard'));
 const quick=el('div',{class:'quick-grid'},menu.filter(([key])=>key!=='overview').map(([key,label,i])=>el('a',{href:'#'+key,class:'quick-card'},icon(i),el('h3',{},label),el('p',{},descriptions[key]),el('span',{},'Open '+label.toLowerCase()+' →'))));
 root.append(welcome,quick);
}
function courses(){
 const target=el('div');let refresh; const makeForm=(existing)=>{const old=existing?.name||'';let d;
 const fields=[{name:'name',label:'Course name',rule:'text',value:old,readonly:Boolean(existing),maxLength:255},{name:'description',label:'Description',type:'textarea',rule:'text',maxLength:255,value:existing?.description||''},{name:'originalPrice',label:'Original price (INR)',rule:'money',value:existing?.originalPrice??''},{name:'discountedPrice',label:'Discounted price (INR)',rule:'discount',value:existing?.discountedPrice??''},{name:'image',label:existing?'Replacement image (optional)':'Course image',type:'file',rule:existing?'optionalImage':'image',help:'JPEG or PNG, up to 5 MB.'}];
 const f=form(fields,async(v)=>{const multi=new FormData();const course={name:v.name,description:v.description,originalPrice:v.originalPrice,discountedPrice:v.discountedPrice};multi.append('course',new Blob([JSON.stringify(course)],{type:'application/json'}));if(v.image?.size)multi.append('image',v.image);await request('/courses',{method:existing?'PUT':'POST',query:existing?{name:old}:undefined,body:multi});d.close();refresh?.();},{label:existing?'Update course':'Create course',columns:2});d=modal(existing?'Edit course':'Add course',f);};
 const purchase=c=>{
   let d;
   const message=el('div',{'aria-live':'polite'});
   const buy=btn('Continue to Razorpay',begin,'primary');
   const status=btn('Check payment status',check,'secondary');
   let checkoutId=null,busy=false;
   let external=false;
   status.hidden=true;
   function show(result){
     checkoutId=result.checkoutId||checkoutId;
     const notice=paymentNotice(result);
     message.replaceChildren(alertBox(notice.message,notice.kind));
     if(external)global.replaceChildren(alertBox(notice.message,notice.kind), result.status==='CONFIRMED'?btn('Open My courses',()=>{location.hash='purchased';},'primary'):result.status==='REVIEW'?null:btn('Check payment status',check,'secondary'));
     buy.hidden=result.status==='CONFIRMED'||result.status==='PROCESSING'||result.status==='REVIEW';
     status.hidden=!checkoutId||result.status==='CONFIRMED'||result.status==='REVIEW';
     if(result.status==='CONFIRMED')refresh?.();
   }
   function fail(e){
     message.replaceChildren(alertBox('Payment could not be confirmed. If you already paid, check its status or reopen this course before trying again. '+errorMessage(e),'info'));
     status.hidden=!checkoutId;
     buy.hidden=false;
     if(external)global.replaceChildren(alertBox('Payment not confirmed. Check status before attempting another payment. '+errorMessage(e),'info'),checkoutId?btn('Check payment status',check,'secondary'):null);
   }
   async function run(fn){if(busy)return;busy=true;buy.disabled=true;status.disabled=true;try{await fn();}catch(e){fail(e);}finally{busy=false;buy.disabled=false;status.disabled=false;}}
   async function begin(){await run(async()=>{
     const result=await createCheckout(c.id);
     show(result);
     if(result.status==='PENDING'&&result.orderId){
       buy.hidden=true;
       external=true;
       d.close(); // Native modal dialogs would otherwise cover the Razorpay iframe.
       global.replaceChildren(alertBox("Razorpay Checkout is opening. Do not pay again while payment is processing.","info"));
       await openPayment(result,show,fail);
     }
   });}
   async function check(){if(checkoutId)await run(async()=>show(await checkPayment(checkoutId)));}
   d=modal('Purchase course',el('div',{},el('h3',{},c.name),el('p',{},'Catalog price: '+money(c.discountedPrice)+'. Your checkout uses the server-confirmed amount. Existing checkout prices are preserved.'),message,el('div',{class:'course-actions'},buy,status)));
 };
 const render=rows=>rows.length?el('div',{class:'course-grid'},rows.map(c=>el('article',{class:'course-card'},img(c.imageUrl,c.name),el('div',{class:'course-card-body'},el('h3',{},c.name),el('p',{},c.description),el('div',{class:'price-line'},el('strong',{},money(c.discountedPrice)),el('del',{},money(c.originalPrice))),el('div',{class:'course-actions'},btn('Details',()=>detailsDialog('Course details',()=>request('/courses/detail',{query:{name:c.name}}),courseFields)),admin?[btn('Edit',()=>makeForm(c)),btn('Delete',()=>actionDialog('Delete course','Delete '+c.name+'? The backend may reject courses linked to orders.',()=>request('/courses',{method:'DELETE',query:{name:c.name}}),refresh),'danger')]:student?btn('Buy / resume payment',()=>purchase(c),'primary','credit-card'):null))))):empty('No courses have been added yet.');
 root.append(panel(admin?'Course management':'Course catalog',student?'Purchase courses securely through Razorpay. Already paid? Resume the same checkout to check your payment.':'Course details and prices from the backend.',target,[admin?btn('Add course',()=>makeForm(), 'primary','plus-lg'):null,btn('Refresh',()=>refresh?.(),'secondary','arrow-clockwise')]));
 refresh=paged(target,'/courses',{},render);
}
function accounts(kind){
 const isEmp=kind==='employees',base='/admin/'+kind,target=el('div');let refresh;
 const registration=r=>{
   let d;
   const roleName=ROLE_LABEL[r];
   const fields=form(fieldSet.member,async(v)=>{
     const result=await request('/'+r.toLowerCase()+'/register',{
       method:'POST',body:v,timeoutMs:60000
     });
     d.close();
     if(r===ROLE.EMPLOYEE)refresh?.();
     if(result?.emailSent===true){
       global.replaceChildren(alertBox(roleName+' account created. Onboarding email sent to '+result.email+'.','success'));
     }else{
       global.replaceChildren(alertBox(roleName+' account created, but onboarding email was not confirmed. Ask the member to use Forgot password on the '+roleName.toLowerCase()+' login page. Do not create the account again.','info'));
     }
   },{label:'Create account & send email',columns:2});
   d=modal('Register '+roleName.toLowerCase(),el('div',{},
     alertBox('A secure password will be generated automatically. The new member will receive their registered email and instructions to set their own password using Forgot password.','info'),
     fields));
 };
 const edit=a=>{let d;d=modal('Edit employee',form(fieldSet.profile.map(f=>({...f,value:a[f.name]||''})),async(v)=>{await request(base,{method:'PUT',query:{email:a.email},body:v});d.close();refresh?.();},{columns:2}));};
 const actions=a=>[btn('Details',()=>detailsDialog('Account details',()=>request(base+'/detail',{query:{email:a.email}}),accountFields)),isEmp?btn('Edit',()=>edit(a)):null,btn(a.banned?'Unban':'Ban',()=>actionDialog(a.banned?'Unban account':'Ban account','Change access permissions for '+a.email+'?',()=>request(base+'/ban-status',{method:'PATCH',query:{email:a.email},body:{banned:!a.banned}}),refresh)),isEmp?btn('Deactivate',()=>actionDialog('Deactivate employee','Deactivate '+a.email+'?',()=>request(base,{method:'DELETE',query:{email:a.email}}),refresh),'danger'):null];
 root.append(panel(isEmp?'Employees':'Students',isEmp?'Employee administration and secure account creation.':'Review student accounts and account restrictions.',target,[isEmp?btn('Add employee',()=>registration(ROLE.EMPLOYEE),'primary','person-plus'):null,isEmp?btn('Add admin',()=>registration(ROLE.ADMIN)):null,btn('Refresh',()=>refresh?.())]));
 refresh=paged(target,base,{},rows=>table([['Name','name'],['Email','email'],['Phone','phoneno'],['City','city'],['Status',a=>pill(a.banned?'Banned':'Active')]],rows,actions));
}
function inquiries(){
 const target=el('div'),filters=el('div',{class:'panel'});let refresh=null;
 const columns=[['Name','name'],['Phone','phoneNumber'],['Course','interestedCourse'],['Discussion','discussion'],['Source','inquiryType'],['Call','callType'],['Status',r=>pill(r.inquiryStatus)],['Employee','employeeEmail'],['Date',r=>date(r.dateOfInquiry)]];
 const change=r=>{let d;const selected=Object.entries(INQUIRY_STATUS).find(([k,v])=>r.inquiryStatus===v||r.inquiryStatus===k)?.[0]||'';d=modal('Update inquiry status',form([{name:'status',label:'Inquiry status',options:INQUIRY_STATUS,rule:'choice',value:selected}],async v=>{await request('/inquiries/'+encodeURIComponent(r.id)+'/status',{method:'PATCH',body:v});d.close();refresh?.();},{label:'Save status'}));};
 const render=rows=>table(columns,rows,r=>btn('Update status',()=>change(r)));
 const create=()=>{const box=el('div');const d=modal('New inquiry',box);load(box,()=>request('/courses/names'),names=>form([{name:'name',label:'Customer name',rule:'name',maxLength:100},{name:'phoneNumber',label:'Phone number',rule:'phone',maxLength:10},{name:'interestedCourse',label:'Interested course',options:Object.fromEntries(names.map(x=>[x,x])),rule:'courseChoice'},{name:'inquiryType',label:'Inquiry source',options:INQUIRY_TYPE,rule:'choice'},{name:'callType',label:'Call type',options:CALL_TYPE,rule:'choice'},{name:'inquiryStatus',label:'Status',options:INQUIRY_STATUS,rule:'choice',value:'INTERESTED_FOLLOW_UP'},{name:'discussion',label:'Discussion',type:'textarea',rule:'text',maxLength:255}],async v=>{await request('/inquiries',{method:'POST',body:v});d.close();refresh?.();},{label:'Create inquiry',columns:2}));};
 filters.append(heading('Find inquiries','Filter by status or search by customer phone number.',employee?[btn('New inquiry',create,'primary','plus-lg')]:[]),
 el('div',{class:'fields-grid columns-2'},
 form([{name:'status',label:'Inquiry status',options:INQUIRY_STATUS,rule:'choice',value:'INTERESTED_FOLLOW_UP'}],async v=>{refresh=paged(target,'/inquiries',v,render);},{label:'Load status'}),
 form([{name:'phoneNumber',label:'Customer phone',rule:'phone',maxLength:10}],async v=>{refresh=()=>load(target,()=>request('/inquiries/search',{query:v}),render);refresh();},{label:'Search phone'})));
 root.append(filters,panel('Inquiry records','Records are scoped to your account by the backend.',target));refresh=paged(target,'/inquiries',{status:'INTERESTED_FOLLOW_UP'},render);
}
function followups(){
 const target=el('div');let refresh;const render=rows=>table(followCols,rows,employee?r=>btn('Delete',()=>actionDialog('Remove follow-up','Remove the follow-up for '+r.phoneNumber+'?',()=>request('/employee/follow-ups',{method:'DELETE',query:{phoneNumber:r.phoneNumber}}),refresh),'danger'):null);
 const newFollow=()=>{let d;d=modal('Schedule or update follow-up',form([{name:'phoneNumber',label:'Customer phone',rule:'phone',maxLength:10},{name:'followUpDate',label:'Follow-up date (UTC)',type:'date',rule:'futureDate',value:today()}],async v=>{await request('/employee/follow-ups',{method:'PUT',body:v});d.close();refresh?.();},{label:'Save follow-up'}));};
 const selector=employee?{name:'date',label:'Follow-up date (UTC)',type:'date',rule:'date',value:today()}:queryField('employeeEmail','Employee email');
 root.append(panel('Follow-ups',employee?'Plan customer follow-up calls.':'Look up follow-ups assigned to an employee.',form([selector],async v=>{refresh=()=>load(target,()=>request(employee?'/employee/follow-ups':'/admin/follow-ups',{query:v}),render);refresh();},{label:'Load follow-ups'}),employee?[btn('Schedule follow-up',newFollow,'primary','calendar-plus')]:[]),panel('Follow-up records','',target));
 if(employee){refresh=()=>load(target,()=>request('/employee/follow-ups',{query:{date:today()}}),render);refresh();}else target.append(empty('Enter an employee email to view follow-ups.'));
}
function orders(){
 const target=el('div');let refresh;
 if(student){root.append(panel('Order history','Verified payments and recorded purchases.',target,[btn('Refresh',()=>refresh?.())]));refresh=paged(target,'/student/orders',{},r=>table(orderCols,r));}
 else{const bought=el('div');root.append(panel('Find student purchases','Search by registered email.',form([queryField('email','Student email')],async v=>{refresh=paged(target,'/admin/orders',v,r=>table(orderCols,r));bought.replaceChildren(btn('Load purchased courses',()=>load(bought,()=>request('/admin/purchased-courses',{query:v}),purchasedCards),'primary'));},{label:'Find orders'})),panel('Order history','',target),panel('Purchased courses','Load the student’s purchased course details separately.',bought));target.append(empty('Search for a student to see order history.'));bought.append(empty('Search for a student first.'));}
}
function purchasedCards(rows){return rows?.length?el('div',{class:'course-grid'},rows.map(c=>el('article',{class:'course-card'},img(c.imageUrl,c.courseName),el('div',{class:'course-card-body'},el('h3',{},c.courseName),el('p',{},c.description),el('small',{},'Purchased: '+fmt(c.purchasedAt)),el('small',{},'Updated: '+fmt(c.updatedOn)))))):empty('No purchased courses yet.');}
function purchased(){const target=el('div');root.append(panel('My courses','Courses returned by the verified purchase API.',target,[btn('Refresh',()=>load(target,()=>request('/student/purchased-courses'),purchasedCards))]));load(target,()=>request('/student/purchased-courses'),purchasedCards);}
function employeeOrders(){
 const target=el('div');
 if(employee){root.append(panel('My assigned orders','Your order assignments from the backend.',target,[btn('Refresh',()=>load(target,()=>request('/employee/orders'),r=>table(employeeOrderCols,r)))]));load(target,()=>request('/employee/orders'),r=>table(employeeOrderCols,r));}
 else{
 root.append(panel('Order assignments','Find assignments by employee email or order ID.',el('div',{class:'fields-grid columns-2'},
 form([queryField('employeeEmail','Employee email')],async v=>load(target,()=>request('/admin/employee-orders',{query:v}),r=>table(employeeOrderCols,r)),{label:'Search employee'}),
 form([queryField('orderId','Order ID','orderId')],async v=>load(target,()=>request('/admin/employee-orders/assignments',{query:v}),r=>table(employeeOrderCols,r)),{label:'Search order ID'}))),panel('Assignments','',target));target.append(empty('Search an employee or order.'));
 }
}
function feedback(){
 if(student){root.append(panel('Share your feedback','Tell us about your learning experience using English letters and spaces (up to 255 characters).',el('div',{class:'compact-form'},form([{name:'feedback',label:'Your feedback',rule:'text',type:'textarea',maxLength:255}],async(v,f)=>{await request('/student/feedback',{method:'POST',body:v});f.reset();},{label:'Send feedback',success:'Your feedback has been submitted.'}))));return;}
 const target=el('div'),count=el('div');let refresh;
 const render=rows=>table([['Student','username'],['Email','userEmail'],['Feedback','feedback'],['Submitted',r=>date(r.submittedAt)],['Status',r=>pill(r.status)]],rows,r=>btn(String(r.status).toLowerCase()==='read'?'Mark unread':'Mark read',()=>actionDialog('Change feedback status','Update read status for this feedback?',()=>request('/admin/feedback/'+encodeURIComponent(r.id)+'/status',{method:'PATCH',body:{status:String(r.status).toLowerCase()==='read'?'UNREAD':'READ'}}),refresh)));
 root.append(panel('Feedback inbox','Review submitted feedback.',el('div',{},count,form([{name:'status',label:'Filter status',options:FEEDBACK_STATUS,rule:'optionalChoice'}],async v=>{refresh=paged(target,'/admin/feedback',v,render);},{label:'Apply filter'})),[btn('Unread count',()=>load(count,()=>request('/admin/feedback/unread-count'),r=>el('p',{class:'metric-value'},r.count+' unread')))]),panel('Feedback records','',target));
 refresh=paged(target,'/admin/feedback',{},render);
}
function sales(){
 const target=el('div');let selected='total';
 const types={total:'Total employee sales',by:'Sales by employee',revenue:'Daily revenue',daily:'Daily course sales',courses:'Sales by course'};
 const endpoints={total:'/admin/sales/total',by:'/admin/sales/by-employee',revenue:'/admin/charts/daily-revenue',daily:'/admin/charts/daily-sales',courses:'/admin/charts/course-sales'};
 function bars(rows,key,value,currency){if(!rows?.length)return empty();const max=Math.max(1,...rows.map(r=>Math.max(0,Number(r[value])||0)));return el('div',{class:'chart-bars'},rows.map(r=>el('div',{class:'bar-row'},el('span',{},fmt(r[key])),el('div',{class:'bar-track'},el('div',{class:'bar-fill',style:'width:'+Math.max(0,Math.min(100,(Number(r[value])||0)/max*100))+'%'})),el('span',{class:'chart-value'},currency?money(r[value]):fmt(r[value])))));}
 const render=data=>selected==='total'?el('div',{},el('p',{},'Verified total sales attributed to employees'),el('p',{class:'metric-value'},money(data.totalSales))):selected==='by'?table([['Person','name'],['Email','email'],['Phone','phoneNumber'],['Sales',r=>money(r.sales)]],data):selected==='revenue'?el('div',{},bars(data,'date','revenue',true),table([['Date','date'],['Revenue',r=>money(r.revenue)]],data)):selected==='daily'?el('div',{},bars(data,'date','count',false),table([['Date','date'],['Sales','count']],data)):el('div',{},bars(data,'courseName','count',false),table([['Course','courseName'],['Sales','count']],data));
 root.append(panel('Sales reports','Load one report at a time to respect the API request limit.',form([{name:'type',label:'Report',options:types,rule:'choice',value:selected}],async v=>{selected=v.type;const current=selected;target.replaceChildren(loadText());try{const data=await request(endpoints[current]);if(selected===current)target.replaceChildren(render(data));}catch(e){if(selected===current)showError(target,e);throw e;}},{label:'Load report'})),panel('Report results','',target));target.append(empty('Select a report to load live analytics.'));
}
function profile(){
 const target=el('div');const render=admin?r=>el('div',{},el('p',{},r.message),alertBox('The backend exposes authentication status only for admins, not profile editing.','info')):a=>el('div',{},textDetails(a,accountFields),student?el('div',{class:'compact-form'},el('h3',{style:'margin-top:25px'},'Edit profile'),form(fieldSet.profile.map(f=>({...f,value:a[f.name]||''})),async v=>{const result=await request('/student/profile',{method:'PUT',body:v});target.replaceChildren(render(result));global.replaceChildren(alertBox('Profile updated.','success'));},{columns:2})):alertBox('Employee profile updates are handled by administrators.','info'));
 root.append(panel('Account details','Manage the details available for your role.',target,[btn('Refresh',()=>load(target,()=>request('/'+role.toLowerCase()+(admin?'/me':'/profile')),render))]));load(target,()=>request('/'+role.toLowerCase()+(admin?'/me':'/profile')),render);
}
const routes={overview,courses,students:()=>accounts('students'),employees:()=>accounts('employees'),inquiries,followups,orders,purchased,'employee-orders':employeeOrders,feedback,sales,profile};
function route(){let key=location.hash.slice(1)||'overview';if(!menu.some(m=>m[0]===key))key='overview';const item=menu.find(m=>m[0]===key);document.querySelector('#page-title').textContent=item[1];document.querySelector('#crumb').textContent=ROLE_LABEL[role];nav.querySelectorAll('a').forEach(a=>{const active=a.dataset.route===key;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});document.querySelector('#sidebar').classList.remove('open');document.querySelector('#menu-toggle').setAttribute('aria-expanded','false');root.replaceChildren();global.replaceChildren();routes[key]();window.scrollTo(0,0);}
window.addEventListener('hashchange',route);route();
