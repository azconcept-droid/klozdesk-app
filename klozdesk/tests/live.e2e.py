import asyncio,secrets,re,time
from playwright.async_api import async_playwright,expect
BASE='http://localhost:8080';expect.set_options(timeout=20000)
async def api(ctx,path,method='GET',data=None):
 r=await ctx.request.fetch(BASE+path,method=method,**({'data':data} if data is not None else {}));return r.status,await r.json()
async def nav(page,name): await page.get_by_role('button',name=re.compile(name+r'(\s*\d+)?$')).first.click()
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);pages=[];ctxs=[];emails=[];errors=[];wsmsgs=[]
  for n in ['Owner','Rep']:
   c=await b.new_context(viewport={'width':1280,'height':1800});e='live-'+secrets.token_hex(5)+'@example.com';emails.append(e);ctxs.append(c)
   s,_=await api(c,'/api/signup','POST',{'email':e,'password':secrets.token_urlsafe(18),'name':'QA '+n});assert s==200,s
   pg=await c.new_page();pg.on('pageerror',lambda x:errors.append(str(x)));pages.append(pg)
   await pg.goto(BASE+'/app/index.html');await pg.locator('#klozdesk-loader').wait_for(state='hidden');await pg.get_by_role('heading',name='Today',exact=True).wait_for()
  o,r=pages;oc,rc=ctxs
  try:
   _,own=await api(oc,'/api/workspace');wid=own['workspaceId']
   s,inv=await api(oc,'/api/team','POST',{'action':'invite','workspaceId':wid,'email':emails[1],'role':'rep'});assert s==200
   assert (await api(rc,'/api/team','POST',{'action':'accept','code':inv['code']}))[0]==200
   assert (await api(rc,'/api/realtime-token?workspaceId='+wid))[0]==200
   r.on('websocket',lambda ws: ws.on('framereceived',lambda f: wsmsgs.append(f if isinstance(f,str) else '')))
   await r.goto(BASE+'/app/index.html?workspace='+wid);await r.locator('#klozdesk-loader').wait_for(state='hidden');await r.get_by_role('heading',name='Today',exact=True).wait_for()
   await r.wait_for_function("1",timeout=1000)
   for _ in range(40):
    if any('"phx_reply"' in m and '"ok"' in m for m in wsmsgs): break
    await r.evaluate("new Promise(res=>setTimeout(res,250))")
   assert any('"phx_reply"' in m and '"ok"' in m for m in wsmsgs),wsmsgs[:3];print('check 1 ok: rep joined live channel')
   await o.get_by_role('button',name='New deal',exact=True).click();await o.get_by_label('Company name').fill('Live Cement');await o.get_by_label('Site location').fill('Ewekoro')
   await o.get_by_role('button',name=re.compile(r'Create deal$')).click();await o.get_by_role('heading',name='Live Cement',exact=True).wait_for()
   t=time.time()
   await expect(r.get_by_text('Shared workspace updated')).to_be_visible(timeout=6000);print('check 2 ok: rep updated in %.1fs without polling'%(time.time()-t))
   await nav(r,'Deals');await expect(r.get_by_role('button',name=re.compile('Live Cement')).first).to_be_visible()
   assert any('workspace_saved' in m for m in wsmsgs);print('check 3 ok: doorbell received')
   _,x=await api(oc,'/api/workspace');print('owner deal ids',[d['id'] for d in x['workspaceDeals']])
   assert not errors,errors
  except Exception:
   print(await r.locator('body').aria_snapshot());raise
  await b.close()
asyncio.run(main())
