"""서명 전 앱에 임시 서명을 해서 가상 휴대폰에 설치하고 화면을 눌러 본다."""
import glob, os, re, subprocess, sys, time

OUT = 'test/out'; os.makedirs(OUT, exist_ok=True)
PKG = 'io.github.gkthf615.mealplanner'
fails = []
sh = lambda *a, **k: subprocess.run(a, check=k.pop('check', True), capture_output=True, text=True, **k).stdout
adb = lambda *a, **k: sh('adb', *a, **k)

def ok(name, good, more=''):
    print('PASS' if good else 'FAIL', name, more, flush=True)
    if not good: fails.append(name); print(f'::error::{name} {more}'[:900], flush=True)

def shot(name):
    with open(f'{OUT}/android-{name}.png', 'wb') as f: subprocess.run(['adb', 'exec-out', 'screencap', '-p'], stdout=f, check=True)

def screen():
    for _ in range(5):
        adb('shell', 'rm', '-f', '/sdcard/ui.xml'); adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml', check=False)
        xml = adb('shell', 'cat', '/sdcard/ui.xml', check=False)
        if '<node' in xml: return xml
        time.sleep(2)
    return ''

def nodes(xml):
    for m in re.finditer(r'<node [^>]+>', xml):
        n = m.group(0); g = lambda k: re.search(rf' {k}="([^"]*)"', n)
        t = (g('text').group(1) if g('text') else '') or (g('content-desc').group(1) if g('content-desc') else '')
        yield t, list(map(int, re.findall(r'\d+', g('bounds').group(1))))

def tap(text, last=False):
    for _ in range(6):
        hit = [b for t, b in nodes(screen()) if text.lower() in t.lower()]
        if hit:
            b = hit[-1 if last else 0]; adb('shell', 'input', 'tap', str((b[0]+b[2])//2), str((b[1]+b[3])//2)); time.sleep(2); return
        time.sleep(2)
    print([t for t, _ in nodes(screen()) if t]); shot('missing')
    raise SystemExit(f'::error::"{text}"을(를) 화면에서 찾지 못했어요')

def seen(text): return any(text in t for t, _ in nodes(screen()))

def soon(text, tries=12):
    # 웹 화면의 글자는 처음 켤 때 조금 늦게 읽힌다
    for _ in range(tries):
        if seen(text): return True
        time.sleep(3)
    print([t for t, _ in nodes(screen()) if t][:20]); return False


bt = sorted(glob.glob(os.environ['ANDROID_HOME'] + '/build-tools/*'))[-1]
sh('keytool', '-genkeypair', '-keystore', '/tmp/t.jks', '-storepass', 'testtest', '-alias', 't', '-keyalg', 'RSA', '-dname', 'CN=test')
sh(f'{bt}/apksigner', 'sign', '--ks', '/tmp/t.jks', '--ks-pass', 'pass:testtest', '--out', '/tmp/t.apk', 'out/MealPlanner-unsigned.apk')
print(sh(f'{bt}/aapt2', 'dump', 'badging', '/tmp/t.apk')[:700])
adb('install', '-r', '/tmp/t.apk'); adb('logcat', '-c')
adb('shell', 'am', 'start', '-W', '-n', f'{PKG}/.MainActivity'); time.sleep(12)
shot('home')
ok('첫 화면', soon('오늘의 추천'), adb('logcat', '-d', '-s', 'AndroidRuntime:E', check=False)[-600:])
top = [b[1] for t, b in nodes(screen()) if '월' in t and '요일' in t]; ok('상태 표시줄과 안 겹침', bool(top) and top[0] > 100, str(top))
tap('식단', last=True); shot('recipe'); ok('식단 화면', seen('만드는 법') or seen('추천 조건'))
tap('냉장고', last=True); ok('냉장고 화면', seen('영수증 등록'))
tap('버섯'); shot('dialog'); ok('재료 창', seen('닫기'))
adb('shell', 'input', 'keyevent', 'BACK'); time.sleep(2); ok('뒤로 가기로 창만 닫힘', seen('영수증 등록') and not seen('닫기'))
adb('shell', 'input', 'keyevent', 'BACK'); time.sleep(2); ok('뒤로 가기로 이전 화면', not seen('영수증 등록'))
tap('설정', last=True); tap('시스템'); shot('system')
ok('앱에서는 설치 안내를 숨김', not seen('앱으로 설치하기'))
tap('데이터 내려받기'); time.sleep(3); shot('save'); tap('save', last=True); time.sleep(3)
files = adb('shell', 'ls', '-la', '/sdcard/Download', '/sdcard/Documents', check=False); print(files); ok('데이터 파일 저장', '.json' in files, files[-300:])
adb('shell', 'cmd', 'uimode', 'night', 'yes'); time.sleep(5); shot('dark')
adb('shell', 'am', 'force-stop', PKG); adb('shell', 'am', 'start', '-W', '-n', f'{PKG}/.MainActivity'); time.sleep(10); shot('again'); ok('다시 켜기', soon('오늘의 추천') or soon('냉장고', 1))
crash = adb('logcat', '-d', '-s', 'AndroidRuntime:E', check=False); ok('멈춤 없음', PKG not in crash, crash[-600:])
print('FAILS', fails); sys.exit(1 if fails else 0)
