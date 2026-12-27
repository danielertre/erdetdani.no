// Tegner resultatbildet: pallen øverst og hele tabellen under.
import {ulikt, tall} from './oppsett.js';
const B = 1080, BLA = '#1b4b9b', MORK = '#0f2c60', BALL = '#d9ee3f';
const SKRIFT = 'Bahnschrift,"DIN Alternate","Avenir Next",Roboto,system-ui,sans-serif';

export function tegn(tab, t){
  const snitt = ulikt(tab), rad = 66, topp = 1010, H = topp + 74 + tab.length * rad + 70;
  const c = document.createElement('canvas'); c.width = B; c.height = H;
  const g = c.getContext('2d');
  const font = (px, vekt = 700) => { g.font = `${vekt} ${px}px ${SKRIFT}`; };
  function tekst(s, x, y, px, {farge = '#fff', just = 'left', vekt = 700, maks = 1e4, min = px * .6} = {}){
    s = String(s); font(px, vekt);
    while (px > min && g.measureText(s).width > maks) font(--px, vekt);
    if (g.measureText(s).width > maks) { const b = [...s]; while (b.length && g.measureText(b.join('') + '…').width > maks) b.pop(); s = b.join('').trimEnd() + '…'; }
    g.fillStyle = farge; g.textAlign = just; g.fillText(s, x, y);
  }
  const strek = (x1, y1, x2, y2, b = 5) => { g.strokeStyle = '#ffffff'; g.lineWidth = b; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };

  g.fillStyle = BLA; g.fillRect(0, 0, B, H);
  g.globalAlpha = .28; strek(0, 270, B, 270); g.globalAlpha = 1;

  tekst(t.tittel || 'Americano', 60, 142, 104, {maks: B - 120, min: 44});
  const spilt = t.runder.flatMap(r => r.kamper).filter(k => k.poeng).length;
  const dato = new Date(t.t).toLocaleDateString('nb-NO', {day: 'numeric', month: 'long', year: 'numeric'});
  tekst(`${t.tittel ? 'Americano, ' : ''}${dato}, ${t.navn.length} spillere, ${spilt} ${spilt === 1 ? 'kamp' : 'kamper'} til ${t.poeng} poeng`, 62, 206, 34, {vekt: 400, maks: B - 124});

  // Pallen: 2, 1, 3
  const bredde = 320;
  for (const [plass, x, h] of [[2, 60, 250], [1, 380, 350], [3, 700, 180]]) {
    const y = topp - h, midt = x + bredde / 2;
    g.fillStyle = plass === 1 ? BALL : plass === 2 ? '#f4f7fb' : '#b9cdec';
    g.fillRect(x, y, bredde, h);
    tekst(plass, midt, y + (plass === 3 ? 134 : 150), plass === 1 ? 160 : 130, {farge: MORK, just: 'center'});
    const pa = tab.filter(x => x.plass === plass && x.kamper);
    if (!pa.length) continue;
    const vist = pa.length > 4 ? pa.slice(0, 3) : pa;
    const linjer = [...vist.map(p => p.navn), ...(pa.length > 4 ? [`+ ${pa.length - 3} til`] : [])];
    // Et langt navn alene på trinnet går over to linjer
    font(50);
    if (linjer.length === 1 && linjer[0].includes(' ') && g.measureText(linjer[0]).width > bredde - 24) {
      const ord = linjer[0].split(' '), siste = ord.pop();
      linjer.splice(0, 1, ord.join(' '), siste);
    }
    const px = linjer.length === 1 ? 56 : linjer.length === 2 ? 46 : 36;
    tekst(snitt ? `${tall(pa[0].snitt)} i snitt` : `${pa[0].poeng} poeng`, midt, y - 26, 36, {just: 'center', vekt: 400, maks: bredde - 24});
    linjer.forEach((n, i) => tekst(n, midt, y - 84 - (linjer.length - 1 - i) * px * 1.12, px, {just: 'center', maks: bredde - 24}));
  }

  g.fillStyle = MORK; g.fillRect(0, topp, B, H - topp);
  const kol = snitt ? [610, 760, 890, 1020] : [700, 860, 1020];
  const hode = snitt ? ['Kamper', 'Seire', 'Poeng', 'Snitt'] : ['Kamper', 'Seire', 'Poeng'];
  hode.forEach((s, i) => tekst(s, kol[i], topp + 58, 28, {farge: '#b9cdec', just: 'right', vekt: 400}));
  tab.forEach((x, i) => {
    const y = topp + 74 + i * rad;
    if (i) { g.globalAlpha = .18; strek(60, y, B - 60, y, 2); g.globalAlpha = 1; }
    tekst(x.kamper ? x.plass : '–', 60, y + 46, 36, {farge: x.plass <= 3 && x.kamper ? BALL : '#b9cdec'});
    tekst(x.navn, 130, y + 46, 36, {maks: kol[0] - 130 - 120});
    const v = [x.kamper, x.seire, x.poeng, ...(snitt ? [tall(x.snitt)] : [])];
    v.forEach((s, j) => tekst(s, kol[j], y + 46, 36, {just: 'right', vekt: j === v.length - 1 ? 700 : 400}));
  });
  tekst('erdetdani.no/americano', B / 2, H - 24, 26, {farge: '#b9cdec', just: 'center', vekt: 400});
  return new Promise((ok, nei) => c.toBlob(b => b ? ok(b) : nei(new Error('bilde')), 'image/png'));
}
