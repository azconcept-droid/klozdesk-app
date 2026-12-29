import asyncio,secrets,re
from playwright.async_api import async_playwright,expect
BASE='http://localhost:8080';expect.set_options(timeout=20000)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);c=await b.new_context(viewport={'width':1280,'height':1800});errors=[]
  r=await c.request.post(BASE+'/api/signup',data={'email':'today-'+secrets.token_hex(5)+'@example.com','password':secrets.token_urlsafe(18),'name':'QA Today'});assert r.status==200
  o=await c.new_page();o.on('pageerror',lambda x:errors.append(str(x)))
  await o.goto(BASE+'/app/index.html');await o.locator('#klozdesk-loader').wait_for(state='hidden');await o.get_by_role('heading',name='Today',exact=True).wait_for()
  try:
   await expect(o.get_by_role('heading',name='Get your workspace ready')).to_be_visible();await expect(o.get_by_text('0 of 5 done')).to_be_visible();print('check 1 ok: setup checklist on first run')
   await o.locator('.kd-setup').screenshot(path='/tmp/browser/today/setup.png')
   await o.get_by_role('button',name=re.compile('Add your first real deal')).click();await o.get_by_label('Company name').fill('Remind Ltd');await o.get_by_label('Site location').fill('Jos')
   await o.get_by_role('button',name=re.compile(r'Create deal$')).click();await o.get_by_role('heading',name='Remind Ltd',exact=True).wait_for()
   await o.get_by_role('button',name='Capture debrief',exact=True).click()
   await o.get_by_placeholder('What was discussed, what changed, and what happens next?').fill('Next action: Call buyer\nNext action due: 2026-01-05')
   await o.get_by_role('checkbox').check();await o.get_by_role('button',name='Capture debrief',exact=True).click();await o.get_by_role('heading',name='Review',exact=True).wait_for()
   for _ in range(2):
    async with o.expect_response(lambda x:'/api/workspace' in x.url and x.request.method=='PUT'): await o.locator('article.kd-review-item').first.get_by_role('button',name='Accept value').click()
   await o.get_by_role('heading',name='Nothing waiting for review').wait_for()
   await o.get_by_role('button',name='Open Today').click()
   await expect(o.get_by_text(re.compile('1 overdue'))).to_be_visible();await expect(o.get_by_text('3 of 5 done')).to_be_visible();print('check 2 ok: overdue reminder and progress')
   await o.screenshot(path='/tmp/browser/today/today.png')
   await o.get_by_role('button',name='Hide',exact=True).click();await expect(o.get_by_role('heading',name='Get your workspace ready')).to_have_count(0)
   await o.reload();await o.locator('#klozdesk-loader').wait_for(state='hidden');await o.get_by_role('heading',name='Today',exact=True).wait_for();await expect(o.get_by_role('heading',name='Get your workspace ready')).to_have_count(0);print('check 3 ok: hide persists')
   assert not errors,errors
  except Exception:
   print(await o.locator('body').aria_snapshot());raise
  await b.close()
asyncio.run(main())
