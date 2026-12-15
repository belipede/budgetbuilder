// Claimable spends and card breaks (cost per hit, sale profit, Road to $1K) on an emulated iPhone 14.
const { chromium, devices } = require('playwright');
const serve = require('./serve.js');
let failed = 0;
const ok = (cond, name) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`); if (!cond) failed++; };
const num = t => parseFloat(String(t).replace(/[^0-9.-]/g, ''));
(async () => {
  const PORT = 8815, srv = await serve(PORT);
  const b = await chromium.launch(), ctx = await b.newContext({...devices['iPhone 14']}), p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  try {
    await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('#lname');
    await p.fill('#lname', 'Tester'); await p.fill('#np1', 'secret123'); await p.fill('#np2', 'secret123'); await p.click('#lgo');
    await p.waitForSelector('#rok', {timeout: 20000}); await p.click('#rok'); await p.waitForSelector('#fsave'); await p.click('#fsave');
    await p.waitForSelector('#spay'); await p.click('#ssave'); await p.waitForTimeout(600);
    const foodLeft = async () => num(await p.textContent('#envs button[data-k="food"] .v'));
    const f0 = await foodLeft();

    // part-claimable spend: only your part hits the envelope, the claim goes to IOUs
    await p.click('#t-log'); await p.click('#fab'); await p.waitForSelector('#la');
    await p.fill('#la', '50'); await p.fill('#lt', 'Team lunch'); await p.click('#lcl');
    ok(await p.isVisible('#clbox'), 'claimable toggle shows claim fields');
    await p.fill('#lcw', 'Work'); await p.fill('#lca', '30');
    ok((await p.textContent('#clsh')).includes('S$20'), 'shows what you pay yourself');
    await p.click('#lsave'); await p.waitForTimeout(3800);
    await p.click('#t-budget'); await p.waitForTimeout(300);
    ok(await foodLeft() == f0 - 20, 'pending claim stays out of the envelope');
    await p.click('#t-log'); await p.waitForTimeout(300);
    ok((await p.textContent('#logbody')).includes('claim S$30 pending'), 'entry shows the pending claim');
    ok((await p.textContent('#ioubtn')).includes('S$30'), 'claim shows in owed to you');

    // full claim, paid back: never touches the envelope or income
    await p.click('#fab'); await p.waitForSelector('#la');
    await p.fill('#la', '12'); await p.fill('#lt', 'Grab to client'); await p.click('#lcl'); await p.fill('#lcw', 'Work');
    await p.click('#lsave'); await p.waitForTimeout(3800);
    await p.click('#ioubtn'); await p.waitForSelector('#ioul');
    ok((await p.textContent('#ioul')).includes('Claim'), 'claims are tagged in IOUs');
    await p.click('#ioul .row:has-text("Grab to client") .settle:not(.nocl)'); await p.waitForTimeout(200);
    // rejected claim moves into spending
    await p.click('#ioul .row:has-text("Team lunch") .nocl'); await p.waitForTimeout(200);
    ok(!(await p.textContent('#ioul')).includes('Team lunch'), 'not claimed removes the IOU');
    await p.click('#cx'); await p.waitForTimeout(500);
    ok((await p.textContent('#logbody')).includes('claim S$12 paid back'), 'paid back shows on the entry');
    await p.click('#t-budget'); await p.waitForTimeout(300);
    ok(await foodLeft() == f0 - 50, 'not claimed adds the claim to spending; paid back adds nothing');

    // card break: price split by value guesses, then sell one hit with a fee
    await p.click('#inc [data-id="2"]'); await p.waitForSelector('#fty');
    await p.click('#fty [data-t="break"]'); await p.fill('#fc', 'UCL Chrome hobby'); await p.fill('#fa', '100');
    await p.fill('#fh', 'Son Auto @ 80\nBase @ 20'); await p.waitForTimeout(100);
    const prev = await p.textContent('#fhp');
    ok(prev.includes('S$80') && prev.includes('S$20'), 'break cost split by value');
    await p.click('#fadd'); await p.waitForTimeout(200);
    ok((await p.textContent('#fsth')).includes('2 ·'), 'break hits become unsold cards');
    await p.click('#fstock .row:has-text("Son Auto") [data-sell]'); await p.waitForTimeout(100);
    await p.fill('#fa', '150'); await p.fill('#ff', '15'); await p.waitForTimeout(100);
    ok((await p.textContent('#fpr')).includes('+S$55'), 'sale shows profit after fee and cost');
    await p.click('#fadd'); await p.waitForTimeout(200);
    ok((await p.textContent('#fstat')).includes('+S$55'), 'monthly profit counts the sale');
    ok((await p.textContent('#froad')).includes('S$55 profit'), 'Road to $1K tracks profit');
    ok(num(await p.textContent('#fbal')) == 35, 'pot = sale after fee minus break price');
    ok((await p.textContent('#fsth')).includes('1 ·'), 'sold card leaves the unsold list');
    // even split when values are missing
    await p.click('#fty [data-t="break"]'); await p.fill('#fa', '10'); await p.fill('#fh', 'A\nB\nC'); await p.waitForTimeout(100);
    const ev = await p.textContent('#fhp');
    ok(ev.includes('S$3.34') && (ev.match(/S\$3\.33/g) || []).length == 2, 'even split adds up to the cent');
    await p.click('#cx'); await p.waitForTimeout(2500);

    // everything survives a reload
    await p.reload(); await p.waitForSelector('#pwin'); await p.fill('#pwin', 'secret123'); await p.click('#pwf button'); await p.waitForTimeout(2200);
    ok(await foodLeft() == f0 - 50, 'claims survive reload');
    await p.click('#inc [data-id="2"]'); await p.waitForSelector('#fty');
    ok((await p.textContent('#fstock')).includes('Base') && (await p.textContent('#froad')).includes('S$55 profit'), 'cards and profit survive reload');
  } catch (e) { console.log('FAIL  crashed:', e.message); failed++; }
  ok(errs.length == 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close();
  console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
})();
