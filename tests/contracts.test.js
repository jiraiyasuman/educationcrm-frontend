import test from 'node:test';
import assert from 'node:assert/strict';
import {validEmail,passwordError,validate} from '../js/validation.js';
import {ROLE,INQUIRY_STATUS,FEEDBACK_STATUS,templateUrl,assetUrl,dashboardUrl,loginUrl} from '../js/config.js';
import {saveSession,getSession,clearSession,request,imageUrl} from '../js/api.js';
const storage=new Map();globalThis.sessionStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
test('Java-compatible form validation',()=>{assert(validEmail('student+crm@example.com'));assert(!validEmail('a..b@example.com'));assert(!validEmail('name@example'));assert.equal(passwordError('a'.repeat(12)),'');assert(passwordError('😀'.repeat(20)));assert(passwordError('12345678'));assert.equal(passwordError('12345678',false),'');assert.equal(validate('phone','9876543210'),'');assert(validate('phone','123'));assert.equal(validate('name','সুমন তালুকদার'),'');assert(validate('discount','300',{originalPrice:'200'}));assert.equal(Object.keys(INQUIRY_STATUS).length,5);assert.equal(FEEDBACK_STATUS.READ,'read');});
test('session expires and wrong role rejected',()=>{const s=saveSession({role:ROLE.STUDENT,accessToken:'test',expiresIn:900,expiresAt:new Date(Date.now()+900000).toISOString()},ROLE.STUDENT);assert.equal(getSession().role,ROLE.STUDENT);assert(s.expiresAt-Date.now()<=900000);assert.throws(()=>saveSession({role:ROLE.ADMIN,accessToken:'test',expiresIn:900,expiresAt:new Date(Date.now()+900000).toISOString()},ROLE.STUDENT));clearSession();assert.equal(getSession(),null);});
test('public login JSON, private bearer, query encoding, 401 clears session',async()=>{const calls=[];globalThis.fetch=async(url,options)=>{calls.push({url:String(url),options});return new Response(JSON.stringify({message:'ok'}),{status:200});};await request('/student/login',{method:'POST',body:{email:'test@example.com',password:'example-password'},publicRequest:true});assert(!calls[0].options.headers.Authorization);saveSession({role:'STUDENT',accessToken:'test-token',expiresIn:900,expiresAt:new Date(Date.now()+900000).toISOString()},'STUDENT');await request('/courses/detail',{query:{name:'Java & Spring'}});assert.equal(calls[1].options.headers.Authorization,'Bearer test-token');assert(calls[1].url.includes('Java+%26+Spring'));globalThis.fetch=async()=>new Response(JSON.stringify({message:'Expired'}),{status:401});await assert.rejects(request('/student/profile'));assert.equal(getSession(),null);});
test('image URL does not allow remote or script origins',()=>{assert.equal(imageUrl('javascript:alert(1)'),'');assert.equal(imageUrl('https://untrusted.invalid/a.png'),'');assert.equal(imageUrl('/uploads/a.png'),'https://educationcrm-backend-production.up.railway.app/uploads/a.png');});

test('template and asset URLs resolve independently of current page',()=>{assert(new URL(dashboardUrl('ADMIN')).pathname.endsWith('/templates/admin-dashboard.html'));assert(new URL(loginUrl('STUDENT')).pathname.endsWith('/templates/login.html'));assert.equal(new URL(loginUrl('STUDENT')).searchParams.get('role'),'student');assert(new URL(templateUrl('reset-password.html')).pathname.endsWith('/templates/reset-password.html'));assert(new URL(assetUrl('uploads/corejava.jpg')).pathname.endsWith('/assets/uploads/corejava.jpg'));assert(new URL(imageUrl('corejava.jpg')).pathname.endsWith('/assets/uploads/corejava.jpg'));});

test('staff provisioning uses no password field, while student registration keeps it', async()=>{
  const {fieldSet}=await import('../js/ui.js');
  assert.deepEqual(fieldSet.member.map(f=>f.name),['name','email','phoneno','city']);
  assert(fieldSet.register.some(f=>f.name==='password'));
});

test('admin provisioning sends only profile details; email status is preserved',async()=>{
  saveSession({role:ROLE.ADMIN,accessToken:'test-admin',expiresIn:900,expiresAt:new Date(Date.now()+900000).toISOString()},ROLE.ADMIN);
  const profile={name:'Test Member',email:'member@example.com',phoneno:'9876543210',city:'Kolkata'};
  for(const role of ['admin','employee']){
    globalThis.fetch=async(url,options)=>{
      assert(String(url).endsWith('/'+role+'/register'));
      assert.equal(options.headers.Authorization,'Bearer test-admin');
      assert.deepEqual(JSON.parse(options.body),profile);
      return new Response(JSON.stringify({email:profile.email,emailSent:role==='employee'}),{status:201});
    };
    const result=await request('/'+role+'/register',{method:'POST',body:profile,timeoutMs:60000});
    assert.equal(result.emailSent,role==='employee');
  }
  clearSession();
});

test('student payment requests contain course ID only and server verification values',async()=>{
  const {createCheckout,verifyCheckout,checkPayment,paymentNotice}=await import('../js/payments.js');
  saveSession({role:ROLE.STUDENT,accessToken:'student-token',expiresIn:900,expiresAt:new Date(Date.now()+900000).toISOString()},ROLE.STUDENT);
  const calls=[];
  globalThis.fetch=async(url,options)=>{
    calls.push({url:String(url),body:options.body?JSON.parse(options.body):null,headers:options.headers});
    return new Response(JSON.stringify({checkoutId:'checkout-id',status:'PENDING'}),{status:200});
  };
  await createCheckout('course-id');
  await verifyCheckout('checkout-id',{razorpay_order_id:'order_test',razorpay_payment_id:'pay_test',razorpay_signature:'sig'});
  await checkPayment('checkout-id');
  assert.deepEqual(calls[0].body,{courseId:'course-id'});
  assert.equal(calls[0].headers.Authorization,'Bearer student-token');
  assert.deepEqual(calls[1].body,{checkoutId:'checkout-id',razorpayOrderId:'order_test',razorpayPaymentId:'pay_test',razorpaySignature:'sig'});
  assert(calls[2].url.endsWith('/checkout-id/status'));
  assert.equal(paymentNotice({status:'CONFIRMED'}).kind,'success');
  assert.notEqual(paymentNotice({status:'PENDING'}).kind,'success');
  assert.notEqual(paymentNotice({status:'PROCESSING'}).kind,'success');
  assert.notEqual(paymentNotice({status:'REVIEW'}).kind,'success');
  clearSession();
});
