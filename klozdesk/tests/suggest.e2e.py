import asyncio,secrets,re
from playwright.async_api import async_playwright,expect
BASE='http://localhost:8080';expect.set_options(timeout=20000)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);c=await b.new_context(viewport={'width':1280,'height':1800});errors=[]
  r=await c.request.post(BASE+'/api/signup',data={'email':'ai-'+secrets.token_hex(5)+'@example.com','password':secrets.token_urlsafe(18),'name':'QA AI'});assert r.status==200
  o=await c.new_page();o.on('pageerror',lambda x:errors.append(str(x)))
  await o.goto(BASE+'/app/index.html');await o.locator('#klozdesk-loader').wait_for(state='hidden');await o.get_by_role('heading',name='Today',exact=True).wait_for()
  try:
   await o.get_by_role('button',name='New deal',exact=True).click();await o.get_by_label('Company name').fill('Suggest Foods');await o.get_by_label('Site location').fill('Aba')
   await o.get_by_role('button',name=re.compile(r'Create deal$')).click();await o.get_by_role('heading',name='Suggest Foods',exact=True).wait_for()
   await o.get_by_role('button',name='Capture debrief',exact=True).click()
   await o.get_by_placeholder('What was discussed, what changed, and what happens next?').fill('Met Chidi, the plant manager, today. They want a 400 kWp rooftop system for the factory. He said the approved budget is 30 million naira. Next step: we send the revised proposal by Friday 2026-12-11.')
   await o.get_by_role('button',name='Suggest fields with AI').click()
   await expect(o.locator('.kd-ai-note').first).to_be_visible(timeout=90000)
   print('check 1 ok: suggestions:',await o.locator('.kd-ai-note').all_inner_texts())
   await o.locator('.kd-diff').first.screenshot(path='/tmp/browser/suggest/fields.png')
   await o.get_by_role('checkbox').check();await o.get_by_role('button',name='Capture debrief',exact=True).click();await o.get_by_role('heading',name='Review',exact=True).wait_for()
   await expect(o.get_by_text(re.compile('Suggested by AI from the source text')).first).to_be_visible();print('check 2 ok: review marks AI origin')
   await o.locator('article.kd-review-item').first.screenshot(path='/tmp/browser/suggest/review.png')
   assert not errors,errors
  except Exception:
   print(await o.locator('body').aria_snapshot());raise
  await b.close()
asyncio.run(main())
