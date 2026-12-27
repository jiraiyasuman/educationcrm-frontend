from playwright.sync_api import sync_playwright
import json, datetime, re, os
origin='http://127.0.0.1:5500'
calls=[]; errors=[]
role='STUDENT'
course={'id':'1','name':'Core Java','description':'Programming fundamentals and object-oriented concepts.','originalPrice':'1999','discountedPrice':'1499','updatedOn':'2026-12-25','imageUrl':'/uploads/corejava.jpg'}
account={'id':'2','name':'Sample Account','email':'test@example.com','phoneno':'9876543210','city':'Kolkata','role':'STUDENT','banned':False}
def paged(rows):return {'content':rows,'page':0,'size':12,'totalElements':len(rows),'totalPages':1 if rows else 0}
def mock(route):
 url=route.request.url; method=route.request.method; calls.append((method,url))
 headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization,Content-Type,Accept','Access-Control-Allow-Methods':'GET,POST,PUT,PATCH,DELETE,OPTIONS'}
 if method=='OPTIONS':route.fulfill(status=204,headers=headers);return
 path=url.split('/api/v1',1)[-1].split('?')[0]
 if path.endswith('/login'):
  r=path.split('/')[1].upper()
  data={'role':r,'accessToken':'test-token','expiresIn':900,'expiresAt':(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(minutes=15)).isoformat()}
 elif path.endswith('/register'):
  r=path.split('/')[1].upper()
  if r in ['ADMIN','EMPLOYEE']:
   payload=route.request.post_data_json
   assert set(payload)=={'name','email','phoneno','city'},payload
  data={'role':r,'name':'Sample Account','email':'member@example.com','emailSent':r=='EMPLOYEE'}
 elif path.endswith('/forgot-password'):data={'message':'If the account exists, password reset instructions will be sent.'}
 elif path.endswith('/reset-password'):data={'message':'Password updated'}
 elif path.endswith('/logout'):route.fulfill(status=204,headers=headers);return
 elif path=='/student/payments/checkout':
  assert route.request.post_data_json=={'courseId':'1'}
  data={'checkoutId':'test-checkout','status':'PENDING','keyId':'rzp_test_stub','orderId':'order_test_stub','amount':149900,'currency':'INR','courseName':'Core Java'}
 elif path=='/student/payments/verify':
  assert route.request.post_data_json=={'checkoutId':'test-checkout','razorpayOrderId':'order_test_stub','razorpayPaymentId':'pay_test_stub','razorpaySignature':'test-signature'}
  data={'checkoutId':'test-checkout','status':'CONFIRMED'}
 elif path=='/courses/names':data=['Core Java','Spring Boot']
 elif path=='/courses/detail':data=course
 elif path=='/courses':data=paged([course]) if method=='GET' else course
 elif path in ['/admin/employees','/admin/students']:data=paged([account])
 elif path.endswith('/profile') or path.endswith('/detail'):data=account
 elif path=='/admin/me':data={'message':'Authenticated as ADMIN:test'}
 elif path=='/inquiries':data=paged([]) if method=='GET' else {}
 elif path.endswith('/purchased-courses'):data=[{'courseName':'Core Java','description':course['description'],'imageUrl':course['imageUrl'],'purchasedAt':'2026-12-01','updatedOn':'2026-12-02'}]
 elif path=='/student/orders' or path=='/admin/orders' or path=='/admin/feedback':data=paged([])
 elif path.endswith('/sales/total'):data={'totalSales':4500}
 else:data=[]
 route.fulfill(status=200,headers={**headers,'Content-Type':'application/json'},body=json.dumps(data))
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,args=['--no-sandbox'],**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
 page=b.new_page(viewport={'width':1440,'height':1000})
 page.on('pageerror',lambda e:errors.append(str(e)))
 def intercept(r):
  if r.request.url=='https://checkout.razorpay.com/v1/checkout.js':
   r.fulfill(status=200,content_type='application/javascript',body="window.Razorpay=class {constructor(o){this.o=o;} on(){} open(){this.o.handler({razorpay_order_id:'order_test_stub',razorpay_payment_id:'pay_test_stub',razorpay_signature:'test-signature'});}};")
   return
  return mock(r) if '/api/v1/' in r.request.url and 'educationcrm-backend-production.up.railway.app' in r.request.url else r.fulfill(status=404,body='') if 'educationcrm-backend-production.up.railway.app/uploads/' in r.request.url else r.abort() if r.request.url.startswith('https://') else r.continue_()
 page.route('**/*',intercept)
 page.goto(origin);page.screenshot(path='/tmp/crm-home.png')
 for r in ['ADMIN','EMPLOYEE','STUDENT']:
  page.goto(origin+'/templates/login.html?role='+r.lower());page.locator('input[name=email]').fill('test@example.com');page.locator('input[name=password]').fill('sample-password');page.locator('button[type=submit]').click();page.wait_for_url('**/templates/'+r.lower()+'-dashboard.html')
  page.wait_for_selector('.quick-card');
  if r=='ADMIN':page.screenshot(path='/tmp/crm-dashboard.png')
  links=page.locator('#sidebar-nav a').evaluate_all('(a)=>a.map(x=>x.getAttribute("href"))')
  for link in links:
   page.locator('#sidebar-nav a[href="'+link+'"]').click()
   page.wait_for_timeout(150)
   assert page.locator('#content').inner_text().strip(),link
  if r=='ADMIN':
   page.locator('#sidebar-nav a[href="#employees"]').click()
   for kind in ['employee','admin']:
    page.get_by_text('Add '+kind,exact=True).click()
    assert page.locator('dialog input[name=password]').count()==0
    page.locator('dialog input[name=name]').fill('Test Member')
    page.locator('dialog input[name=email]').fill('member@example.com')
    page.locator('dialog input[name=phoneno]').fill('9876543210')
    page.locator('dialog input[name=city]').fill('Kolkata')
    page.locator('dialog button[type=submit]').click()
    page.wait_for_selector('#global-message .app-alert')
    if kind=='employee':
     assert 'Onboarding email sent' in page.locator('#global-message').inner_text()
    else:
     page.wait_for_function("document.querySelector('#global-message').innerText.includes('not confirmed')")
   page.locator('#sidebar-nav a[href="#courses"]').click();page.wait_for_selector('.course-card');page.get_by_text('Add course',exact=True).click();page.locator('dialog input[name=name]').fill('Test');page.locator('dialog button[type=submit]').click();assert page.locator('.is-invalid').count()>0;page.locator('dialog').get_by_text('Close',exact=True).click()
  if r=='EMPLOYEE':
   page.locator('#sidebar-nav a[href="#inquiries"]').click();page.get_by_text('New inquiry',exact=True).click();page.wait_for_selector('dialog select[name=interestedCourse]');assert page.locator('dialog select[name=interestedCourse] option').count()==3;page.locator('dialog').get_by_text('Close',exact=True).click()
  if r=='STUDENT':
   page.locator('#sidebar-nav a[href="#courses"]').click()
   page.get_by_role('button',name='Buy / resume payment').click()
   page.get_by_role('button',name='Continue to Razorpay').click()
   page.wait_for_function("document.querySelector('#global-message').innerText.includes('Course purchased')")
   assert any('/student/payments/verify' in url for _,url in calls)
  page.locator('#logout').click();page.wait_for_url('**/templates/login.html?role='+r.lower())
 page.goto(origin+'/templates/reset-password.html#role=student&token='+'a'*43);page.locator('input[name=password]').fill('sample-password');page.locator('button[type=submit]').click();page.wait_for_selector('.success');assert '#' not in page.url
 page.goto(origin+'/templates/register.html');page.locator('input[name=name]').fill('Test Student');page.locator('input[name=email]').fill('test@example.com');page.locator('input[name=phoneno]').fill('9876543210');page.locator('input[name=password]').fill('sample-password');page.locator('button[type=submit]').click();page.wait_for_selector('.success')
 page.goto(origin+'/templates/forgot-password.html?role=employee');page.locator('input[name=email]').fill('test@example.com');page.locator('button[type=submit]').click();page.wait_for_selector('.success')
 page.set_viewport_size({'width':390,'height':844});page.goto(origin);page.screenshot(path='/tmp/crm-mobile.png');assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 b.close()
 assert not errors,errors
 print('PASS: role login/logout, all dashboard routes, add-course validation, inquiry course-name select, reset fragment, registration, forgot-password, mobile no horizontal overflow, mocked student Razorpay checkout and verification; API calls:',len(calls))
