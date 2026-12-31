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

# ── 메뉴 알림: 켜기, 지금 받아 보기, 정한 시간에 뜨기, 눌러서 열기, 휴대폰을 껐다 켜도 남아 있기
def press(label):
    for _ in range(6):
        hit = [b for t, b in nodes(screen()) if t.strip().lower() == label.lower()]
        if hit: b = hit[-1]; adb('shell', 'input', 'tap', str((b[0]+b[2])//2), str((b[1]+b[3])//2)); time.sleep(3); return True
        time.sleep(2)
    print([t for t, _ in nodes(screen()) if t]); shot('missing'); return False
def posted():
    # 지금 떠 있는 알림만 본다 (dumpsys에는 지운 알림도 남는다)
    if PKG not in adb('shell', 'cmd', 'notification', 'list', check=False): return ''
    d = adb('shell', 'dumpsys', 'notification', '--noredact', check=False)
    rec = [x for x in d.split('NotificationRecord(')[1:] if PKG in x[:300]]
    m = re.search(r'android\.title=String \((.*?)\)\n', rec[0]) if rec else None
    return m.group(1) if m else '?'
def alarm():
    d = adb('shell', 'dumpsys', 'alarm', check=False)
    for a in re.split(r'\n(?=\s*(?:RTC|ELAPSED)\w* #\d+: Alarm\{)', d)[1:]:
        head = a[:1500]
        if PKG in head.split('\n')[0]:
            m = re.search(r'origWhen=([\d-]+ [\d:.]+).*?window=(\S+)', head); return m.groups() if m else (head[:400], '')
    return None
ok('처음에는 알림 꺼짐', seen('메뉴 알림') and not seen('알림 시간') and not alarm(), str(alarm()))
press('켜짐'); shot('notice-ask'); ok('알림 허용 묻기', press('Allow'))
ok('알림 켜짐', soon('알림 시간', 4)); shot('notice-on'); print('ALARM', alarm())
ok('예약됨', bool(alarm()) and ' 18:00' in alarm()[0], str(alarm()))
press('지금 받아 보기'); t = posted(); print('TITLE', t); ok('지금 받아 보기', '기한' in t, t)
adb('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(3); shot('notice-shade'); adb('shell', 'cmd', 'statusbar', 'collapse'); time.sleep(2)
press('정각에 받기'); shot('notice-exact'); adb('shell', 'input', 'keyevent', 'BACK'); time.sleep(2)
adb('shell', 'appops', 'set', PKG, 'SCHEDULE_EXACT_ALARM', 'allow'); time.sleep(3); print('EXACT', alarm())
adb('shell', 'input', 'keyevent', 'HOME'); time.sleep(1); adb('shell', 'am', 'start', '-n', f'{PKG}/.MainActivity'); time.sleep(4)
ok('정각 허용이 화면에 보임', not seen('정각에 받기')); shot('notice-exact-on')
adb('root'); time.sleep(4); adb('wait-for-device'); adb('shell', 'settings', 'put', 'global', 'auto_time', '0')
adb('shell', 'am', 'force-stop', 'com.android.settings', check=False)
adb('shell', 'input', 'keyevent', 'HOME'); time.sleep(1)
def at(n, hm):
    d = adb('shell', 'date', '-d', f'@{int(adb("shell", "date", "+%s")) + 86400*n}', '+%Y-%m-%d').strip()
    adb('shell', 'date', '-s', f'"{d} {hm}"', check=False); time.sleep(3); print('NOW', adb('shell', 'date').strip(), 'ALARM', alarm())
def wait(old, tries=20):
    for _ in range(tries):
        t = posted()
        if t and t != old: return t
        time.sleep(3)
    return posted()
before = posted(); print('BEFORE', before)
# 날짜를 건너뛰면 어제 6시 몫이 밀려서 바로 뜬다. 그 알림을 눌러 지운 다음, 6시 정각에 새로 뜨는지 본다
at(1, '17:50:00'); t = wait(before); print('MISSED', t); ok('날짜가 바뀌면 문구도 바뀜', '기한' in t and t != before, f'{before} -> {t}')
adb('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(3); shot('notice-fired'); tap(t[:6]); time.sleep(4); shot('notice-open')
ok('누르면 오늘의 추천', soon('요리했어요', 5)); ok('누른 알림은 사라짐', not posted(), posted())
adb('shell', 'input', 'keyevent', 'HOME'); time.sleep(1); at(0, '17:59:40'); ok('6시 전에는 안 뜸', not posted(), posted())
t = wait(''); ok('정한 시간에 뜸', '기한' in t and ' 18:0' in adb('shell', 'date'), t + ' ' + adb('shell', 'date').strip())
want = adb('shell', 'date', '-d', f'@{int(adb("shell", "date", "+%s")) + 86400}', '+%Y-%m-%d').strip(); ok('다음 날로 다시 예약됨', bool(alarm()) and alarm()[0].startswith(want + ' 18:00'), str(alarm()))
at(20, '17:59:45'); t = wait(''); print('LATE', t); ok('오래 안 열면 기본 문구', '골라 볼까요' in t, t)
adb('reboot'); time.sleep(15); adb('wait-for-device')
for _ in range(60):
    if adb('shell', 'getprop', 'sys.boot_completed', check=False).strip() == '1': break
    time.sleep(3)
time.sleep(25); ok('껐다 켜도 예약이 남음', bool(alarm()), str(alarm())); adb('shell', 'input', 'keyevent', '82'); time.sleep(2)
adb('logcat', '-c', check=False)
adb('shell', 'am', 'start', '-W', '-n', f'{PKG}/.MainActivity'); time.sleep(12); tap('설정', last=True); tap('시스템'); press('꺼짐'); ok('끄면 예약도 사라짐', not alarm(), str(alarm()))
adb('shell', 'cmd', 'uimode', 'night', 'yes'); time.sleep(5); shot('dark')
adb('shell', 'am', 'force-stop', PKG); adb('shell', 'am', 'start', '-W', '-n', f'{PKG}/.MainActivity'); time.sleep(10); shot('again'); ok('다시 켜기', soon('오늘의 추천') or soon('냉장고', 1))
crash = adb('logcat', '-d', '-s', 'AndroidRuntime:E', check=False); ok('멈춤 없음', PKG not in crash, crash[-600:])
print('FAILS', fails); sys.exit(1 if fails else 0)
