import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = process.env.APP_URL ? null : await createServer({
  server: { host: '127.0.0.1', port: 5178, strictPort: true }
});
if (server) await server.listen();

const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  args: ['--no-proxy-server']
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
try {
  await page.goto(process.env.APP_URL || 'http://127.0.0.1:5178');
  await page.getByRole('heading', { name: 'Drawing scanner' }).waitFor();
  await page.getByRole('button', { name: 'How it works' }).click();
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.getByRole('button', { name: 'Coins 3' }).click();
  await page.locator('.edit-box select').selectOption('coin');
  await page.getByRole('button', { name: 'Generate level' }).click();
  await page.locator('.game-canvas canvas').waitFor();
  await page.keyboard.down('ArrowRight');
  await page.keyboard.press('Space');
  await page.waitForTimeout(250);
  await page.keyboard.up('ArrowRight');
  await page.getByRole('button', { name: 'Restart' }).click();
  await page.getByRole('button', { name: 'Close level' }).click();
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 800; canvas.height = 440;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 800, 440);
    ctx.fillStyle = '#343632'; ctx.fillRect(20, 360, 760, 25);
    ctx.fillStyle = '#5b8ff2'; ctx.beginPath(); ctx.arc(70, 340, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c848'; ctx.beginPath(); ctx.arc(240, 310, 13, 0, Math.PI * 2); ctx.fill();
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.locator('input[type=file]').first().setInputFiles({ name: 'drawing.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.getByText('drawing.png', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Platforms 1' }).count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Coins 1' }).count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Player 1' }).count(), 1);
  await page.getByRole('button', { name: 'Reset example' }).click();
  await page.getByRole('button', { name: /Maze Find your way/ }).click();
  await page.getByRole('button', { name: 'Generate level' }).click();
  await page.locator('.game-canvas canvas').waitFor();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'Close level' }).click();
  await page.getByRole('button', { name: 'Save project', exact: true }).click();
  await page.getByLabel('Project name').fill('My maze');
  await page.getByRole('dialog').getByRole('button', { name: 'Save project' }).click();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  if (process.env.TEST_CLOUD === '1') {
    await page.getByRole('button', { name: 'Cloud templates' }).click();
    await page.getByRole('dialog').getByText('Platform starter', { exact: true }).waitFor();
    assert.equal(await page.getByRole('dialog').getByRole('button', { name: 'Open' }).count(), 3);
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await page.getByRole('button', { name: 'Library', exact: true }).click();
  }
  await page.getByRole('dialog').getByText('My maze', { exact: true }).waitFor();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export library' }).click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), 'draw-play-library.json');
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await page.getByRole('button', { name: 'Share level' }).click();
  const sharedUrl = await page.getByLabel('Level link').inputValue();
  const sharedPage = await browser.newPage();
  await sharedPage.goto(sharedUrl);
  await sharedPage.getByRole('button', { name: /Maze Find your way/ }).waitFor();
  assert.equal(await sharedPage.getByRole('button', { name: /Maze Find your way/ }).getAttribute('aria-pressed'), 'true');
  await sharedPage.close();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.getByRole('button', { name: 'Reset example' }).click();
  await page.getByRole('button', { name: /Racer Drive to the flag/ }).click();
  await page.getByRole('button', { name: 'Generate level' }).click();
  await page.locator('.game-canvas canvas').waitFor();
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(200);
  await page.keyboard.up('ArrowUp');
  await page.getByRole('button', { name: 'Close level' }).click();
  await page.getByRole('button', { name: 'Reset example' }).click();
  await page.getByRole('button', { name: /Platformer Jump and collect/ }).click();
  await page.getByRole('button', { name: 'Draw here' }).click();
  const pad = page.getByLabel('Drawing canvas');
  const box = await pad.boundingBox();
  await page.mouse.move(box.x + box.width * .1, box.y + box.height * .7);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .4, box.y + box.height * .7, { steps: 8 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Use drawing' }).click();
  await page.getByText('Digital sketch', { exact: true }).waitFor();
  await page.getByLabel('Scan style').selectOption('pencil');
  const pencil = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 800; c.height = 440;
    const ctx = c.getContext('2d'); ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 800, 440);
    ctx.strokeStyle = 'black'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(90, 100, 28, 0, Math.PI*2); ctx.stroke();
    ctx.strokeRect(180, 320, 220, 22);
    ctx.beginPath(); ctx.moveTo(450, 320); ctx.lineTo(475, 275); ctx.lineTo(500, 320); ctx.closePath(); ctx.stroke();
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.locator('input[type=file]').first().setInputFiles({ name: 'pencil.png', mimeType: 'image/png', buffer: Buffer.from(pencil, 'base64') });
  await page.getByText('pencil.png', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Player 1' }).count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Platforms 1' }).count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Hazards 1' }).count(), 1);
  await page.getByRole('button', { name: 'Reset example' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: 'studio-preview.png', fullPage: true });
  assert.deepEqual(errors, []);
  console.log('Studio, scanning, all game modes, library, sharing and mobile layout passed.');
} finally { await browser.close(); await server?.close(); }
