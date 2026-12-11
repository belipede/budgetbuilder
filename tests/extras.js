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

    // drag the slider to 50%, then split the spend part across two envelopes
    await p.click('#addx'); await p.waitForSelector('#xa'); await p.fill('#xa', '100'); await p.fill('#xn', 'Part-time');
    await p.locator('#xsw').scrollIntoViewIfNeeded(); await p.waitForTimeout(200); const bx = await p.locator('#xsw').boundingBox();
    await p.mouse.move(bx.x + 4, bx.y + bx.height / 2); await p.mouse.down(); await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2, {steps: 8}); await p.mouse.up();
    ok((await p.textContent('#xpctv')) == '50%', 'slider follows a drag');
    await p.fill('#xenvs .arow[data-key="env:food"] input', '20'); await p.waitForTimeout(100);
    ok((await p.textContent('#rest-env')).includes('30'), 'rest goes to the first category');
    await p.fill('#xenvs .arow[data-key="env:food"] input', '80'); await p.waitForTimeout(100);
    ok(await p.isDisabled('#xsave'), 'over-allocating blocks saving');
    await p.fill('#xenvs .arow[data-key="env:food"] input', '20'); await p.click('#xsave'); await p.waitForTimeout(1300);
    ok(num(await p.textContent('#leftv')) - left0 == 50, 'split one-off adds its spend part');
    ok((await p.textContent('#xinc')).includes('in Food'), 'split shown on the one-off row');

    // tap an envelope to change its amount; the difference goes to or from Buffer
    const bufV = async () => num(await p.textContent('#envs button[data-k="buf"] .v'));
    const buf0 = await bufV();
    await p.click('#envs button[data-k="shop"]'); await p.waitForSelector('#eamt');
    const shop0 = num(await p.inputValue('#eamt'));
    await p.fill('#eamt', String(shop0 - 30)); await p.click('#esave'); await p.waitForTimeout(800);
    ok(await bufV() == buf0 + 30, 'lowering an envelope adds the difference to Buffer');
    await p.click('#envs button[data-k="shop"]'); await p.waitForSelector('#eamt');
    ok(num(await p.inputValue('#eamt')) == shop0 - 30, 'new envelope amount sticks');
    await p.fill('#eamt', String(shop0 - 30 + buf0 + 31)); await p.waitForTimeout(100); await p.click('#esave'); await p.waitForTimeout(300);
    ok(/Buffer only has/.test(await p.textContent('#eerr')), 'raising past Buffer is blocked');
    await p.fill('#eamt', String(shop0 + 10)); await p.click('#esave'); await p.waitForTimeout(800);
    ok(await bufV() == buf0 - 10, 'raising an envelope takes the difference from Buffer');

    // regular income can be deleted (but not the only cycle-setting one)
    await p.click('#inc [data-id="new"]'); await p.waitForSelector('#in'); await p.fill('#in', 'Tuition'); await p.fill('#ia', '300'); await p.click('#isave'); await p.waitForTimeout(800);
    ok((await p.textContent('#inc')).includes('Tuition'), 'regular income added');
    await p.click('#inc .row:has-text("Tuition")'); await p.waitForSelector('#idel'); await p.click('#idel'); await p.click('#idel'); await p.waitForTimeout(800);
    ok(!(await p.textContent('#inc')).includes('Tuition'), 'regular income deleted');
    await p.click('#inc .row:has-text("Main income")'); await p.waitForSelector('#idel'); await p.click('#idel'); await p.waitForTimeout(300);
    ok(/only income/.test(await p.textContent('#ierr')), 'only cycle income is protected');
    await p.click('#cx'); await p.waitForTimeout(500);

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
