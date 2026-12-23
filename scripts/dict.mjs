// 용어집(lib/glossary.js)과 장 제목 규칙을 JSON으로 내보낸다. 번역 도구가 이 값을 가장 먼저 쓴다.
import { DICT, SECTIONS } from '../lib/glossary.js';
process.stdout.write(JSON.stringify({ words: Object.fromEntries(DICT), sections: SECTIONS.map(s => s[2].source) }));
