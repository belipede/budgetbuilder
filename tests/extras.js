// One-off income split and Face ID (virtual passkey with PRF) on an emulated iPhone 14.
const { chromium, devices } = require('playwright');
const serve = require('./serve.js');
let failed = 0;
const ok = (cond, name) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`); if (!cond) failed++; };
const num = t => parseFloat(String(t).replace(/[^0-9.-]/g, ''));
(async () => {
  const PORT = 8813, srv = await serve(PORT);
  const b = await chromium.launch(), ctx = await b.newContext({...devices['iPhone 14']}), p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const cdp = await ctx.newCDPSession(p); await cdp.send('WebAuthn.enable');
  const {authenticatorId} = await cdp.send('WebAuthn.addVirtualAuthenticator', {options: {protocol: 'ctap2', ctap2Version: 'ctap2_1', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true, hasPrf: true}});
  try {
    await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('#lname');
    await p.fill('#lname', 'Tester'); await p.fill('#np1', 'secret123'); await p.fill('#np2', 'secret123'); await p.click('#lgo');
    await p.waitForSelector('#rok', {timeout: 20000}); await p.click('#rok'); await p.waitForSelector('#fsave'); await p.click('#fsave');
    await p.waitForSelector('#spay'); await p.click('#ssave'); await p.waitForTimeout(600);

    const left0 = num(await p.textContent('#leftv'));
    await p.click('#addx'); await p.waitForSelector('#xa'); await p.fill('#xa', '200'); await p.click('#xchips button[data-n="Ang bao"]');
    await p.click('#xsave'); await p.waitForTimeout(1300);
    ok(num(await p.textContent('#leftv')) - left0 == 150, 'one-off: 75% added to spending this cycle');
    ok((await p.textContent('#xinc')).includes('Ang bao'), 'one-off listed under Income');
    await p.click('#t-track'); await p.waitForTimeout(400);
    ok((await p.textContent('#v-track')).includes('Saved from one-offs'), 'one-off: 25% shown as saved');
    await p.click('#t-budget'); await p.click('#xinc [data-x]'); await p.waitForSelector('#xdel'); await p.click('#xdel'); await p.click('#xdel'); await p.waitForTimeout(1200);
    ok(num(await p.textContent('#leftv')) == left0, 'deleting a one-off undoes it');

    await p.click('#me'); await p.waitForTimeout(500); await p.click('#fidrow'); await p.waitForSelector('#fgo'); await p.click('#fgo'); await p.waitForTimeout(1500);
    if (await p.isVisible('#fgo').catch(() => false)) { await p.click('#fgo'); await p.waitForTimeout(1500); }
    await p.waitForTimeout(2000);
    await p.reload(); await p.waitForTimeout(2500);
    ok(await p.evaluate(() => document.getElementById('lock').classList.contains('off')), 'Face ID unlocks on open');
    await cdp.send('WebAuthn.setUserVerified', {authenticatorId, isUserVerified: false});
    await p.reload(); await p.waitForTimeout(1500); await p.click('#faceid'); await p.waitForTimeout(1200); await p.click('#faceid'); await p.waitForTimeout(1200);
    ok(await p.isVisible('#pwin'), 'failed Face ID falls back to password');
    await p.fill('#pwin', 'secret123'); await p.click('#pwf button'); await p.waitForTimeout(2200);
    ok(await p.evaluate(() => document.getElementById('lock').classList.contains('off')), 'password still unlocks with Face ID on');
  } catch (e) { console.log('FAIL  crashed:', e.message); failed++; }
  ok(errs.length == 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close();
  console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
})();
