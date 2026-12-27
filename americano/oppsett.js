// Kampoppsett for Americano, 4–24 spillere.
// Én grunnrunde per antall spillere: hver kamp er [a, b, c, d], der a og b møter c og d.
// De neste rundene lages ved å flytte alle ett hakk. Går antallet opp i fire, står siste spiller fast og de andre roterer.
// Rundene er regnet ut slik at alle får like mange kamper, alle møter alle som motstander,
// og ingen har samme makker to ganger.
const GRUNNRUNDE = {
  4:[[3,0,1,2]],
  5:[[0,1,2,4]],
  6:[[0,2,4,5]],
  7:[[0,4,2,3]],
  8:[[7,6,0,4],[3,5,1,2]],
  9:[[0,4,3,5],[7,6,2,8]],
  10:[[0,7,4,8],[5,6,1,3]],
  11:[[0,5,6,9],[3,2,1,10]],
  12:[[11,10,4,8],[1,2,0,5],[6,3,7,9]],
  13:[[0,5,3,6],[2,4,7,11],[10,9,1,8]],
  14:[[0,3,7,9],[6,12,10,11],[1,5,4,13]],
  15:[[0,10,13,14],[8,11,3,9],[5,7,1,12]],
  16:[[15,9,10,11],[14,8,0,3],[7,2,5,13],[12,1,4,6]],
  17:[[0,13,2,12],[6,14,9,15],[4,7,10,11],[8,3,1,16]],
  18:[[0,3,8,10],[12,2,5,6],[17,4,1,13],[9,16,11,15]],
  19:[[0,6,8,17],[4,18,13,14],[15,12,9,16],[5,3,2,10]],
  20:[[19,7,14,18],[5,12,2,3],[6,1,0,9],[16,13,11,17],[15,4,8,10]],
  21:[[0,2,3,6],[18,1,8,13],[9,15,5,17],[7,20,4,14],[12,19,10,11]],
  22:[[0,12,20,21],[14,6,10,17],[5,2,7,11],[16,18,4,13],[9,15,3,8]],
  23:[[0,16,1,20],[15,7,6,17],[5,3,21,22],[4,18,10,13],[14,9,2,12]],
  24:[[23,21,2,22],[20,13,5,14],[1,3,15,19],[6,16,4,9],[7,8,11,17],[0,12,10,18]]
};
export const MIN = 4, MAKS = 24;
const sykluser = n => n % 4 ? n : n - 1;
export const maksBaner = n => Math.max(1, Math.floor(n / 4));
export const kamperHver = n => sykluser(n) * Math.floor(n / 4) * 4 / n;
/** Minste antall runder. Med få baner og mange spillere kan det bli én til. */
export const antallRunder = (n, baner) => Math.ceil(sykluser(n) * Math.floor(n / 4) / Math.min(baner, maksBaner(n)));

export function stokk(liste){
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Gir rundene, med høyst så mange kamper i hver som det er baner: [{kamper:[{lag:[[a,b],[c,d]], poeng:null}], hviler:[…]}]. Tallene er plassen i spillerlista. */
export function lagRunder(n, baner = maksBaner(n)){
  const alle = lagFulle(n);
  if (baner >= maksBaner(n)) return alle;
  // Færre baner enn kamper: de samme kampene spres på flere runder, uten at noen bane står tom uten grunn.
  const mal = antallRunder(n, baner);
  // Går det ikke helt opp, blir det en runde ekstra. Jevn hviling er viktigere.
  let best = null;
  for (let i = 0; i < 100 && best?.length !== mal; i++) {
    const r = spre(n, alle, baner);
    if (!best || r.length < best.length) best = r;
  }
  return best;
}

// De som har spilt minst, og har ventet lengst, går først
function spre(n, alle, baner){
  let igjen = stokk(alle.flatMap(r => r.kamper));
  const spilt = Array(n).fill(0), sist = Array(n).fill(-1), runder = [];
  while (igjen.length) {
    const pris = k => k.lag.flat().reduce((s, i) => s + spilt[i] * 10 + sist[i], 0);
    igjen = igjen.map(k => [pris(k), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const kamper = velgKamper(igjen, baner), opptatt = new Set(kamper.flatMap(k => k.lag.flat()));
    igjen = igjen.filter(k => !kamper.includes(k));
    opptatt.forEach(i => { spilt[i]++; sist[i] = runder.length; });
    runder.push({kamper: stokk(kamper), hviler: [...spilt.keys()].filter(i => !opptatt.has(i))});
  }
  return runder;
}

// Første sett med kamper, i rekkefølge, som fyller alle banene uten at noen må spille to steder
function velgKamper(liste, baner){
  let best = [], forsok = 0;
  (function finn(fra, valgt, opptatt){
    if (valgt.length > best.length) best = valgt;
    for (let i = fra; i < liste.length && best.length < baner && forsok < 3000; i++) {
      forsok++;
      const hvem = liste[i].lag.flat();
      if (!hvem.some(x => opptatt.includes(x))) finn(i + 1, [...valgt, liste[i]], [...opptatt, ...hvem]);
    }
  })(0, [], []);
  return best;
}

function lagFulle(n){
  const m = sykluser(n), hvem = stokk([...Array(n).keys()]);
  const flytt = (x, r) => hvem[n % 4 === 0 && x === n - 1 ? x : (x + r) % m];
  const igjen = stokk([...Array(m).keys()]).map(r => {
    const kamper = stokk(GRUNNRUNDE[n]).map(k => {
      const [a, b, c, d] = k.map(x => flytt(x, r));
      return {lag: stokk([stokk([a, b]), stokk([c, d])]), poeng: null};
    });
    const med = new Set(kamper.flatMap(k => k.lag.flat()));
    return {kamper, hviler: hvem.filter(i => !med.has(i))};
  });
  if (n % 4 === 0) return igjen;
  // Fordel hvilingen jevnt utover, så det er rettferdig også om turneringen avsluttes tidlig
  const hvilt = Array(n).fill(0), runder = [];
  while (igjen.length) {
    const sist = runder.at(-1)?.hviler ?? [];
    const pris = r => r.hviler.reduce((s, i) => s + 10 ** hvilt[i] * 4 + (sist.includes(i) ? 3 : 0), 0);
    let best = 0;
    igjen.forEach((r, i) => { if (pris(r) < pris(igjen[best])) best = i; });
    const [r] = igjen.splice(best, 1);
    r.hviler.forEach(i => hvilt[i]++);
    runder.push(r);
  }
  return runder;
}

/** Tabellen, best først. Snitt per kamp avgjør, så flest seire. Helt like deler plassen. */
export function tabell(t){
  const s = t.navn.map((navn, i) => ({i, navn, poeng: 0, kamper: 0, seire: 0}));
  for (const r of t.runder) for (const k of r.kamper) if (k.poeng) k.lag.forEach((lag, l) => {
    for (const i of lag) { s[i].poeng += k.poeng[l]; s[i].kamper++; if (k.poeng[l] > k.poeng[1 - l]) s[i].seire++; }
  });
  for (const x of s) x.snitt = x.kamper ? x.poeng / x.kamper : 0;
  const likt = (a, b) => Math.abs(a.snitt - b.snitt) < 1e-9 && a.seire === b.seire && !a.kamper === !b.kamper;
  // Den som ikke har spilt, havner nederst
  s.sort((a, b) => !a.kamper - !b.kamper || (Math.abs(b.snitt - a.snitt) < 1e-9 ? 0 : b.snitt - a.snitt) || b.seire - a.seire || a.navn.localeCompare(b.navn, 'nb'));
  s.forEach((x, n) => { x.plass = n && likt(x, s[n - 1]) ? s[n - 1].plass : n + 1; });
  return s;
}
export const ulikt = tab => new Set(tab.map(x => x.kamper)).size > 1;
export const tall = x => x.toLocaleString('nb-NO', {maximumFractionDigits: 1});
