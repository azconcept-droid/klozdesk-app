import asyncio,secrets,re
from playwright.async_api import async_playwright,expect
BASE='http://localhost:8080';expect.set_options(timeout=20000)
async def api(ctx,path,method='GET',data=None):
 r=await ctx.request.fetch(BASE+path,method=method,**({'data':data} if data is not None else {}));return r.status,await r.json()
async def nav(page,name): await page.get_by_role('button',name=re.compile(name+r'(\s*\d+)?$')).first.click()
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);pages=[];ctxs=[];emails=[];errors=[]
  for n in ['Owner','Rep']:
   c=await b.new_context(viewport={'width':1280,'height':1800});e='roles-'+secrets.token_hex(5)+'@example.com';emails.append(e);ctxs.append(c)
   s,_=await api(c,'/api/signup','POST',{'email':e,'password':secrets.token_urlsafe(18),'name':'QA '+n});assert s==200,s
   pg=await c.new_page();pg.on('pageerror',lambda x:errors.append(str(x)));pages.append(pg)
   await pg.goto(BASE+'/app/index.html');await pg.locator('#klozdesk-loader').wait_for(state='hidden');await pg.get_by_role('heading',name='Today',exact=True).wait_for()
  o,r=pages;oc,rc=ctxs
  try:
   _,own=await api(oc,'/api/workspace');wid=own['workspaceId']
   s,inv=await api(oc,'/api/team','POST',{'action':'invite','workspaceId':wid,'email':emails[1],'role':'rep'});assert s==200
   assert (await api(rc,'/api/team','POST',{'action':'accept','code':inv['code']}))[0]==200
   await o.get_by_role('button',name='New deal',exact=True).click();await o.get_by_label('Company name').fill('Rules Plant');await o.get_by_label('Site location').fill('Lekki')
   await o.get_by_role('button',name=re.compile(r'Create deal$')).click();await o.get_by_role('heading',name='Rules Plant',exact=True).wait_for()
   await o.get_by_role('button',name='Capture debrief',exact=True).click()
   await o.get_by_placeholder('What was discussed, what changed, and what happens next?').fill('Amount: 90000000\nNext action: Call buyer')
   await o.get_by_role('checkbox').check();await o.get_by_role('button',name='Capture debrief',exact=True).click();await o.get_by_role('heading',name='Review',exact=True).wait_for()
   await r.goto(BASE+'/app/index.html?workspace='+wid);await r.locator('#klozdesk-loader').wait_for(state='hidden');await nav(r,'Money & Team');await expect(r.get_by_label('Active workspace')).to_have_value(wid)
   await nav(r,'Review')
   amount=r.locator('article.kd-review-item').filter(has=r.get_by_role('heading',name='amount',exact=True));nxt=r.locator('article.kd-review-item').filter(has=r.get_by_role('heading',name='next action',exact=True))
   await expect(amount.get_by_text('Needs sign-off')).to_be_visible();await expect(amount.get_by_role('button',name='Accept value')).to_be_disabled()
   await expect(nxt.get_by_role('button',name='Accept value')).to_be_enabled();print('check 1 ok: rep blocked on large amount, allowed on next action')
   await amount.screenshot(path='/tmp/browser/roles/rep-amount.png')
   async with r.expect_response(lambda x:'/api/workspace' in x.url and x.request.method=='PUT') as sv: await nxt.get_by_role('button',name='Accept value').click()
   assert (await sv.value).status==200;print('check 2 ok: rep approved next action')
   _,cur=await api(rc,'/api/workspace?workspaceId='+wid)
   prop=[x for x in cur['proposals'] if x['field']=='amount'][0]
   data={k:cur[k] for k in ['captures','proposals','reviewedFields','reviewHistory','workspaceDeals','fieldDefs']}
   data['proposals']=[{**x,'status':'accepted'} if x['id']==prop['id'] else x for x in data['proposals']]
   data['reviewedFields']={**data['reviewedFields'],prop['dealId']+':amount':'90000000'}
   data['reviewHistory']=[{**prop,'id':prop['id'],'decision':'accepted','value':'90000000','actor':'x','when':'now'}]+data['reviewHistory']
   s,body=await api(rc,'/api/workspace','PUT',{'workspaceId':wid,'revision':cur['revision'],'data':data});assert s==403,(s,body);print('check 3 ok: server refused rep approval:',body['error'])
   d2={**{k:cur[k] for k in ['captures','proposals','reviewedFields','reviewHistory','workspaceDeals','fieldDefs']},'policy':{'signoffAmount':1}}
   assert (await api(rc,'/api/workspace','PUT',{'workspaceId':wid,'revision':cur['revision'],'data':d2}))[0]==403;print('check 4 ok: rep cannot change rules')
   await o.get_by_role('button',name='Refresh',exact=True).click();await expect(o.locator('article.kd-review-item')).to_have_count(1)
   oa=o.locator('article.kd-review-item').filter(has=o.get_by_role('heading',name='amount',exact=True))
   async with o.expect_response(lambda x:'/api/workspace' in x.url and x.request.method=='PUT') as sv: await oa.get_by_role('button',name='Accept value').click()
   v=await sv.value;assert v.status==200,(v.status,await v.text());print('check 5 ok: owner signed off')
   await nav(o,'Settings');await o.get_by_role('button',name=re.compile('Approval rules')).first.click()
   await o.get_by_label('Sign-off amount').fill('100000000');await o.get_by_role('button',name='Save amount').click();await expect(o.get_by_text('₦100',exact=False).first).to_be_visible()
   await o.screenshot(path='/tmp/browser/roles/settings.png');print('check 6 ok: sign-off amount saved')
   assert not errors,errors
  except Exception:
   print(await r.locator('body').aria_snapshot());raise
  await b.close()
asyncio.run(main())
