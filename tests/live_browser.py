from pathlib import Path
from playwright.sync_api import sync_playwright
import os,subprocess,tempfile,secrets,base64,time,urllib.request
root=Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory() as tmp:
 env={**os.environ,'LEDGER_MODE':'LOCAL','API_PORT':'4302','API_HOST':'127.0.0.1','STORE_FILE':tmp+'/state.enc','STORE_KEY':base64.b64encode(secrets.token_bytes(32)).decode(),'DEMO_PASSWORD':'SyntheticBrowserTest!123','DATABASE_URL':''}
 server=subprocess.Popen(['node','apps/api/dist/index.js'],cwd=root,env=env,stdout=subprocess.DEVNULL)
 try:
  for i in range(80):
   try:
    urllib.request.urlopen('http://127.0.0.1:4302/health',timeout=1);break
   except: time.sleep(.1)
  with sync_playwright() as p:
   args={'headless':True}
   if os.environ.get('CHROMIUM_PATH'):args['executable_path']=os.environ['CHROMIUM_PATH']
   browser=p.chromium.launch(**args);page=browser.new_page(viewport={'width':1440,'height':900});errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto('http://127.0.0.1:4302/')
   def login(name):
    page.get_by_label('Workspace email').fill(name+'@trusthub.test');page.get_by_label('Password').fill(env['DEMO_PASSWORD']);page.get_by_role('button',name='Sign in').click();page.get_by_role('heading',name='TrustHub workspace').wait_for()
   def nav(name):page.get_by_role('navigation',name='Workspace').get_by_role('button',name=name,exact=True).click()
   def logout():page.get_by_role('button',name='Sign out').click();page.get_by_role('heading',name='Sign in').wait_for()
   login('customer')
   if os.environ.get('SCREENSHOT_PATH'):page.screenshot(path=os.environ['SCREENSHOT_PATH'],full_page=True)
   nav('Document vault');page.get_by_role('button',name='Add sample document').click();page.get_by_text('text/plain').wait_for()
   with page.expect_download() as download:
    page.get_by_role('button',name='Download',exact=True).click()
   assert download.value.suggested_filename.endswith('.txt')
   page.get_by_role('button',name='Retention',exact=True).click();page.get_by_label('Days (1 to 365)').fill('45');page.get_by_role('button',name='Save retention').click();page.locator('dialog').wait_for(state='hidden')
   page.get_by_role('button',name='Submit KYC application').click();page.get_by_text('SUBMITTED',exact=True).wait_for();logout()
   login('issuer');nav('KYC review');page.get_by_role('button',name='Approve synthetic KYC').click();page.get_by_text('APPROVED',exact=True).wait_for();logout()
   login('verifier');nav('Access requests');page.get_by_role('button',name='Submit request').click();page.get_by_text('PENDING',exact=True).wait_for();logout()
   login('customer');nav('Notifications');page.get_by_text('ISSUED',exact=True).wait_for();page.get_by_role('button',name='Mark read').click();page.get_by_text('Read',exact=True).wait_for();nav('Permissions');page.get_by_role('button',name='Review').click();page.get_by_role('button',name='Approve',exact=True).click();page.get_by_text('GRANTED',exact=True).wait_for();logout()
   login('verifier');nav('Verification');page.get_by_role('button',name='Challenge').click();page.get_by_alt_text('Synthetic challenge QR').wait_for();page.get_by_role('button',name='Close',exact=True).click();logout()
   login('customer');nav('Permissions');page.get_by_role('button',name='Sign presentation').click();page.get_by_role('button',name='Sign on this device').click();page.get_by_text('SIGNED',exact=True).wait_for();logout()
   login('verifier');nav('Verification');page.get_by_role('button',name='Challenge').click();page.get_by_alt_text('Synthetic challenge QR').wait_for();page.get_by_role('button',name='Redeem challenge').click();page.get_by_role('heading',name='Verified selective disclosure').wait_for();assert '"Age over 18": "Yes"' in page.locator('dialog').inner_text()
   page.get_by_role('button',name='Close',exact=True).last.click();page.get_by_text('EXHAUSTED',exact=True).wait_for()
   logout();login('admin');nav('Privacy policies');page.get_by_label('Age over 18').uncheck();page.get_by_role('button',name='Activate new version').click();page.get_by_text('Active version 2.',exact=False).wait_for();page.get_by_role('button',name='View policy history').click();page.get_by_role('heading',name='Privacy policy history').wait_for();assert '"version": 2' in page.locator('dialog').inner_text();page.get_by_role('button',name='Close',exact=True).last.click()
   assert not errors,errors
   page.set_viewport_size({'width':390,'height':844});nav('Administration');assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
   print('PASS: authenticated browser workflow: login, encrypted sample document download and retention, notifications, versioned privacy policy, issuer approval, customer consent, holder-device KB-JWT, challenge QR, selective disclosure, usage exhaustion, mobile layout.')
   browser.close()
 finally:
  server.terminate();server.wait()
