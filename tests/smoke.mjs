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
  await page.screenshot({ path: 'studio-preview.png', fullPage: true });
  assert.deepEqual(errors, []);
  console.log('Studio, object editing, game and image scanning passed.');
} finally { await browser.close(); await server?.close(); }
