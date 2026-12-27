import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}/`;

let browser;
try {
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  // 1. Desktop Workflow Canvas
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  assert.match(await page.title(), /lgme\.app v1 — Guided Visual Workflow/);
  assert.equal(await page.locator('#stepDirectory .step-item').count(), 7);
  assert.equal((await page.locator('#topProgressText').textContent()).trim(), '14%');

  // Apply AI prefill -> moves to Step 4
  await page.locator('.prefill-btn').first().click();
  assert.equal((await page.locator('#inspectorHeaderTitle').textContent()).includes('Step 4'), true);

  // Move to Step 6 and tape deed
  await page.locator('#stepDirectory .step-item').nth(5).click();
  await page.locator('#tapeConfirmBtn').click();
  assert.equal((await page.locator('#railDeedsCount').textContent()).trim(), '1');
  assert.equal((await page.locator('#railCreoTotal').textContent()).trim(), '0.02');
  assert.equal((await page.locator('#railDailyCap').textContent()).trim(), '1 / 25');

  // Restart Flow preserves taped history
  await page.getByRole('button', { name: 'Restart Flow' }).click();
  assert.equal((await page.locator('#railStepBadge').textContent()).trim(), 'Step 1/7');
  assert.equal((await page.locator('#railDeedsCount').textContent()).trim(), '1');

  // 2. Y Board View & ididit handoff
  await page.locator('#tabYBoard').click();
  assert.equal(await page.locator('#yBoardView').isVisible(), true);
  for (const domain of ['lgme.app', 'egonomicanonymous.live', 'hederica.com']) {
    assert.equal((await page.locator('#yBoardView').textContent()).includes(domain), true, domain);
  }
  await page.locator('#idInput').fill('worked on lgme.app development on ui/ux for 2 hours');
  await page.getByRole('button', { name: 'Generate Complete Prompt' }).click();
  assert.equal((await page.locator('#promptOutput').textContent()).includes('ididit'), true);
  await page.getByRole('button', { name: 'Send to Workflow Step 4' }).click();
  assert.equal(await page.locator('#workflowView').isVisible(), true);
  assert.equal((await page.locator('#inspectorHeaderTitle').textContent()).includes('Step 4'), true);

  // 3. Mobile (Samsung Galaxy S24 Ultra viewport)
  await page.setViewportSize({ width: 412, height: 915 });
  await page.waitForTimeout(100);
  const mobileAudit = await page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth > window.innerWidth;
    const oversizedSvgs = Array.from(document.querySelectorAll('svg'))
      .map((s) => {
        const r = s.getBoundingClientRect();
        return { w: r.width, h: r.height };
      })
      .filter((r) => r.w > 24 || r.h > 24);
    return {
      overflow,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      oversizedSvgs
    };
  });
  assert.equal(mobileAudit.overflow, false, `horizontal overflow: ${mobileAudit.scrollWidth} > ${mobileAudit.innerWidth}`);
  assert.equal(mobileAudit.oversizedSvgs.length, 0, `oversized SVGs: ${JSON.stringify(mobileAudit.oversizedSvgs)}`);

  assert.equal(consoleErrors.length, 0, `console errors: ${consoleErrors.join('; ')}`);
  assert.equal(pageErrors.length, 0, `page errors: ${pageErrors.join('; ')}`);

  console.log('PASS v1-workflow-ui (desktop + Y Board + mobile 412x915)');
} finally {
  if (browser) await browser.close();
  server.close();
}
