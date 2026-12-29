// Regnskapet for Yaniv. Alt regnes ut fra rundene, så en gammel runde kan rettes uten at noe annet må endres.
export const MIN = 2, MAKS = 8, STRAFF = 30;

/** Poengene i én celle. En celle er {p: poeng på hånda, a: tok assaf}, eller null for den som ikke var med. */
export const verdi = c => c ? c.p + (c.a ? STRAFF : 0) : 0;

/**
 * Regner ut stillingen for spillet {navn, runder, grense, utslag, halver}.
 * utslag: den som går over grensen er ute, og resten spiller videre. Ellers er spillet slutt når noen går over.
 * halver: den som lander nøyaktig på 50, 100, 150 …, får summen halvert.
 */
export function regn(t){
  const s = t.navn.map((navn, i) => ({i, navn, sum: 0, ute: null}));   // ute: runden spilleren røk ut i
  const rader = t.runder.map((r, nr) => s.map(x => {
    if (x.ute !== null) return {ute: true};
    const c = r[x.i];
    x.sum += verdi(c);
    const halvert = t.halver && verdi(c) > 0 && x.sum % 50 === 0;
    if (halvert) x.sum /= 2;
    if (t.utslag && x.sum > t.grense) x.ute = nr;
    return {poeng: verdi(c), assaf: !!c?.a, mangler: !c, halvert, sum: x.sum};
  }));
  const inne = s.filter(x => x.ute === null);
  const slutt = t.utslag ? inne.length < 2 : s.some(x => x.sum > t.grense);
  // Best først: de som er med, så de som holdt ut lengst. Lavest sum er best.
  const varighet = x => x.ute ?? Infinity;
  const likt = (a, b) => varighet(a) === varighet(b) && a.sum === b.sum;
  const liste = [...s].sort((a, b) => likt(a, b) ? a.i - b.i : varighet(a) === varighet(b) ? a.sum - b.sum : varighet(b) > varighet(a) ? 1 : -1);
  liste.forEach((x, n) => { x.plass = n && likt(x, liste[n - 1]) ? liste[n - 1].plass : n + 1; });
  return {spillere: s, rader, liste, slutt};
}

/** Hvem som er med i runde nr, altså ikke røk ut i en tidligere runde. */
export const medI = (t, nr) => regn({...t, runder: t.runder.slice(0, nr)}).spillere.filter(x => x.ute === null).map(x => x.i);

/**
 * Tolker det som er skrevet inn: felt[i] = {tekst, a}. Ett tomt felt er greit, det er vinneren av runden med 0 poeng.
 * Gir {runde} eller {feil, hvem}.
 */
export function tolk(felt, med, navn){
  const ugyldig = med.find(i => felt[i].tekst.trim() && !/^\d{1,3}$/.test(felt[i].tekst.trim()));
  if (ugyldig !== undefined) return {feil: `Poengene til ${navn[ugyldig]} må være et helt tall.`, hvem: ugyldig};
  const tomme = med.filter(i => !felt[i].tekst.trim());
  const straffet = tomme.find(i => felt[i].a);
  if (straffet !== undefined) return {feil: `Skriv også hva ${navn[straffet]} hadde på hånda.`, hvem: straffet};
  if (tomme.length > 1) return {feil: `Mangler poeng for ${tomme.map(i => navn[i]).join(', ')}.`, hvem: tomme[0]};
  return {runde: felt.map((f, i) => med.includes(i) ? {p: Number(f.tekst.trim() || 0), a: !!f.a} : null)};
}
