// End-to-end checks on an emulated iPhone 14: onboarding, encryption, lock/unlock, recovery code, Apple Pay tap, Ask Heipao.
const { chromium, devices } = require('playwright');
const serve = require('./serve.js');
let failed = 0;
const ok = (cond, name) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`); if (!cond) failed++; };
(async () => {
  const PORT = 8812, URL = `http://localhost:${PORT}/`;
  const srv = await serve(PORT);
  const b = await chromium.launch();
  const ctx = await b.newContext({...devices['iPhone 14']});
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() == 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errs.push(m.text()); });
  try {
    await p.goto(URL); await p.waitForSelector('#lname');
    ok(await p.isVisible('#lname'), 'first launch shows welcome');
    await p.fill('#lname', 'Tester'); await p.fill('#np1', 'secret123'); await p.fill('#np2', 'secret123'); await p.click('#lgo');
    await p.waitForSelector('#rok', {timeout: 20000});
    const code = (await p.textContent('#rc')).replace(/\s+/g, '').trim();
    ok(code.replace(/-/g, '').length == 24, 'recovery code has 24 characters');
    await p.click('#rok'); await p.waitForSelector('#fsave'); await p.click('#fsave');
    await p.waitForSelector('#spay'); await p.fill('#spay', '1500'); await p.click('#ssave'); await p.waitForTimeout(600);
    ok(await p.isVisible('#t-budget'), 'onboarding reaches the app');

    await p.click('#t-log'); await p.click('#fab'); await p.waitForSelector('#la');
    await p.fill('#la', '7.5'); await p.fill('#lt', 'Chicken rice ZZTEST'); await p.click('#lsave'); await p.waitForTimeout(3800);
    ok((await p.textContent('#logbody')).includes('ZZTEST'), 'entry is logged');

    await p.evaluate(() => { location.hash = '#add?amt=4.20&m=Kopi%20Corner'; }); await p.waitForTimeout(800);
    ok((await p.textContent('#logbody')).includes('Kopi Corner'), 'Apple Pay #add link is caught');

    await p.waitForTimeout(2000);
    const ls = await p.evaluate(() => JSON.stringify(localStorage));
    ok(!ls.includes('ZZTEST') && !ls.includes('Tester') && !ls.includes('Kopi'), 'no plaintext in storage');

    await p.reload(); await p.waitForSelector('#pwin');
    ok(await p.isVisible('#pwin'), 'reload shows lock screen');
    await p.fill('#pwin', 'wrong-one'); await p.click('#pwf button'); await p.waitForTimeout(1800);
    ok(/Wrong/.test(await p.textContent('#lkerr')), 'wrong password rejected');
    await p.fill('#pwin', 'secret123'); await p.click('#pwf button'); await p.waitForTimeout(2200);
    await p.click('#t-log');
    ok((await p.textContent('#logbody')).includes('ZZTEST'), 'password unlock restores data');

    await p.reload(); await p.waitForSelector('#userc'); await p.click('#userc');
    await p.fill('#pwin', code.toLowerCase()); await p.click('#pwf button');
    await p.waitForSelector('#cp1', {timeout: 8000});
    await p.fill('#cp1', 'newpass99'); await p.fill('#cp2', 'newpass99'); await p.click('#cpgo'); await p.waitForTimeout(2500);
    await p.reload(); await p.waitForSelector('#pwin');
    await p.fill('#pwin', 'newpass99'); await p.click('#pwf button'); await p.waitForTimeout(2200);
    await p.click('#t-log');
    ok((await p.textContent('#logbody')).includes('ZZTEST'), 'recovery code unlock + new password works');

    await p.click('#t-afford'); await p.fill('#what', 'Hobby box'); await p.fill('#amt', '60'); await p.click('#askbtn'); await p.waitForTimeout(3800);
    ok(/APPROVED|MAYBE|DENIED/.test(await p.textContent('.stamp').catch(() => '')), 'Ask Heipao gives a verdict');
  } catch (e) { console.log('FAIL  crashed:', e.message); failed++; }
  ok(errs.length == 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close();
  console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
})();
