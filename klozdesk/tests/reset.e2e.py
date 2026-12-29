import asyncio,re
from playwright.async_api import async_playwright,expect
BASE='http://localhost:8080';expect.set_options(timeout=20000)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);c=await b.new_context(viewport={'width':1280,'height':1800});errors=[]
  o=await c.new_page();o.on('pageerror',lambda x:errors.append(str(x)))
  try:
   await o.goto(BASE+'/app/index.html');await o.locator('#klozdesk-loader').wait_for(state='hidden')
   await o.get_by_role('button',name='Forgot?').click();await expect(o.get_by_text('Reset your password')).to_be_visible()
   await expect(o.get_by_label('Password',exact=True)).to_have_count(0)
   await o.get_by_label('Work email').fill('nobody-reset-check@example.com');await o.get_by_role('button',name='Send reset link').click()
   await expect(o.get_by_role('status').filter(has_text='If an account exists')).to_be_visible();print('check 1 ok: reset request accepted')
   await o.screenshot(path='/tmp/browser/reset/forgot.png')
   await o.goto(BASE+'/app/index.html#access_token=bad&refresh_token=bad&type=recovery');await o.locator('#klozdesk-loader').wait_for(state='hidden')
   await expect(o.get_by_text('Choose a new password')).to_be_visible();await o.wait_for_function('!location.hash');print('check 2 ok: recovery link opens new-password screen, tokens removed from address')
   await o.get_by_label('Password',exact=True).fill('short');await o.get_by_role('button',name='Save new password').click();await expect(o.get_by_role('alert')).to_contain_text('at least 8')
   await o.get_by_label('Password',exact=True).fill('a-long-enough-pass-9');await o.get_by_role('button',name='Save new password').click();await expect(o.get_by_role('alert')).to_contain_text('expired');print('check 3 ok: invalid link rejected')
   assert not errors,errors
  except Exception:
   print(await o.locator('body').aria_snapshot());raise
  await b.close()
asyncio.run(main())
