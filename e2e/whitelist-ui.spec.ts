import {test,expect} from '@playwright/test';
import {ADMIN,runId} from './support/api';
import { confirmWith, signIn } from './support/ui';

test('admin opens the default whitelist, adds Gmail, searches, revokes and restores',async({page})=>{
  const problems:string[]=[];
  page.on('console',message=>{if(message.type()==='error')problems.push(message.text());});
  page.on('pageerror',error=>problems.push(error.message));
  await signIn(page,ADMIN.username,ADMIN.password);
  await page.getByRole('button',{name:'Người dùng',exact:true}).click();
  // The provision form opens in a modal from the "Cấp tài khoản" button.
  await page.getByRole('button',{name:'Cấp tài khoản',exact:true}).click();
  const provision=page.getByRole('dialog',{name:'Cấp tài khoản hệ thống'});
  const username=provision.getByRole('textbox',{name:/^Tài khoản/});
  await expect(username).toBeVisible();
  expect(await username.evaluate((input:HTMLInputElement)=>new RegExp(input.pattern,'v').test('writer-one'))).toBe(true);
  await provision.getByRole('button',{name:'Đóng',exact:true}).click();
  await expect(provision).toBeHidden();
  const listed=page.waitForResponse(r=>r.url().includes('/admin/google-whitelist?')&&r.request().method()==='GET');
  await page.getByRole('button',{name:'Gmail được phép',exact:true}).click();
  expect((await listed).status()).toBe(200);
  const gmail=`whitelist-ui-${runId()}@gmail.com`;
  await page.getByRole('textbox',{name:'Gmail được phép'}).fill(gmail);
  await page.getByRole('button',{name:'Thêm Gmail',exact:true}).click();
  await expect(page.getByText(`Đã thêm "${gmail}".`)).toBeVisible();
  await page.getByLabel('Tìm Gmail').fill(gmail);
  await page.getByRole('button',{name:'Tìm',exact:true}).click();
  const row=page.getByRole('row').filter({hasText:gmail});
  await expect(row).toContainText('Chưa đăng nhập');
  await row.getByRole('button',{name:'Thu hồi',exact:true}).click();
  await confirmWith(page,'Thu hồi');
  await expect(row).toContainText('Đã thu hồi');
  await row.getByRole('button',{name:'Khôi phục',exact:true}).click();
  await expect(row).toContainText('Chưa đăng nhập');
  await row.getByRole('button',{name:'Thu hồi',exact:true}).click();
  await confirmWith(page,'Thu hồi');
  await expect(row).toContainText('Đã thu hồi');
  expect(problems.filter(message=>/pattern|regular expression|status of 500/i.test(message))).toEqual([]);
});
