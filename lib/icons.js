// ISO 17840 그림기호를 알아보기 쉽게 단순화해 직접 그린 것. 실제 시트의 기호와 세부 모양이 조금 다를 수 있다.
const bolt = (x = 24, y = 24, s = 1, f = '#111') => `<path transform="translate(${x} ${y}) scale(${s})" d="M3-14-8 3h6l-3 11L8-4H1z" fill="${f}"/>`;
const box = (f, c = '') => `<rect x="4" y="4" width="40" height="40" rx="3" fill="${f}" stroke="#111" stroke-width="1.5"/>${c}`;
const cells = `<path d="M9 17h30v20H9zM24 17v20M13 17v-4h6v4M29 17v-4h6v4M13 24h6M16 21v6M29 24h6" fill="none" stroke="#111" stroke-width="2"/>`;
const cap = `<path d="M8 24h12M28 24h12M20 13v22M28 13v22" stroke="#111" stroke-width="3" fill="none"/>`;
const red = c => `<rect x="4" y="15" width="40" height="18" rx="6" fill="#fff" stroke="#e3231b" stroke-width="3"/>${c}`;
const I = {
  airbag: '<ellipse cx="24" cy="24" rx="13" ry="20" fill="#5a5aff" stroke="#22229a" stroke-width="1.5"/>',
  inflator: red('<path d="M10 20h23v8H10zM33 22h5v4h-5" fill="#5a5aff" stroke="#22229a"/>'),
  belt: '<rect x="13" y="5" width="22" height="38" rx="5" fill="#fff" stroke="#e3231b" stroke-width="3"/><path d="M20 11h8v13h-8z" fill="#8c2f8c"/><circle cx="24" cy="32" r="6.5" fill="#8c2f8c"/>',
  strut: red('<path d="M10 24h10" stroke="#148a14" stroke-width="3"/><rect x="19" y="19.5" width="19" height="9" fill="#3ce43c" stroke="#148a14"/>'),
  srs: box('#ffee00', '<path d="M10 17h8l4-6v12l-4-6M22 17h16M8 33h6l3-5 4 10 4-10 4 10 3-5h7" fill="none" stroke="#111" stroke-width="2.2"/>'),
  strong: '<rect x="4" y="13" width="40" height="22" fill="#0e8080" stroke="#064b4b"/>',
  special: '<rect x="8" y="8" width="32" height="32" fill="#fff" stroke="#111" stroke-width="3"/>',
  roll: '<path d="M36 10H22a14 14 0 0 0 0 28h14" fill="none" stroke="#e3231b" stroke-width="13"/><path d="M35 10H22a14 14 0 0 0 0 28h13" fill="none" stroke="#fff" stroke-width="8.5"/><path d="M34 10H22a14 14 0 0 0 0 28h12" fill="none" stroke="#2dbf2d" stroke-width="5"/>',
  ped: box('#fff', '<path d="M7 36c2-7 6-8 12-8h4l5-6h8c4 0 5 5 5 10v4z" fill="none" stroke="#111" stroke-width="2"/><circle cx="17" cy="37" r="3.5"/><circle cx="35" cy="37" r="3.5"/><circle cx="14" cy="11" r="3"/><path d="m15 15 6 5 5-2M21 20l-3 6" fill="none" stroke="#e3231b" stroke-width="3"/>'),
  bat: box('#ffee00', cells), hvbat: box('#ff9900', cells), cap: box('#ffee00', cap), hvcap: box('#ff9900', cap),
  hv: box('#ff9900', bolt()),
  cable: '<path d="M4 33c9 0 7-18 17-18s7 18 23 11" fill="none" stroke="#a85f00" stroke-width="8"/><path d="M4 33c9 0 7-18 17-18s7 18 23 11" fill="none" stroke="#ff9900" stroke-width="5.5"/>',
  cut: box('#ff9900', '<circle cx="16" cy="33" r="4" fill="none" stroke="#111" stroke-width="2.5"/><circle cx="31" cy="35" r="4" fill="none" stroke="#111" stroke-width="2.5"/><path d="M18 30 33 11M30 31 21 11" stroke="#111" stroke-width="3"/>'),
  lvcut: box('#ff9900', '<rect x="12" y="10" width="24" height="28" fill="#ffee00" stroke="#111" stroke-width="2"/><circle cx="18" cy="31" r="2.5"/><circle cx="30" cy="31" r="2.5"/><path d="m18 30 10-14" stroke="#111" stroke-width="2.5"/>'),
  fuse: box('#ff9900', '<rect x="13" y="9" width="22" height="16" fill="#ffee00" stroke="#111" stroke-width="2"/><path d="M17 17h14M19 25v13M29 25v13" stroke="#111" stroke-width="2.5"/>'),
  scissor: '<rect x="2" y="15" width="44" height="18" fill="#ffee00" stroke="#111" stroke-width="1.5"/><path d="M5 24h38" stroke="#111" stroke-dasharray="4 3" stroke-width="1.5"/><circle cx="17" cy="29" r="2.6" fill="none" stroke="#111" stroke-width="2"/><circle cx="17" cy="19" r="2.6" fill="none" stroke="#111" stroke-width="2"/><path d="m19 28 13-9M19 20l13 9" stroke="#111" stroke-width="2.2"/>',
  fuel: '<path d="M12 14h18l6-7h4v5l-5 5v23a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z" fill="#2bea2b" stroke="#0c7a0c" stroke-width="1.8"/>',
  gas: '<rect x="14" y="4" width="20" height="40" rx="10" fill="#2bea2b" stroke="#0c7a0c" stroke-width="1.8"/>',
  valve: '<rect x="4" y="11" width="40" height="26" fill="#2bea2b" stroke="#0c7a0c" stroke-width="1.8"/><path d="m10 17 28 14V17L10 31z" fill="none" stroke="#0b4d0b" stroke-width="2.2"/>',
  warn: '<path d="M24 5 45 42H3z" fill="#ffd21f" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/>' + bolt(24, 29, .75),
  water: '<circle cx="24" cy="24" r="19" fill="#0b63b0"/><path d="M12 33 27 18l4 4-13 14zM31 15c4-2 6 0 6 0M34 21c4 0 4 3 4 3M28 11c1-3 4-2 4-2" fill="#fff" stroke="#fff" stroke-width="2"/>',
  ir: box('#fff', '<path d="M9 17h18v14H9zM27 22l5-4v12l-5-4" fill="none" stroke="#111" stroke-width="2"/><path d="M36 15c4 5 4 13 0 18" fill="none" stroke="#e3231b" stroke-width="2.5"/>'),
};
export const icon = n => `<svg viewBox="0 0 48 48" aria-hidden="true">${I[n]}</svg>`;

// 동력원 표시 (ISO 17840-4의 마름모 방식을 단순화)
const P = { G: ['#d62a1e', '#fff', ''], E: ['#ff9900', '#111', ''], H: ['#ff9900', '#111', ''], F: ['#7fd0f5', '#111', 'H₂'], C: ['#2bd62b', '#111', 'CNG'], L: ['#2bd62b', '#111', 'LPG'], N: ['#e8f6ff', '#111', 'LNG'], A: ['#fff', '#111', '전체'] };
export const PT = { G: '휘발유·경유', E: '전기', H: '하이브리드', F: '수소', C: 'CNG', L: 'LPG', N: 'LNG', A: '여러 동력' };
// 휘발유·경유 차: 원본 자료가 두 연료를 나누지 않으므로 글자 대신 주유기 그림을 쓴다.
const pump = '<path d="M16.500 33V17.500a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2V33" fill="#fff"/><path d="M14.800 33.300h14.400" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/><path d="M19 18.300h6v4.400h-6z" fill="#d62a1e"/><path d="M27.500 25.500h1.300a1.700 1.700 0 0 1 1.700 1.700v2a1.600 1.600 0 0 0 3.200 0v-7.700l-3-3" fill="none" stroke="#fff" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/>';
export function diamond(p) {
  const [bg, fg, t] = P[p], half = p === 'H' ? '<path d="M24 2 2 24l22 22z" fill="#d62a1e"/>' : '';
  return `<svg class="dia" viewBox="0 0 48 48" role="img" aria-label="${PT[p]}"><path d="M24 2 46 24 24 46 2 24z" fill="${bg}"/>${half}<path d="M24 2 46 24 24 46 2 24z" fill="none" stroke="#111" stroke-width="1.6"/>${t ? `<text x="24" y="${t.length > 2 ? 28 : 30}" text-anchor="middle" font-size="${t.length > 2 ? 12.5 : 17}" font-weight="800" fill="${fg}">${t}</text>` : p === 'G' ? pump : bolt(24, 24, 1.05, '#111')}</svg>`;
}

export const LEGEND = [
  ['탑승자 보호장치 — 자르거나 누르지 말 것', [['airbag', '에어백'], ['inflator', '에어백 가스발생기', '압축가스. 절단하면 터질 수 있음'], ['belt', '안전벨트 프리텐셔너'], ['srs', '에어백 제어장치 (SRS)'], ['roll', '전복 보호장치', '자동 롤바'], ['ped', '보행자 보호장치', '보닛 들림·외부 에어백']]],
  ['고전압 — 주황색', [['hvbat', '고전압 배터리'], ['hv', '고전압 부품'], ['cable', '고전압 케이블'], ['cut', '고전압 차단장치'], ['lvcut', '고전압을 끊는 저전압 장치'], ['fuse', '고전압 차단용 퓨즈박스'], ['hvcap', '울트라 커패시터, 고전압']]],
  ['저전압 — 노란색', [['bat', '12V 배터리'], ['cap', '울트라 커패시터, 저전압'], ['scissor', '케이블 절단 위치']]],
  ['연료·가스 — 초록색', [['fuel', '연료탱크'], ['gas', '가스탱크', 'LPG·CNG·수소'], ['valve', '안전밸브']]],
  ['차체', [['strong', '고강도 보강 부위', '절단이 어려운 강판'], ['strut', '가스 스트럿 · 압축 스프링', '화재 때 튀어 나갈 수 있음'], ['special', '특별 주의 부위']]],
  ['화재', [['warn', '고전압 경고'], ['water', '물로 진화'], ['ir', '열화상 카메라 사용']]],
];
