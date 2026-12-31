// 웹 버전(../index.html)을 앱에 넣을 폴더(www/)로 옮긴다.
// 인터넷 없이도 열리도록 글꼴을 함께 넣고, 앱이라는 표시(window.APP)를 단다.
import {readFileSync, writeFileSync, mkdirSync, rmSync, cpSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), www = join(here, 'www');
rmSync(www, {recursive: true, force: true});
mkdirSync(join(www, 'fonts'), {recursive: true});

let css = '';
for (const [pkg, file, from, to] of [
  ['@fontsource/do-hyeon', '400.css', 'Do Hyeon', 'Do Hyeon'],
  ['@fontsource-variable/noto-sans-kr', 'index.css', 'Noto Sans KR Variable', 'Noto Sans KR'],
]) {
  const dir = join(here, 'node_modules', pkg);
  css += readFileSync(join(dir, file), 'utf8').replaceAll(`'${from}'`, `'${to}'`)
    .replace(/url\(\.\/files\/([^)]+)\) format\('?([a-z0-9-]+)'?\)(, url\([^)]+\.woff\) format\('?woff'?\))?/g, (_, f, kind) => {
      cpSync(join(dir, 'files', f), join(www, 'fonts', f));
      return `url(fonts/${f}) format('${kind}')`;
    });
}
writeFileSync(join(www, 'fonts.css'), css);

let html = readFileSync(join(here, '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n'); // Windows는 줄바꿈을 바꿔서 받는다
const swap = (a, b) => { if (html.split(a).length !== 2) throw new Error('바꿀 곳을 찾지 못했어요: ' + a); html = html.replace(a, () => b); };
swap('<link rel="preconnect" href="https://fonts.googleapis.com">\n', '');
swap('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n', '');
swap('<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">\n', '');
swap('<link rel="manifest" href="manifest.webmanifest">\n', '<script>window.APP = true</script>\n');
html = html.replace(/<link rel="stylesheet"[^>]+fonts\.googleapis\.com[^>]+>/, '<link rel="stylesheet" href="fonts.css">');
if (html.includes('fonts.googleapis.com')) throw new Error('글꼴 링크가 남아 있어요');
writeFileSync(join(www, 'index.html'), html);

// 앱 버전은 화면에 적힌 버전을 따른다
const v = html.match(/버전 (\d+)\.(\d+)\.(\d+)/).slice(1).map(Number), name = v.join('.');
const conf = join(here, 'src-tauri', 'tauri.conf.json');
writeFileSync(conf, readFileSync(conf, 'utf8').replace(/"version": "[^"]+"/, `"version": "${name}"`));
writeFileSync(join(here, 'android', 'version.properties'), `name=${name}\ncode=${v[0] * 10000 + v[1] * 100 + v[2]}\n`);

const assets = join(here, 'android', 'app', 'src', 'main', 'assets', 'www');
rmSync(assets, {recursive: true, force: true});
cpSync(www, assets, {recursive: true});
console.log('www 준비 완료, 버전', name);
