// 영수증에서 읽은 글자로 재료 이름, 양, 가격을 찾는다. 사전은 words.json, 재료 목록은 화면 쪽 ING를 쓴다.
const NOT_FOOD = /봉투|쇼핑백|에코백|장바구니|크린|[가-힣]*랩\d|위생랩|랩$|호일|비닐|지퍼백|위생백|위생장갑|고무장갑|키친타|휴지|티슈|화장지|물수건|행주|수세미|세제|세탁|섬유유연|유연제|표백|락스|주방세|샴푸|린스|트리트먼트|바디워시|비누|클렌징|치약|칫솔|가글|면도|생리대|기저귀|마스크팩|마스크\d|밴드|건전지|전구|방향제|탈취|살충|모기|종이컵|접시|젓가락|냄비|후라이팬|프라이팬|도마|수건|양말|사료|강아지|고양이|배변|배송비|보증금|기프트|상품권|택배|화분|건조대|옷걸이|볼펜|노트|테이프|장난감|퍼실|다우니|피죤|스너글|테크|비트세|페리오|2080|도브|케라시스|좋은느낌|위스퍼|쏘피|깨끗한나라|크리넥스|코디\d|잘풀리는|물먹는하마|에너자이저|듀라셀|일회용|페브리즈|홈매트|에프킬라/;
const SNACK = /콜라|사이다|환타|펩시|스프라이트|탄산|음료|에이드|주스|쥬스|커피|라떼|카누|맥심|아메리카노|녹차|홍차|보리차|둥굴레차|수염차|생수|삼다수|아이시스|백산수|에비앙|포카리|게토레이|파워에이드|이온|핫식스|레드불|몬스터|박카스|비타500|맥주|카스$|카스\d|카스캔|카스프|테라\d|테라캔|테라$|하이트|켈리|클라우드|칭따오|하이네켄|필라이트|스텔라|기네스|버드와이저|소주|참이슬|처음처럼|진로|새로\d|막걸리|와인|위스키|이슬톡|하이볼|토닉|진저|닥터페퍼|웰치스|밀키스|데미소다|갈아만든|아침햇살|코코팜|식혜|수정과|쌍화|숙취|컨디션|홍삼|영양제|과자|쿠키|비스킷|크래커|스낵|[가-힣]+깡$|[가-힣]+깡\d|칩$|칩\d|포카칩|허니버터|프링글|초코|초콜|쵸코|빼빼로|오레오|몽쉘|카스타드|파이$|파이\d|캔디|사탕|젤리|껌$|껌\d|마이쮸|하리보|아이스크림|아이스바|월드콘|메로나|하겐|붕어싸|바나나맛|바나나우유|딸기우유|딸기맛|커피우유|초코우유|야쿠르트|팝콘|강냉이|뻥튀기|에너지바|프로틴바|시리얼|콘푸|콘프|첵스|바나나킥|고래밥|오징어땅콩|맛동산|꼬깔콘|치토스|홈런볼|오예스|[가-힣]링$|[가-힣]링\d|호빵|찐빵|도넛|케이크|케익|크로와상|마카롱|약과|한과|유과|양갱|푸딩|비타민|롤케|단팥빵|크림빵|소보로|산도$|산도\d|부라보콘|투게더|키스틱|꼬북칩/;
const READY = /찌개|함박[가-힣]*|햄버그[가-힣]*|컵반|깐풍기|유린기|깐쇼새우|밀키트|도시락|김밥|샌드위치|볶음밥|덮밥|비빔밥|주먹밥|컵밥|핫도그|피자|돈까스|돈가스|돈카츠|돈[까카]츠|커틀[릿렛]|치킨|탕수육|너겟|만두|교자|죽$|죽\d|수프|스프$|스프\d|곰탕|갈비탕|삼계탕|설렁탕|해장국|육개장$|육개장\d|미역국|부대찌개|냉면|만둣국|수제비|잡채$|잡채\d|김말이|핫바|순대|딤섬|라자냐|리조또|그라탕|족발|전병|튀김$|떡갈비|동그랑땡|완자|반찬|진미채볶음|3분|짜장$/;
const SEASON = /소스|드레싱|양념|시즈닝|다시다|미원|조미료|육수|액젓|쌈장|고추장|된장|간장|춘장|식초|설탕|소금|후추|참기름|들기름|식용유|카놀라유|올리브유|포도씨유|콩기름|올리고당|물엿|조청|매실청|맛술|미림|케[찹첩]|마요|머스타드|머스터드|와사비|카레|짜장분말|고춧가루|깨소금|참깨|통깨|들깨가루|불닭소스/;
const END = /합계|총액|총합|결제|면세|과세|부가세|거스름|받을금액|받은금액|신용카드|체크카드|카드번호|승인번호|현금|교환권|구매금액|총구매|총수량|총품목|상품금액|배송지|주문금액/;
const OFF = /할인|쿠폰|에누리|포인트|적립|행사|증정|환불|반품|취소/;
const HEAD = /상품명|품명|상품코드|단가|수량|금액/g;
const FRONT = /^(국산|국내산|국내|수입산|수입|제주|나주|해남|강원|완도|통영|신안|고흥|밀양|성주|신선|세척|흙|햇|깐|생|손질|친환경|유기농|무농약|저탄소|특|상|왕|대|중|소|못난이|맛있는|GAP|싱싱|산지직송|행복|알뜰|한끼|한입|1등급)+/i;
// '구이용'처럼 쓰임을 적은 말과, 재료를 고르는 데 도움이 안 되는 말
const USE = /(구이|수육|불고기|국거리|찌개|닭?볶음탕|볶음|조림|부침|김밥|샐러드|국물|잡채|카레|장조림|스테이크|샤브샤브|샤브|제육|보쌈|탕수육|탕|전|비빔|이유식|튀김|찜|주스|쥬스|김장|제수|선물|간식|요리|국|돈까스|돈가스|로스|바비큐|캠핑|안주|깍두기|삼계탕|백숙)용/g;
const EXTRA = /오리지널|오리지날|클래식|마일드|매운맛|순한맛|담백한맛|고소한맛|재래식|재래|횟감|필[렛레]|스틱형|내외|미만|이상|기획|특가|골라담기|균일가|멀티팩?|번들|대용량|소포장|실속|프리미엄|고메|피코크|노브랜드|초이스|냉동|냉장|생물|에센셜|한봉지|한팩/g;
const ONE = {무:'무', 배:'배', 김:'김', 파:'대파', 귤:'귤', 굴:'굴', 쑥:'쑥', 톳:'톳', 게:'게', 감:'단감', 밤:'밤', 콩:'콩', 팥:'팥', 잣:'잣', 마:'마', 쌀:'쌀', 닭:'닭고기', 햄:'햄'};
// 끝 글자가 재료인 이름: 신동진쌀, 성경김, 주부구단햄
const TAIL = {쌀:'쌀', 김:'김', 햄:'햄', 콩:'콩', 귤:'귤', 굴:'굴', 밤:'밤', 배:'배', 무:'무', 감:'단감', 묵:'도토리묵', 란:'계란'};
const NOT_TAIL = /담배|너무|나무|치킨무|단무|건배|도매|현장감|영감|느낌|튀김|군밤|이란|노란|파란|얼굴/;
// 부위만 적혀 있으면 무슨 고기인지 알 수 없다
const CUT = /등심|안심|갈비|다짐육|다진육|다진고기|민찌|사태|불고기|국거리|찌개거리|장조림|목살|앞다리|뒷다리|뒷다릿살|앞다릿살|수육|정육|스테이크/;

// 자모로 풀어서 비슷한 정도를 잰다: '애흐박'과 '애호박'
const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const jamo = s => [...s].flatMap(c => { const k = c.charCodeAt(0) - 0xAC00; return k < 0 || k > 11171 ? [c] : [CHO[k/588|0], JUNG[(k%588)/28|0], ...(k%28 ? ['_'+k%28] : [])]; });
function dist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 9;
  let p = [0, ...a.map((_,i) => i+1)];
  for (let j = 1; j <= b.length; j++) {
    const q = [j]; let low = j;
    for (let i = 1; i <= a.length; i++) { q[i] = Math.min(p[i]+1, q[i-1]+1, p[i-1] + (a[i-1] !== b[j-1])); low = Math.min(low, q[i]); }
    if (low > max) return 9; p = q;
  }
  return p[a.length];
}

let index, fuzzy, W;
export function setWords(words) {
  W = words; index = new Map(); fuzzy = [];
  for (const [n, list] of Object.entries(words.names)) for (const s of [n, ...list]) if (s.length > 1) index.set(s, n);
  for (const [s,n] of index) if (/^[가-힣]{2,7}$/.test(s)) fuzzy.push([s, n, jamo(s)]);
}
// 이름에서 가장 뒤에 있는, 그중 가장 긴 재료 말을 고른다: 서울우유 → 우유, 풀무원국산콩두부 → 두부
function match(name) {
  for (let j = name.length; j > 1; j--) for (let i = Math.max(0, j-10); i <= j-2; i++) { const w = name.slice(i,j); if (index.has(w)) return {name:index.get(w), word:w, at:i, sure:true}; }
  const rest = name.replace(FRONT, ''); if (ONE[rest]) return {name:ONE[rest], word:rest, at:name.length-1, sure:true};
  const k = name.slice(-1); if (name.length > 1 && name.length < 12 && TAIL[k] && !NOT_TAIL.test(name)) return {name:TAIL[k], word:k, at:name.length-1, sure:name.length < 7};
  return null;
}
// '뒤김가루'는 김가루가 아니라 튀김가루다: 찾은 말보다 긴 재료가 한 획만 다르면 그쪽을 고른다
function longer(name, m) {
  if (!m || m.at < 1 || m.word.length < 2) return m; const end = m.at + m.word.length;
  for (let l = Math.min(7, end); l > m.word.length; l--) { const j = jamo(name.slice(end-l, end)); for (const [s,n,js] of fuzzy) if (s.length === l && s.endsWith(m.word) && n !== m.name && dist(j, js, 1) === 1) return {name:n, word:s, at:end-l, sure:false}; }
  return m;
}
// 한두 획을 잘못 읽었을 때 비슷한 재료를 찾는다. [재료, 점수, 다른 자모 수, 글자 수]
function near(name) {
  const out = new Map();
  for (let i = 0; i < name.length; i++) for (let l = 2; l <= 7 && i+l <= name.length; l++) {
    if (l === 2 && name.length > 3) continue; // 두 글자는 우연히 비슷한 말이 너무 많다
    const j = jamo(name.slice(i,i+l)), max = l > 3 ? 2 : 1;
    for (const [s,k,js] of fuzzy) { if (s.length !== l) continue; const d = dist(j, js, max); if (d > max) continue; const v = d/js.length - l*.02; if (!out.has(k) || out.get(k)[0] > v) out.set(k, [v,d,l]); }
  }
  return [...out].map(([k,x]) => [k,...x]).sort((a,b) => a[1]-b[1]).slice(0,3);
}

const num = s => { const t = s.replace(/[원#*A-Za-z]+$/,'').replace(/[oO]/g,'0').replace(/[lI|]/g,'1').replace(/[,.·\s]/g,''); return /^-?\d+$/.test(t) ? +t : NaN; };
const isNum = s => /^[-−]?[\d,.\soOlI]+[원#*]?[TFtf]?$/.test(s) && /\d/.test(s);

// 이름에 적힌 무게와 개수: 1.5kg, 100g*4, 10구, 3입
function sizeOf(s) {
  let g = 0, u = '', cnt = 0, many = 1;
  let t = s.replace(/(\d)\s*[kK][gG9q]/g,'$1kg').replace(/(\d)G(?![A-Za-z])/g,'$1g').replace(/㎏/g,'kg').replace(/㎖/g,'ml').replace(/(\d)\s*[mM][lLI1|](?![a-z])/g,'$1ml').replace(/ℓ/g,'L')
    .replace(/\d*\.\d(\d{3})(?=ml|g)/g,' $1'); // '99.9 190ml'가 붙어 읽힌 경우
  let m = t.match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|L|l)(?![a-z])/), len = m ? m[0].length : 0;
  if (m) { g = +m[1] * ({kg:1000, L:1000, l:1000}[m[2]] || 1); u = /^(ml|L|l)$/.test(m[2]) ? 'ml' : 'g'; }
  else if ((m = t.match(/(?<![\d,.])(\d{2,3})9(?=$|[*xX×(])/)) && +m[1] >= 30 && +m[1] % 10 === 0) { g = +m[1]; u = 'g'; len = m[0].length; } // g를 9로 읽은 경우: 2009 → 200g
  else if ((m = t.match(/(?<![\d,.])(\d{2,4})$/)) && +m[1] >= 50 && +m[1] % 10 === 0) { g = +m[1]; u = 'g'; len = m[0].length; }
  else m = null;
  if (m) { const rest = t.slice(m.index + len), x = rest.match(/^\s*[*xX×]\s*(\d{1,2})(?!\d)/); if (x) many = +x[1]; t = t.slice(0,m.index) + ' ' + (x ? rest.slice(x[0].length) : rest); }
  const c = t.match(/(?<![\d,.])(\d{1,3})\s*(구|입|개입|개|봉지|봉|팩|단|송이|마리|미|모|포기|통|매|장|캔|쪽|알|톨|줄기|대|뿌리)/) || t.match(/(?<![\d,.~])[*xX×]\s*(\d{1,2})(?!\d)/);
  if (c) cnt = +c[1];
  return {g, u, many, cnt, by:c ? c[2] || '개' : ''};
}
// 재료마다 쓰는 단위(g, ml, 개, 장)로 바꾼다. sure가 false면 화면에서 양을 확인해 달라고 한다
const PACK = ['즉석밥','참치캔','라면','우동면'];
export function amountOf(name, raw, buy, ING) {
  const u = ING[name].u, z = sizeOf(raw), pc = W.piece[name] || {}, one = W.one[name] || 0, by = {구:'개', 입:'개', 개입:'개', 매:'장', 미:'마리'}[z.by] || z.by; let q = 0, sure = true;
  if (u === 'g' || u === 'ml') {
    if (z.g) q = z.g * z.many * (z.many === 1 && z.cnt > 1 && /봉|팩|개|입|캔/.test(z.by) && z.g < 500 ? z.cnt : 1);
    else if (z.cnt) { const w = pc[by] || (by === '개' && (pc.통 || pc.마리 || pc.모 || pc.포기)); if (w) { q = w*z.cnt; sure = false; } }
  } else if (z.cnt && !/봉|팩|단|통|송이/.test(z.by)) q = z.cnt * (z.many > 1 ? z.many : 1);
  else if (z.many > 1) q = z.many;
  else if (z.cnt && pc[by] && one) { q = Math.round(pc[by]*z.cnt/one); sure = false; }
  else if (z.g && one) { q = PACK.includes(name) ? Math.max(1, z.cnt) : Math.max(1, Math.round(z.g/one)); sure = PACK.includes(name); }
  if (!q || q > 100000) { q = ING[name].p[0][1]; sure = false; }
  if (z.g > 100 && z.g % 5) sure = false; // 286g처럼 드문 숫자는 잘못 읽었을 수 있다
  return {qty:Math.round(q*buy*10)/10, sure};
}

// lines: 화면에 보이는 줄마다 [{s:글자}, …]. 결과는 확인 화면의 행 목록이다
export function parse(lines, ING) {
  let items = [], last = null;
  for (const l of lines) {
    const text = l.map(t => t.s).join(' '), flat = text.replace(/\s/g,'');
    if ((flat.match(HEAD) || []).length >= 2) { items = []; last = null; continue; }
    if (END.test(flat) && items.some(i => i.v.length)) break;
    const app = flat.match(/([\d,]{3,})원\D{0,3}(\d{1,3})개/);
    if (app && last && !/[가-힣]{2,}/.test(flat.replace(/원|개|수량|할인/g,''))) { last.v = [+app[2], num(app[1])*app[2]]; last.app = true; continue; }
    if (OFF.test(flat)) continue;
    // 숫자만 있는 칸과 이름 칸을 나눈다
    const names = [], v = [];
    for (const {s:t} of l) {
      const s = t.trim();
      if (isNum(s)) { const n = num(s); if (!isNaN(n) && Math.abs(n) < 1e7 && !/^\d{8,}$/.test(s.replace(/\s/g,''))) v.push(n); }
      else if (/[가-힣]/.test(s) || /[A-Za-z]{2}/.test(s) || (names.length && !v.length && /^\d+(\.\d+)?\s*(kg|g|ml|L)/i.test(s))) names.push(s);
    }
    if (!names.length) { if (last && !last.v.length && v.length) last.v = v; continue; }
    let raw = names.join(' ').replace(/^[*#\s]+/,'').replace(/^\d{2,3}\s*(?=[가-힣*A-Z(])/,'').replace(/^[*#\s]+/,'').replace(/^\[[^\]]{1,12}\]\s*/,'').trim();
    if (!/[가-힣]/.test(raw)) continue;
    const glued = raw.match(/^(.*?(?:kg|g|ml|L|[입구개봉단]))(\d{1,3},\d{3})$/); // 가격이 이름 끝에 붙어 읽힌 경우
    if (glued) { raw = glued[1]; v.unshift(num(glued[2])); }
    last = {raw, v, c:Math.min(1, ...l.filter(t => names.includes(t.s.trim())).map(t => t.c ?? 1))}; items.push(last);
  }
  const out = []; for (const it of items) { const r = judge(it, ING); if (r) out.push(r); }
  return out;
}

function counted(v, app) { // 산 개수: '단가 수량 금액' 또는 '수량 금액'
  if (app) return v[0]; const total = v.at(-1);
  if (v.length >= 3) { const a = v.at(-3), b = v.at(-2); if (b > 0 && b < 100 && a*b === total) return b; if (a === total) return 1; if (a > 0 && total % a === 0 && total/a < 30) return total/a; return b > 0 && b < 10 ? b : 1; }
  if (v.length === 2) { const a = v[0]; if (a > 0 && a < 100) return a; if (a > 99 && total % a === 0 && total/a < 30) return total/a; }
  return 1;
}

function judge({raw, v, app, c:clear}, ING) {
  const buy = counted(v, app), flat = raw.replace(/\([^)]*\)?/g,'').replace(/\s/g,''), row = {raw, name:'', buy, price:Math.abs(v.at(-1)) || 0, touched:false};
  const drop = why => ({...row, skip:true, why, on:false});
  const put = (n, sure) => { const a = amountOf(n, raw, buy, ING); return {...row, name:n, qty:a.qty, on:true, guess:!sure, qguess:!a.sure || clear < .9 && /\d/.test(raw)}; };
  const ask = (opts, must) => ({...row, name:'', ask:true, opts, qty:0, on:!!must}); // must: 식재료인 건 확실해서 꼭 골라야 한다
  if (NOT_FOOD.test(flat)) return drop('식재료가 아니에요');
  if (SNACK.test(flat)) return drop('간식이나 음료예요');
  const noSize = flat.replace(/\d+(\.\d+)?\s*(kg|g|ml|m[Il1]|L|구|입|개입|개|봉지|봉|팩|단|송이|마리|미|손|모|포기|통|매|장|캔|쪽|알|대|접|박스|box)(?![가-힣A-Za-z])/gi,' ');
  const core = noSize.replace(USE,' ').replace(EXTRA,' ').replace(/[^가-힣A-Za-z]/g,''), full = noSize.replace(/[^가-힣A-Za-z]/g,'');
  if (/참치/.test(core) && !/회|타다키|뱃살|생참치|김밥|마요/.test(core)) return put('참치캔', true);
  if (/김(?!치|밥)[가-힣]*도시락|도시락[가-힣]*김(?!치|밥)/.test(full)) return put('김', true);
  if (/\d{1,2}[구입]/.test(flat) && /란/.test(core) && !/호두|과자|찜/.test(core)) return put('계란', true);
  if (CUT.test(full) && !SEASON.test(full) && !/함박|햄버그/.test(full)) { // 고기: 어떤 동물인지 적혀 있는지 본다
    const hen = /닭|계육/.test(full), duck = /오리(?!지)/.test(full), pig = /돼지|한돈|돈육|^돈|돈(등심|안심|갈비|다짐|다진|민찌|사태|목살|앞|뒷)|포크|삼겹|항정/.test(full), cow = /한우|소고기|쇠고기|우육|육우|호주|미국산|와규|앵거스|척아이|LA|토마호크|채끝|부채|살치|양지|우둔|차돌|우다짐|소갈비|소불고기/i.test(full) || /[(\[]우[)\]]/.test(raw);
    if (hen || duck || pig || cow) return put(hen ? '닭고기' : duck ? '오리고기' : pig ? '돼지고기' : '소고기', true);
    if (/목살|[앞뒷]다리|[앞뒷]다릿|수육/.test(full)) return put('돼지고기', true);
    if (/^(양념)?(등심|안심|갈비|사태|다짐육|다진육|다진고기|민찌|국거리|불고기|장조림|스테이크|정육)/.test(full)) return ask(['소고기','돼지고기','닭고기'], true);
  }
  const m = longer(core, match(core)) || match(full), end = m ? m.at + m.word.length : 0;
  // '찌개두부'는 두부, '두부찌개'는 조리 식품: 뒤에 오는 말이 그 상품이다
  const after = re => { const k = [...core.matchAll(new RegExp(re.source,'g'))].pop(); const to = k ? k.index + k[0].length : -1; return to > end || to === end && end > 0 && k.index <= m.at; };
  if (m && !ING[m.name]) return drop('양념이라 재고에 넣지 않아요');
  if (after(SEASON)) return drop('양념이라 재고에 넣지 않아요');
  if (after(READY)) return drop('조리된 식품이에요');
  if (m) return put(m.name, m.sure);
  if ((!v.length && !sizeOf(raw).g) || full.length < 2) return null; // 가게 이름, 주소 같은 줄
  const c = near(core).filter(x => ING[x[0]]);
  if (c.length && c[0][2] <= 1 && c[0][3] >= 3) return {...put(c[0][0], false), opts:c.length > 1 ? c.map(x => x[0]) : undefined};
  return v.length ? ask(c.map(x => x[0])) : null;
}
