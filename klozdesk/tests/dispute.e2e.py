import asyncio,secrets,re
from playwright.async_api import async_playwright,expect
BASE='http://localhost:8080';expect.set_options(timeout=20000)
async def nav(page,name): await page.get_by_role('button',name=re.compile(name+r'(\s*\d+)?$')).first.click()
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);c=await b.new_context(viewport={'width':1280,'height':1800});errors=[]
  r=await c.request.post(BASE+'/api/signup',data={'email':'dsp-'+secrets.token_hex(5)+'@example.com','password':secrets.token_urlsafe(18),'name':'QA Disputes'});assert r.status==200
  o=await c.new_page();o.on('pageerror',lambda x:errors.append(str(x)))
  await o.goto(BASE+'/app/index.html');await o.locator('#klozdesk-loader').wait_for(state='hidden');await o.get_by_role('heading',name='Today',exact=True).wait_for()
  try:
   await o.get_by_role('button',name='New deal',exact=True).click();await o.get_by_label('Company name').fill('Dispute Mill');await o.get_by_label('Site location').fill('Kano')
   await o.get_by_role('button',name=re.compile(r'Create deal$')).click();await o.get_by_role('heading',name='Dispute Mill',exact=True).wait_for()
   await o.get_by_role('button',name='Capture debrief',exact=True).click()
   await o.get_by_placeholder('What was discussed, what changed, and what happens next?').fill('Amount: 12500000')
   await o.get_by_role('checkbox').check();await o.get_by_role('button',name='Capture debrief',exact=True).click();await o.get_by_role('heading',name='Review',exact=True).wait_for()
   card=o.locator('article.kd-review-item').first
   await expect(card.get_by_text('Written in line 1 of the debrief.')).to_be_visible();await card.screenshot(path='/tmp/browser/dispute/why.png');print('check 1 ok: why panel')
   await card.get_by_role('button',name='Accept value').click();await o.get_by_role('heading',name='Nothing waiting for review').wait_for()
   await o.get_by_role('button',name='Dispute this change').click();await o.get_by_label('Reason for dispute').fill('Buyer confirmed 10m on the call')
   await o.get_by_role('button',name='Send for review').click()
   undo=o.locator('article.kd-review-item').first
   await expect(undo.get_by_text('Undo request.')).to_be_visible();await expect(undo.get_by_text('Buyer confirmed 10m on the call').first).to_be_visible();print('check 2 ok: dispute became undo proposal')
   await undo.screenshot(path='/tmp/browser/dispute/undo.png')
   await undo.get_by_role('button',name='Accept value').click();await o.get_by_role('heading',name='Nothing waiting for review').wait_for()
   await expect(o.get_by_text('amount · undone after dispute')).to_be_visible();print('check 3 ok: history shows undo')
   await nav(o,'Deals');await o.get_by_role('button',name=re.compile('Dispute Mill')).first.click();await o.get_by_role('heading',name='Dispute Mill',exact=True).wait_for()
   await o.reload();await o.locator('#klozdesk-loader').wait_for(state='hidden');await nav(o,'Review');await expect(o.get_by_text('amount · undone after dispute')).to_be_visible();print('check 4 ok: persisted after reload')
   assert not errors,errors
  except Exception:
   print(await o.locator('body').aria_snapshot());raise
  await b.close()
asyncio.run(main())
