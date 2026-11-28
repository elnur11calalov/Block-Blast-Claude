// Səyahət səviyyələrinin kalibrlənməsi: hər səviyyəni bot ilə dəfələrlə oynayır.
//  • bot limitsiz gedişlə səviyyəni kifayət qədər tez-tez keçə bilmirsə — "ease" artırılır (0..3)
//  • gediş limiti = 75-ci persentil × 1.15 + 1 (orta oyunçu 1-2★, yaxşı oyunçu 3★ qazanır)
// İşlətmək: node tools/calibrate-levels.mjs  → www/js/levels-data.js yenilənir
import { writeFileSync } from 'node:fs';
import { buildLevel, TOTAL_LEVELS } from '../www/js/levels.js';
import { stats } from './adv-bot.mjs';

const RUNS = Number(process.env.RUNS || 28);
const moves = [];
const ease = [];
const report = [];
for (let n = 1; n <= TOTAL_LEVELS; n++) {
  let e = 0;
  let st;
  let lv;
  for (; e <= 4; e++) {
    lv = buildLevel(n, e);
    st = stats(lv, RUNS, 200);
    const target = lv.boss ? 0.7 : lv.hard ? 0.75 : 0.85;
    if (st.winRate >= target) break;
  }
  e = Math.min(e, 4);
  const m = Math.max(10, Math.min(70, Math.ceil(st.p75 * 1.15 + 1)));
  // limit daxilində botun qələbə faizi
  const within = st.wins.filter((w) => w <= m).length / RUNS;
  moves.push(m);
  ease.push(e);
  report.push({ n, e, m, win: st.winRate, within, med: st.median, fails: st.fails, goals: lv.goals.map((g) => g.t + ':' + g.n).join(' ') });
  process.stdout.write(`${n}`.padStart(4) + ` e${e} moves ${String(m).padStart(2)} win ${st.winRate.toFixed(2)} within ${within.toFixed(2)} med ${st.median} ${JSON.stringify(st.fails)} ${report.at(-1).goals}\n`);
}
const src = `// Bot ilə kalibrlənmiş gediş limitləri və yüngülləşdirmə (tools/calibrate-levels.mjs yaradır — əllə dəyişməyin)
// ${TOTAL_LEVELS} səviyyə, hər biri ${RUNS} dəfə oynanılıb
export const LEVEL_MOVES = [${moves.join(', ')}];
export const LEVEL_EASE = [${ease.join(', ')}];
`;
writeFileSync(new URL('../www/js/levels-data.js', import.meta.url), src);
const hard = report.filter((r) => r.within < 0.6);
console.log(`\nlimit daxilində bot qələbəsi < 60%: ${hard.length} səviyyə`, hard.map((r) => r.n).join(','));
console.log('orta limit daxili qələbə:', (report.reduce((a, r) => a + r.within, 0) / report.length).toFixed(2));
