// 설치 파일을 조용히 실행해 설치한 뒤, 앱을 두 번 켜서 화면이 뜨고 데이터가 저장되는지 본다.
import {execFileSync, spawn} from 'node:child_process';
import {existsSync, mkdirSync, readdirSync, readFileSync} from 'node:fs';
import {join, resolve} from 'node:path';

const out = resolve('test/out'); mkdirSync(out, {recursive: true});
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (name, good, more = '') => { console.log(good ? 'PASS' : 'FAIL', name, more); if (!good) process.exitCode = 1; };
const ps = code => execFileSync('powershell', ['-NoProfile', '-Command', code], {encoding: 'utf8'}).trim();

execFileSync('out/MealPlanner-Setup.exe', ['/S'], {stdio: 'inherit'});
const local = process.env.LOCALAPPDATA, exe = join(local, '식단 플래너', 'MealPlanner.exe');
ok('설치됨', existsSync(exe), exe);
ok('시작 메뉴', existsSync(join(process.env.APPDATA, 'Microsoft/Windows/Start Menu/Programs/식단 플래너.lnk')) || existsSync(join(process.env.APPDATA, 'Microsoft/Windows/Start Menu/Programs/식단 플래너/식단 플래너.lnk')));

// 화면 코드가 돌면 WebView2 저장소에 데이터가 적힌다
const stored = () => {
  const dir = join(local, 'io.github.gkthf615.mealplanner/EBWebView/Default/Local Storage/leveldb');
  return existsSync(dir) && readdirSync(dir).some(f => /\.(log|ldb)$/.test(f) && readFileSync(join(dir, f)).includes('meal-planner-v1'));
};
for (const n of [1, 2]) {
  const app = spawn(exe);
  await wait(15000);
  ok(`${n}번째 실행`, app.exitCode === null, ps("(Get-Process MealPlanner).MainWindowTitle"));
  if (n === 1) {
    try {
      const code = `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save('${join(out, 'windows.png')}')`;
      ps(code);
    } catch (e) { console.log('화면 사진은 남기지 못했어요:', String(e.message).slice(0, 200)); }
  }
  // 창 닫기 버튼을 누른 것처럼 끝낸다
  ps("(Get-Process MealPlanner).CloseMainWindow() | Out-Null; Start-Sleep 4");
  await wait(1000);
  ok(`${n}번째 닫기`, app.exitCode !== null);
  ok(`${n}번째 저장`, stored());
}
