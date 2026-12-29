import asyncio,secrets,re
from pathlib import Path
from playwright.async_api import async_playwright,expect
Path('/tmp/browser/sharing').mkdir(parents=True,exist_ok=True)
BASE='http://localhost:8080'
async def api(ctx,path,method='GET',data=None):
 r=await ctx.request.fetch(BASE+path,method=method,**({'data':data} if data is not None else {}));return r.status,await r.json()
async def nav(page,name):
 await page.get_by_role('button',name=re.compile(name+r'(\s*\d+)?$')).first.click()
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);contexts=[];pages=[];emails=[];errors=[]
  for name in ['Owner','Member','Outsider']:
   ctx=await b.new_context();email='share-'+secrets.token_hex(6)+'@example.com';emails.append(email);contexts.append(ctx)
   status,_=await api(ctx,'/api/signup','POST',{'email':email,'password':secrets.token_urlsafe(20),'name':'QA '+name});assert status==200
   page=await ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));pages.append(page)
   await page.goto(BASE+'/app/index.html');await page.locator('#klozdesk-loader').wait_for(state='hidden');await page.get_by_role('heading',name='Today',exact=True).wait_for()
  owner,member,outsider=pages;oc,mc,xc=contexts
  status,own=await api(oc,'/api/workspace');assert status==200;wid=own['workspaceId']
  assert (await api(xc,'/api/workspace?workspaceId='+wid))[0]==403
  await nav(owner,'Money & Team');await owner.get_by_label('Member email').fill(emails[1]);await owner.get_by_label('Member role').select_option('manager');await owner.get_by_role('button',name='Create invitation',exact=True).click();await owner.get_by_label('Private invitation code').wait_for();code=await owner.get_by_label('Private invitation code').input_value();assert len(code)==64
  assert (await api(xc,'/api/team','POST',{'action':'accept','code':code}))[0]==400
  await nav(member,'Money & Team');await member.get_by_label('Invitation code',exact=True).fill(code);await member.get_by_role('button',name='Accept invitation',exact=True).click();await expect(member.get_by_label('Active workspace').locator('option')).to_have_count(2)
  await member.get_by_label('Active workspace').select_option(wid);await member.get_by_role('heading',name='Today',exact=True).wait_for();await expect(member.get_by_label('Active workspace')).to_have_value(wid)
  assert (await api(mc,'/api/team','POST',{'action':'accept','code':code}))[0]==400
  assert (await api(mc,'/api/team','POST',{'action':'invite','workspaceId':wid,'email':emails[2],'role':'rep'}))[0]==403
  await nav(owner,'Today');await owner.get_by_role('button',name='New deal',exact=True).click()
  await owner.get_by_label('Company name').fill('Shared Solar Factory');await owner.get_by_label('Site location').fill('Ikeja')
  await owner.get_by_role('button',name=re.compile(r'Create deal$')).click();await owner.get_by_role('heading',name='Shared Solar Factory',exact=True).wait_for()
  await owner.get_by_role('button',name='Capture debrief',exact=True).click()
  await owner.get_by_placeholder('What was discussed, what changed, and what happens next?').fill('Amount: 12500000\nNext action: Book shared roof survey')
  await owner.get_by_role('checkbox').check();await owner.get_by_role('button',name='Capture debrief',exact=True).click();await owner.get_by_role('heading',name='Review',exact=True).wait_for()
  await expect(member.get_by_role('button',name=re.compile('Review')).first).to_contain_text('2',timeout=22000);await nav(member,'Review');await expect(member.get_by_role('button',name='Accept value',exact=False)).to_have_count(2)
  async with member.expect_response(lambda response: '/api/workspace' in response.url and response.request.method=='PUT') as saved:
   await member.get_by_role('button',name='Accept value',exact=False).first.click()
  assert (await saved.value).status==200
  await expect(member.get_by_role('button',name='Accept value',exact=False)).to_have_count(1)
  async with member.expect_response(lambda response: '/api/workspace' in response.url and response.request.method=='PUT') as saved:
   await member.get_by_role('button',name='Accept value',exact=False).first.click()
  assert (await saved.value).status==200
  await member.get_by_role('heading',name='Nothing waiting for review',exact=True).wait_for()
  await owner.get_by_role('button',name='Refresh',exact=True).click();await owner.get_by_role('heading',name='Nothing waiting for review',exact=True).wait_for(timeout=22000)
  await nav(owner,'Today');await expect(owner.get_by_role('button',name=re.compile('Book shared roof survey'))).to_be_visible();await owner.get_by_role('button',name=re.compile('Book shared roof survey')).click();await owner.get_by_role('heading',name='Shared Solar Factory',exact=True).wait_for();await expect(owner.get_by_text(emails[1],exact=False).first).to_be_visible()
  await owner.screenshot(path='/tmp/browser/sharing/shared-deal.png')
  await member.reload();await member.locator('#klozdesk-loader').wait_for(state='hidden');await expect(member.get_by_label('Active workspace')).to_have_value(wid)
  _,current=await api(oc,'/api/workspace?workspaceId='+wid);assert current['reviewedFields'];assert all(event['actor']==emails[1] and event['actorId']==current['reviewHistory'][0]['actorId'] for event in current['reviewHistory'])
  clean={k:current[k] for k in ['captures','proposals','reviewedFields','reviewHistory','workspaceDeals']}
  stale=current['revision'];assert (await api(oc,'/api/workspace','PUT',{'workspaceId':wid,'revision':stale,'data':clean}))[0]==200
  assert (await api(mc,'/api/workspace','PUT',{'workspaceId':wid,'revision':stale,'data':clean}))[0]==409
  _,latest=await api(oc,'/api/workspace?workspaceId='+wid)
  corrupt={**clean,'reviewHistory':[]};assert (await api(mc,'/api/workspace','PUT',{'workspaceId':wid,'revision':latest['revision'],'data':corrupt}))[0]==400
  assert (await api(xc,'/api/workspace','PUT',{'workspaceId':wid,'revision':latest['revision'],'data':clean}))[0]==403
  await nav(owner,'Money & Team');await owner.get_by_label('Private invitation code').evaluate('(el)=>el.style.visibility="hidden"');await owner.screenshot(path='/tmp/browser/sharing/team.png')
  # A revoked invitation cannot be used by its intended email.
  status,inv=await api(oc,'/api/team','POST',{'action':'invite','workspaceId':wid,'email':emails[2],'role':'finance'});assert status==200
  assert (await api(oc,'/api/team','POST',{'action':'revoke','workspaceId':wid,'invitationId':inv['result']['id']}))[0]==200
  assert (await api(xc,'/api/team','POST',{'action':'accept','code':inv['code']}))[0]==400
  # Capture drafts survive a shared refresh and cancelling a workspace switch.
  await nav(member,'Capture');await member.get_by_placeholder('What was discussed, what changed, and what happens next?').fill('Unsent site draft')
  await member.get_by_role('button',name='Refresh',exact=True).click();await expect(member.get_by_placeholder('What was discussed, what changed, and what happens next?')).to_have_value('Unsent site draft')
  member.on('dialog',lambda dialog:dialog.dismiss());_,mine=await api(mc,'/api/workspace');await member.get_by_label('Active workspace').select_option(mine['workspaceId']);await expect(member.get_by_label('Active workspace')).to_have_value(wid)
  # Owner revocation immediately blocks reads and writes.
  owner.once('dialog',lambda dialog:dialog.accept());await owner.get_by_role('button',name='Remove '+emails[1],exact=True).click();await expect(owner.get_by_role('button',name='Remove '+emails[1],exact=True)).to_have_count(0)
  assert (await api(mc,'/api/workspace?workspaceId='+wid))[0]==403
  assert (await api(mc,'/api/workspace','PUT',{'workspaceId':wid,'revision':latest['revision'],'data':clean}))[0]==403
  await member.get_by_role('button',name='Refresh',exact=True).click();await expect(member.get_by_text('Workspace access removed. Download any drafts, then return to your own workspace.',exact=True)).to_be_visible(timeout=22000)
  # Responsive team controls.
  await owner.set_viewport_size({'width':390,'height':844});await owner.reload();await owner.locator('#klozdesk-loader').wait_for(state='hidden');await owner.get_by_role('heading',name='Today',exact=True).wait_for()
  await owner.locator('button').filter(has=owner.locator('.hgi-menu-01')).click();await nav(owner,'Money & Team');await owner.get_by_role('heading',name='Money & Team',exact=True).wait_for()
  await owner.screenshot(path='/tmp/browser/sharing/mobile.png')
  assert await owner.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Mobile overflow'
  assert not errors,errors;print('PASS: shared deal capture/review/readback, email binding, single-use invite, owner-only management, outsider denial, stale-save conflict, history tampering, revoked invitation, draft retention, revoked access, mobile')
  await b.close()
asyncio.run(main())
