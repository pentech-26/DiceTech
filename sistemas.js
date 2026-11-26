// DiceTech · sistemas de rol: controles, dados que se tiran y lectura del resultado por edición.
// Sin dependencias: se puede probar con Node. Los textos llegan en `t` (textos.js).
//
// Cada sistema:
//   ediciones: lista de ids;   porDefecto: edición inicial
//   campos(ed, e): controles   { id, tipo: 'num'|'seg'|'sw', et: clave de texto, min, max, paso, def, signo, vacio, ops }
//   tipos(e, ed, conf): dados a tirar
//   resumen(e, ed, t): texto corto para «Tu tirada»
//   evalua(dados, e, ed, t, conf): { num, n, tit, det, confirmar }
//      dados = [{ tipo, valor }] en el mismo orden que tipos(); n = critico|especial|exito|fallo|pifia|sucio|''

const f = (s, p = {}) => s.replace(/\{(\w+)\}/g, (_, k) => (k in p ? p[k] : ''));
const sg = n => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '+0');
const d10 = v => (v === 0 ? 10 : v);                       // la cara «0» del d10 vale 10
const cifra = r => String(r === 100 ? '00' : r).padStart(2, '0');
const d100 = dados => {                                   // primer dado de decenas + el de unidades
  const r = dados[0].valor * 10 + dados[dados.length - 1].valor;
  return r === 0 ? 100 : r;
};
const repite = (tipo, n) => Array.from({ length: Math.max(0, n) }, () => tipo);

/* ─────────── La Llamada de Cthulhu ─────────── */
const cth = {
  ediciones: ['clasica', '7'],
  porDefecto: 'clasica',
  campos(ed) {
    const c = [{ id: 'hab', tipo: 'num', et: 'habilidad', min: 1, max: 99, paso: 1, def: 50, ancho: ed !== '7' }];
    if (ed === '7') {
      c.push({ id: 'bp', tipo: 'num', et: 'bonifPenal', min: -2, max: 2, paso: 1, def: 0, signo: true });
      c.push({ id: 'dif', tipo: 'seg', et: 'dificultad', def: 'n', ancho: true, ops: [['n', 'difNormal'], ['d', 'difDificil'], ['e', 'difExtrema']] });
    }
    return c;
  },
  tipos(e, ed) { return [...repite('d00', 1 + (ed === '7' ? Math.abs(e.bp) : 0)), 'd10']; },
  resumen(e, ed, t) {
    let s = `d100 · ${t.habilidad} ${e.hab} %`;
    if (ed === '7') {
      if (e.bp) s += ` · ${e.bp > 0 ? t.dadoBonif : t.dadoPenal} ×${Math.abs(e.bp)}`;
      if (e.dif !== 'n') s += ` · ${t[e.dif === 'd' ? 'difDificil' : 'difExtrema']}`;
    }
    return s;
  },
  evalua(dados, e, ed, t) {
    const h = e.hab;
    if (ed !== '7') {                                       // 1.ª a 6.ª edición
      const r = d100(dados);
      const n = r === 1 ? 'critico' : r === 100 ? 'pifia' : r <= Math.floor(h / 5) ? 'especial' : r <= h ? 'exito' : 'fallo';
      return { num: cifra(r), n, tit: t[n], det: f(t.umbral, { h, e: cifra(Math.max(1, Math.floor(h / 5))) }) };
    }
    // 7.ª edición: dados de bonificación / penalización, éxitos normal, difícil y extremo
    const u = dados[dados.length - 1].valor;
    const decenas = dados.slice(0, -1).map(d => d.valor);
    const opciones = decenas.map(d => { const r = d * 10 + u; return r === 0 ? 100 : r; });
    const r = e.bp > 0 ? Math.min(...opciones) : e.bp < 0 ? Math.max(...opciones) : opciones[0];
    const pifia = h < 50 ? r >= 96 : r === 100;
    const nivel = r === 1 ? 4 : pifia ? -1 : r <= Math.floor(h / 5) ? 3 : r <= Math.floor(h / 2) ? 2 : r <= h ? 1 : 0;
    const pide = { n: 1, d: 2, e: 3 }[e.dif];
    const nombres = { 1: t.exitoNormal, 2: t.exitoDificil, 3: t.exitoExtremo };
    let det = `${t.habilidad} ${h} % · ½ ${Math.floor(h / 2)} · ⅕ ${Math.floor(h / 5)}`;
    if (decenas.length > 1) det = `${t.decenas}: ${decenas.map(d => d ? d + '0' : '00').join(', ')} → ${cifra(r)} · ` + det;
    if (nivel === 4) return { num: cifra(r), n: 'critico', tit: t.critico, det };
    if (nivel === -1) return { num: cifra(r), n: 'pifia', tit: t.pifia, det };
    if (nivel >= pide) return { num: cifra(r), n: nivel >= 2 ? 'especial' : 'exito', tit: nombres[nivel], det };
    const tenia = nivel ? nombres[nivel] : t.fallo;
    return { num: cifra(r), n: 'fallo', tit: t.fallo, det: nivel ? f(t.necesitabas, { x: nombres[pide], y: tenia }) + ' · ' + det : det };
  }
};

/* ─────────── Dungeons & Dragons ─────────── */
const dnd = {
  ediciones: ['ad', '3', '4', '5'],
  porDefecto: '5',
  campos(ed, e) {
    if (ed === 'ad') {
      const c = [{ id: 'tipo', tipo: 'seg', et: 'tirada', def: 'a', ancho: true, ops: [['a', 'ataque'], ['p', 'caracteristica']] }];
      if ((e.tipo || 'a') === 'a') {
        c.push({ id: 'gac0', tipo: 'num', et: 'gac0', min: 1, max: 25, paso: 1, def: 20 });
        c.push({ id: 'ca', tipo: 'num', et: 'caObjetivo', min: -10, max: 10, paso: 1, def: 10, signo: true });
        c.push({ id: 'mod', tipo: 'num', et: 'mod', min: -20, max: 20, paso: 1, def: 0, signo: true });
      } else c.push({ id: 'car', tipo: 'num', et: 'valorCar', min: 1, max: 25, paso: 1, def: 12 });
      return c;
    }
    const c = [
      { id: 'tipo', tipo: 'seg', et: 'tirada', def: 'p', ancho: true, ops: [['p', 'prueba'], ['a', 'ataque']] },
      { id: 'mod', tipo: 'num', et: 'mod', min: -20, max: 30, paso: 1, def: 0, signo: true },
      { id: 'cd', tipo: 'num', et: (e.tipo === 'a' ? 'caObjetivo' : 'cd'), min: 0, max: 40, paso: 1, def: 0, vacio: 0 }
    ];
    if (ed === '5') c.push({ id: 'adv', tipo: 'seg', et: 'ventajaT', def: 'n', ancho: true, ops: [['d', 'desventaja'], ['n', 'normal'], ['v', 'ventaja']] });
    if (ed === '3' && e.tipo === 'a') c.push({ id: 'rango', tipo: 'seg', et: 'rangoCrit', def: 20, ancho: true, ops: [[20, '20'], [19, '19-20'], [18, '18-20'], [17, '17-20'], [15, '15-20']] });
    return c;
  },
  tipos(e, ed, conf) { return !conf && ed === '5' && e.adv !== 'n' ? ['d20', 'd20'] : ['d20']; },
  resumen(e, ed, t) {
    if (ed === 'ad') return e.tipo === 'p' ? `d20 ≤ ${e.car}` : `d20 ${sg(e.mod)} · ${t.gac0} ${e.gac0} · ${t.caCorta} ${e.ca}`;
    let s = `d20 ${sg(e.mod)}`;
    if (e.cd) s += ` · ${e.tipo === 'a' ? t.caCorta : t.cdCorta} ${e.cd}`;
    if (ed === '5' && e.adv !== 'n') s += ` · ${t[e.adv === 'v' ? 'ventaja' : 'desventaja']}`;
    if (e.tipo === 'a') s += ` · ${t.ataque}`;
    return s;
  },
  evalua(dados, e, ed, t, conf) {
    const ds = dados.map(d => d.valor);
    if (ed === 'ad') {
      const d = ds[0];
      if (e.tipo === 'p') {                                 // prueba de característica: d20 igual o por debajo
        const ok = d <= e.car;
        return { num: d, n: ok ? 'exito' : 'fallo', tit: ok ? t.exitoT : t.fallo, det: `d20 ${d} ≤ ${e.car}` };
      }
      const obj = e.gac0 - e.ca, tot = d + e.mod;            // GAC0 menos la CA del objetivo
      const det = `d20 ${d} ${sg(e.mod)} = ${tot} · ${t.necesita} ${obj} (${t.gac0} ${e.gac0} − ${t.caCorta} ${e.ca})`;
      if (d === 20) return { num: tot, n: 'critico', tit: t.impacta, det: t.nat20 + ' · ' + det };
      if (d === 1) return { num: tot, n: 'pifia', tit: t.falla, det: t.nat1 + ' · ' + det };
      return { num: tot, n: tot >= obj ? 'exito' : 'fallo', tit: tot >= obj ? t.impacta : t.falla, det };
    }
    let d = ds[0], txtD = `d20 ${d}`;
    if (ds.length > 1) {                                    // ventaja / desventaja (5.ª)
      d = e.adv === 'v' ? Math.max(...ds) : Math.min(...ds);
      txtD = `d20 (${ds.join(', ')} → ${d})`;
    }
    const tot = d + e.mod, ataque = e.tipo === 'a';
    let det = `${txtD} ${sg(e.mod)}`;
    if (e.cd) det += ` · ${ataque ? t.caCorta : t.cdCorta} ${e.cd}`;
    if (conf) {                                             // 3.ª / 3.5: tirada de confirmación del crítico
      const ok = d !== 1 && (d === 20 || !e.cd || tot >= e.cd);
      return { num: tot, n: ok ? 'critico' : 'exito', tit: ok ? t.critConf : t.critNoConf, det: `${t.confirmacion} · ${det}` };
    }
    if (ataque && d === 20) {
      if (ed === '3' && d >= e.rango) return { num: tot, n: 'especial', tit: t.amenaza, det: t.nat20 + ' · ' + det, confirmar: true };
      return { num: tot, n: 'critico', tit: t.critico, det: t.nat20 + ' · ' + det };
    }
    if (ataque && d === 1) return { num: tot, n: 'pifia', tit: t.falla, det: t.nat1 + ' · ' + det };
    if (!e.cd) {                                            // sin CD: solo el total
      if (ataque && ed === '3' && d >= e.rango) return { num: tot, n: 'especial', tit: t.amenaza, det, confirmar: true };
      const nota = d === 20 ? t.nat20 : d === 1 ? t.nat1 : '';
      return { num: tot, n: d === 20 ? 'critico' : d === 1 ? 'pifia' : '', tit: nota || t.total, det };
    }
    const ok = tot >= e.cd;
    if (ok && ataque && ed === '3' && d >= e.rango) return { num: tot, n: 'especial', tit: t.amenaza, det, confirmar: true };
    const tit = ataque ? (ok ? t.impacta : t.falla) : (ok ? t.exitoT : t.fallo);
    return { num: tot, n: ok ? 'exito' : 'fallo', tit, det: (d === 20 ? t.nat20 + ' · ' : d === 1 ? t.nat1 + ' · ' : '') + det };
  }
};

/* ─────────── Vampiro: La Mascarada ─────────── */
const vam = {
  ediciones: ['12', 'rev', 'v20', 'v5'],
  porDefecto: 'v5',
  campos(ed) {
    const c = [{ id: 'dados', tipo: 'num', et: 'dadosT', min: 1, max: 15, paso: 1, def: 5 }];
    if (ed === 'v5') {
      c.push({ id: 'dif', tipo: 'num', et: 'dificultad', min: 0, max: 10, paso: 1, def: 0, vacio: 0 });
      c.push({ id: 'hambre', tipo: 'num', et: 'hambre', min: 0, max: 5, paso: 1, def: 0, ancho: true });
    } else {
      c.push({ id: 'dif', tipo: 'num', et: 'dificultad', min: 2, max: 10, paso: 1, def: 6 });
      if (ed === 'v20') c.push({ id: 'esp', tipo: 'sw', et: 'especialidad', def: false, ancho: true });
    }
    return c;
  },
  tipos(e, ed) {
    if (ed !== 'v5') return repite('d10n', e.dados);
    const h = Math.min(e.hambre, e.dados);
    return [...repite('d10n', e.dados - h), ...repite('d10h', h)];
  },
  resumen(e, ed, t) {
    let s = `${e.dados} d10`;
    if (ed === 'v5') { if (e.hambre) s += ` · ${t.hambre} ${Math.min(e.hambre, e.dados)}`; if (e.dif) s += ` · ${t.difCorta} ${e.dif}`; }
    else { s += ` · ${t.difCorta} ${e.dif}`; if (e.esp) s += ` · ${t.especialidad}`; }
    return s;
  },
  evalua(dados, e, ed, t) {
    const vs = dados.map(d => d10(d.valor));
    const lista = (arr) => arr.slice().sort((a, b) => b - a).join(', ');
    const exitos = n => (n === 1 ? t.unExito : f(t.nExitos, { n }));
    if (ed === 'v5') {
      const normales = dados.filter(d => d.tipo !== 'd10h').map(d => d10(d.valor));
      const hambre = dados.filter(d => d.tipo === 'd10h').map(d => d10(d.valor));
      const s = vs.filter(v => v >= 6).length, diez = vs.filter(v => v === 10).length;
      const parejas = Math.floor(diez / 2), total = s + parejas * 2;
      const critico = parejas > 0, sucio = critico && hambre.includes(10);
      const gana = e.dif ? total >= e.dif : total > 0;
      let det = `${t.dadosT}: ${lista(normales) || '—'}`;
      if (hambre.length) det += ` · ${t.hambre}: ${lista(hambre)}`;
      if (e.dif) det += ` · ${t.difCorta} ${e.dif}` + (gana ? ` · ${t.margen} ${total - e.dif}` : '');
      if (gana) {
        if (sucio) return { num: total, n: 'sucio', tit: t.critSucio, det: exitos(total) + ' · ' + det };
        if (critico) return { num: total, n: 'critico', tit: t.critico, det: exitos(total) + ' · ' + det };
        return { num: total, n: 'exito', tit: exitos(total), det };
      }
      if (hambre.includes(1)) return { num: total, n: 'pifia', tit: t.falloBestial, det: exitos(total) + ' · ' + det };
      return { num: total, n: 'fallo', tit: total ? t.fallo : t.falloTotal, det: exitos(total) + ' · ' + det };
    }
    // Ediciones clásicas: éxito si iguala o supera la dificultad; cada 1 anula un éxito
    const brutos = vs.filter(v => v >= e.dif).length;
    const s = brutos + (ed === 'v20' && e.esp ? vs.filter(v => v === 10).length : 0);   // V20: con especialidad, el 10 cuenta doble
    const unos = vs.filter(v => v === 1).length, neto = Math.max(0, s - unos);
    const det = `${t.dadosT}: ${lista(vs)} · ${t.difCorta} ${e.dif}`;
    const fracaso = ed === 'rev' ? brutos === 0 && unos > 0 : unos > s;   // Revisada: algún 1 y ningún éxito; 1.ª/2.ª y V20: más unos que éxitos
    if (neto > 0) return { num: neto, n: 'exito', tit: exitos(neto), det };
    if (fracaso) return { num: 0, n: 'pifia', tit: t.fracaso, det };
    return { num: 0, n: 'fallo', tit: t.fallo, det };
  }
};

/* ─────────── Warhammer Fantasía ─────────── */
const wfrp = {
  ediciones: ['1', '2', '4'],
  porDefecto: '4',
  campos(ed) {
    const c = [
      { id: 'val', tipo: 'num', et: 'valorWf', min: 1, max: 120, paso: 1, def: 40 },
      { id: 'mod', tipo: 'num', et: 'mod', min: -30, max: 60, paso: 10, def: 0, signo: true }
    ];
    if (ed === '4') c.push({ id: 'comb', tipo: 'sw', et: 'combate', def: false, ancho: true });
    return c;
  },
  tipos() { return ['d00', 'd10']; },
  resumen(e, ed, t) { return `d100 ≤ ${e.val + e.mod}` + (e.mod ? ` (${e.val} ${sg(e.mod)})` : '') + (ed === '4' && e.comb ? ` · ${t.combate}` : ''); },
  evalua(dados, e, ed, t) {
    const r = d100(dados), obj = e.val + e.mod;
    const det = f(t.contra, { r: cifra(r), o: obj });
    if (ed === '1') return { num: cifra(r), n: r <= obj ? 'exito' : 'fallo', tit: r <= obj ? t.exitoT : t.fallo, det };
    if (ed === '2') {
      const g = Math.floor(Math.abs(obj - r) / 10), ok = r <= obj;
      return { num: cifra(r), n: ok ? 'exito' : 'fallo', tit: ok ? t.exitoT : t.fallo, det: f(ok ? t.gradosExito : t.gradosFallo, { n: g }) + ' · ' + det };
    }
    // 4.ª: Niveles de Éxito = decenas del objetivo − decenas de la tirada; 01-05 y 96-00 automáticos
    let ne = Math.floor(obj / 10) - Math.floor(r / 10), ok = r <= obj, nota = '';
    if (r <= 5) { ok = true; ne = Math.max(1, ne); nota = t.autoExito; }
    else if (r >= 96) { ok = false; ne = Math.min(-1, ne); nota = t.autoFallo; }
    const doble = r === 100 || r % 11 === 0;
    const neTxt = `${ok ? (ne >= 0 ? '+' + ne : sg(ne)) : (ne <= 0 ? '−' + Math.abs(ne) : sg(ne))} ${t.ne}`;
    const det2 = (nota ? nota + ' · ' : '') + det;
    if (e.comb && doble) return { num: cifra(r), n: ok ? 'critico' : 'pifia', tit: `${ok ? t.critico : t.pifia} · ${neTxt}`, det: t.doble + ' · ' + det2 };
    return { num: cifra(r), n: ok ? 'exito' : 'fallo', tit: `${ok ? t.exitoT : t.fallo} · ${neTxt}`, det: det2 };
  }
};

export const SISTEMAS = { cth, dnd, vam, wfrp };
export const ORDEN_SIS = ['cth', 'dnd', 'vam', 'wfrp'];

// Valores por defecto de los campos de un sistema y edición (los que ya existen se conservan si siguen siendo válidos)
export function ajustaEstado(sis, ed, e = {}) {
  const S = SISTEMAS[sis];
  for (let i = 0; i < 3; i++) {                             // los campos pueden depender de otros (p. ej. tipo de tirada)
    for (const c of S.campos(ed, e)) {
      const v = e[c.id];
      if (c.tipo === 'num') e[c.id] = typeof v === 'number' ? Math.max(c.min, Math.min(c.max, v)) : c.def;
      else if (c.tipo === 'seg') e[c.id] = c.ops.some(o => o[0] === v) ? v : c.def;
      else e[c.id] = typeof v === 'boolean' ? v : c.def;
    }
  }
  if (sis === 'dnd' && ed !== '5') e.adv = 'n';
  if (sis === 'dnd' && ed !== '3') e.rango = 20;
  if (sis === 'dnd' && e.rango == null) e.rango = 20;
  if (sis === 'wfrp' && ed !== '4') e.comb = false;
  if (sis === 'vam' && ed !== 'v20') e.esp = false;
  if (sis === 'cth' && ed !== '7') { e.bp = 0; e.dif = 'n'; }
  return e;
}
