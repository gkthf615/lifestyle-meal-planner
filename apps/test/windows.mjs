// 설치 파일을 조용히 실행해 설치한 뒤, 앱을 두 번 켜서 화면과 저장이 되는지 본다.
import {execFileSync, spawn} from 'node:child_process';
import {existsSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright-core';

const out = 'test/out'; mkdirSync(out, {recursive: true});
execFileSync('out/MealPlanner-Setup.exe', ['/S'], {stdio: 'inherit'});
const exe = join(process.env.LOCALAPPDATA, '식단 플래너', 'MealPlanner.exe');
if (!existsSync(exe)) throw new Error('설치된 앱이 없어요: ' + exe);

const wait = ms => new Promise(r => setTimeout(r, ms));
async function start() {
  const app = spawn(exe, {env: {...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9222'}});
  for (let i = 0; i < 40; i++) {
    await wait(1000);
    try {
      const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
      const page = b.contexts()[0].pages()[0];
      if (page) { await page.waitForSelector('.hero', {timeout: 15000}); return {app, page, stop: async () => { app.kill(); await b.close().catch(() => {}); await wait(2500); }}; }
    } catch { /* 아직 켜지는 중 */ }
  }
  throw new Error('앱 화면이 뜨지 않았어요');
}
const ok = (name, good, more = '') => { console.log(good ? 'PASS' : 'FAIL', name, more); if (!good) process.exitCode = 1; };

let a = await start();
const errors = []; a.page.on('pageerror', e => errors.push(String(e))); a.page.on('console', m => m.type() === 'error' && errors.push(m.text()));
await a.page.reload(); await a.page.waitForSelector('.hero');
ok('주소', true, a.page.url());
ok('앱 표시', await a.page.evaluate(() => window.APP === true && !!window.__TAURI__?.core));
await a.page.evaluate(() => document.fonts.ready);
ok('글꼴', await a.page.evaluate(() => ['Do Hyeon', 'Noto Sans KR'].every(f => [...document.fonts].some(x => x.family.replace(/["']/g, '') === f && x.status === 'loaded'))));
await a.page.click('.nav a[data-nav="recipe"]'); await wait(900);
await a.page.screenshot({path: join(out, 'windows.png')});
await a.page.evaluate(() => { S.set.name = '저장확인'; save(); }); await wait(1500);
ok('오류 없음', !errors.length, errors.join(' | '));
await a.stop();
a = await start();
ok('다시 켜도 저장됨', await a.page.evaluate(() => S.set.name) === '저장확인');
await a.stop();
process.exit(process.exitCode || 0);
