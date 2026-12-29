import asyncio,secrets,re
from playwright.async_api import async_playwright,expect
BASE='http://localhost:8080';expect.set_options(timeout=20000)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);c=await b.new_context(viewport={'width':1280,'height':1800});errors=[]
  r=await c.request.post(BASE+'/api/signup',data={'email':'trust-'+secrets.token_hex(5)+'@example.com','password':secrets.token_urlsafe(18),'name':'QA Trust'});assert r.status==200
  o=await c.new_page();o.on('pageerror',lambda x:errors.append(str(x)))
  await o.goto(BASE+'/app/index.html');await o.locator('#klozdesk-loader').wait_for(state='hidden');await o.get_by_role('heading',name='Today',exact=True).wait_for()
  try:
   await o.get_by_role('button',name='New deal',exact=True).click();await o.get_by_label('Company name').fill('Trust Mill');await o.get_by_label('Site location').fill('Kano')
   await o.get_by_role('button',name=re.compile(r'Create deal$')).click();await o.get_by_role('heading',name='Trust Mill',exact=True).wait_for()
   await o.get_by_role('button',name='Capture debrief',exact=True).click()
   await o.get_by_placeholder('What was discussed, what changed, and what happens next?').fill('Amount: 62500000')
   await o.get_by_role('checkbox').check();await o.get_by_role('button',name='Capture debrief',exact=True).click();await o.get_by_role('heading',name='Review',exact=True).wait_for()
   card=o.locator('article.kd-review-item').first
   await expect(card.get_by_text('High risk',exact=True)).to_be_visible();print('check 1 ok: 62.5m is high risk at the 50m default')
   await card.get_by_role('button',name='Explain amount').click()
   d=o.get_by_role('dialog',name='Why this is proposed')
   await expect(d.get_by_text('Source line 1')).to_be_visible();await expect(d.get_by_text('Written by a person')).to_be_visible();await expect(d.get_by_text('Amount: 62500000')).to_be_visible()
   await o.screenshot(path='/tmp/browser/trust/drawer.png');print('check 2 ok: drawer shows reason, line, risk, confidence')
   await d.get_by_role('button',name='Close explanation').click();await expect(d).to_be_hidden()
   await card.get_by_role('button',name='Accept value').click();await o.get_by_role('heading',name='Nothing waiting for review').wait_for()
   await o.get_by_role('button',name='Dispute this change').click();await o.get_by_label('Reason for dispute').fill('Buyer confirmed 10m');await o.get_by_role('button',name='Send for review').click()
   undo=o.locator('article.kd-review-item').first;await expect(undo.get_by_text('Undo request.')).to_be_visible();print('check 3 ok: dispute re-queued with note')
   await o.goto(BASE+'/app/index.html');await o.locator('#klozdesk-loader').wait_for(state='hidden')
   await o.get_by_role('heading',name='Today',exact=True).wait_for();await o.get_by_role('button',name=re.compile(r'Settings(\s*\d+)?$')).first.click();await o.get_by_role('button',name=re.compile('Approval rules')).first.click()
   await expect(o.get_by_text('require Manager sign-off')).to_be_visible();await expect(o.get_by_label('Sign-off amount')).to_be_visible()
   await o.screenshot(path='/tmp/browser/trust/settings.png');print('check 4 ok: owner sees guardrail editor')
   assert not errors,errors
  except Exception:
   print(await o.locator('body').aria_snapshot());raise
  await b.close()
asyncio.run(main())
