"""Run against npm start (PORT=5500) after npm run build.
Uses mock API responses and simulated missing backend upload files.
"""
import os, json, datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
origin='http://127.0.0.1:5500'
backend='https://educationcrm-backend-production.up.railway.app'
names=['advance java','Android','Core Java','DSA Java','python','Springboot and microservices','New course','Custom image']
files=['advancejava.jpg','android.png','corejava.jpg','arraycollections.jpg','python.png','springboot.jpg','banner.jpg','custom.png']
values=['http://localhost:8081/uploads/old-1.png',None,backend+'/uploads/missing-3.png','/uploads/missing-4.png','','https://old.example/uploads/missing.png','/uploads/missing-7.png','/uploads/custom.png']
courses=[dict(id=str(i+1),name=name,description='Course information',originalPrice='15000',discountedPrice='12000',imageUrl=values[i]) for i,name in enumerate(names)]
purchased=[dict(courseName=c['name'],description=c['description'],imageUrl=c['imageUrl'],purchasedAt='2026-12-26',updatedOn='2026-12-26') for c in courses]
remote_requests=[]
def route(r):
    url=r.request.url
    if url.startswith(backend+'/uploads/'):
        remote_requests.append(url)
        if url.endswith('/custom.png'):
            r.fulfill(status=200,content_type='image/png',body=(root/'assets/uploads/python.png').read_bytes())
        else:r.fulfill(status=404,body='not found')
    elif url.startswith(backend+'/api/v1/'):
        headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization,Content-Type,Accept','Access-Control-Allow-Methods':'GET,OPTIONS,POST'}
        if r.request.method=='OPTIONS':r.fulfill(status=204,headers=headers);return
        data=purchased if '/purchased-courses' in url else dict(content=courses,page=0,size=12,totalPages=1,totalElements=len(courses))
        r.fulfill(status=200,headers=headers,content_type='application/json',body=json.dumps(data))
    elif url.startswith(origin):r.continue_()
    else:r.abort()
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--no-sandbox'],**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
    for role in ['ADMIN','EMPLOYEE','STUDENT']:
        page=browser.new_page(viewport={'width':1440,'height':1000})
        page.route('**/*',route)
        page.add_init_script("sessionStorage.setItem('educationcrm.session.v1',JSON.stringify({role:"+json.dumps(role)+",accessToken:'mock-token',expiresAt:Date.now()+900000}));")
        def check():
            page.wait_for_selector('.course-card')
            assert page.locator('.course-card').count()==len(names)
            for i,file in enumerate(files):
                picture=page.locator('.course-card').nth(i).locator('img.course-image')
                picture.scroll_into_view_if_needed()
                page.wait_for_function("(arg)=>{const im=document.querySelectorAll('.course-card')[arg.i].querySelector('img');return im && im.complete && im.naturalWidth>0 && im.src.endsWith('/'+arg.file)}",arg={'i':i,'file':file})
            assert not page.locator('.placeholder-art').count()
        page.goto(origin+'/dist/templates/'+role.lower()+'-dashboard.html#courses')
        check()
        if role=='STUDENT':
            page.evaluate('scrollTo(0,0)')
            page.screenshot(path=str(root.parent/'student-images-preview.png'))
            page.locator('#sidebar-nav a[href="#purchased"]').click()
            check()
        page.close()
    browser.close()
assert backend+'/uploads/old-1.png' in remote_requests
assert backend+'/uploads/custom.png' in remote_requests
print('PASS: 8 course images across Admin, Employee, Student and My courses (32 rendered images); production upload retained; failed/missing/legacy URL fallbacks.')
