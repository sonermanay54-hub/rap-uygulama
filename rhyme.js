/*
 * Kafiye Atölyesi - kafiye motoru (rhyme engine)
 * Türkçe ve İngilizce için ayrı, puan tabanlı (0-100) modüler motor.
 *
 *  Rhyme.score(a, b, lang)   -> { score, type, multi, matched, detail }
 *  Rhyme.group(toks, lang)   -> renklendirme için kafiye grupları
 *  Rhyme.sig(word, lang)     -> hızlı gruplama imzası
 *  Rhyme.find(word, lang, n) -> kelime listesinden kafiyeli kelimeler
 *  Rhyme.syllables(word)     -> Türkçe heceler (A = açık, K = kapalı)
 *  Rhyme.spoken(word)        -> Türkçe sözdeki yabancı kelimenin okunuşu (flow -> flov), yoksa null
 *
 * İngilizce kısmı harf benzerliğine bakmaz: CMU telaffuz sözlüğündeki
 * fonem (ARPAbet) ve vurgu (1, 2, 0) bilgisini kullanır. Sözlükte olmayan
 * kelimeler için kural tabanlı bir telaffuz tahmini yapılır.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Rhyme = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var THRESHOLD = 70;
  var MERGE = 76; // iki grup ancak ortalama puanları bunu geçerse tek renk olur

  /* =====================================================================
   * TÜRKÇE
   * ===================================================================== */
  var TR = (function () {
    var VOW = 'aeıioöuü';
    var isV = function (c) { return VOW.indexOf(c) >= 0; };
    // Yakın ünsüz grupları (ünsüz yakınlığı bonusu)
    var GROUPS = ['pb', 'td', 'kgğ', 'szş', 'mn', 'lr', 'çc', 'fv'];
    var grp = {};
    GROUPS.forEach(function (g, i) { g.split('').forEach(function (c) { grp[c] = i; }); });

    // Türkçe sözlerde geçen yabancı kelimeler: rapçinin söylediği gibi okunuş (G2P tablosu)
    var SAY = {
      flow: 'flov', extreme: 'ekstrim', beat: 'bit', beats: 'bits', freestyle: 'fristayl', style: 'stayl', swag: 'sveg',
      hype: 'hayp', crew: 'kru', mic: 'mayk', microphone: 'maykrofon', track: 'trek', punchline: 'pançlayn', verse: 'vörs',
      hook: 'huk', game: 'geym', cash: 'keş', money: 'mani', street: 'strit', life: 'layf', wack: 'vek', cool: 'kul',
      boss: 'bos', gang: 'geng', real: 'ril', fake: 'feyk', flex: 'fleks', vibe: 'vayb', baby: 'beybi', okay: 'okey',
      nike: 'nayk', lacoste: 'lakost', detroit: 'ditroyt', show: 'şov', high: 'hay', fly: 'flay', sky: 'skay',
      night: 'nayt', light: 'layt', fight: 'fayt', team: 'tim', dream: 'drim', queen: 'kuin', black: 'blek',
      white: 'vayt', diss: 'dis', battle: 'betıl', underground: 'andırgraund', top: 'tap', hate: 'heyt', hater: 'heytır',
      haters: 'heytırs', story: 'stori', crazy: 'kreyzi', lady: 'leydi', party: 'parti', city: 'siti', love: 'lav',
      boy: 'boy', homie: 'homi', block: 'blok', trap: 'trep', drill: 'dril', sound: 'saund', round: 'raund',
      ground: 'graund', young: 'yang', school: 'skul', deal: 'dil', feel: 'fil'
    };
    function spoken(w) {
      var raw = String(w).replace(/[’`]/g, "'"), m = raw.match(/^([A-Za-z]+)'?(.*)$/);
      if (!m) return null;
      var base = m[1].toLowerCase(), suf = m[2] || '';
      if (!Object.prototype.hasOwnProperty.call(SAY, base)) return null;
      if (suf && !/^[a-zçğıöşüA-ZÇĞİÖŞÜ]+$/.test(suf)) return null;
      return SAY[base] + suf.toLocaleLowerCase('tr');
    }
    function norm(w) {
      var sp = spoken(w); if (sp) w = sp;
      return String(w).toLocaleLowerCase('tr').replace(/[’'`]/g, '')
        .replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u')
        .replace(/[^a-zçğıöşü]/g, '');
    }

    var cache = new Map();
    // Heceleme: V-CV ünsüzden önce, VC-CV iki ünsüzün arası, VCC-CV son ünsüzden önce
    function syllables(word) {
      var s = norm(word);
      if (cache.has(s)) return cache.get(s);
      var v = [];
      for (var i = 0; i < s.length; i++) if (isV(s[i])) v.push(i);
      var out = [];
      if (v.length) {
        var start = 0;
        for (var k = 0; k < v.length; k++) {
          var end;
          if (k === v.length - 1) end = s.length;
          else {
            var gap = v[k + 1] - v[k] - 1;
            end = gap === 0 ? v[k + 1] : v[k + 1] - 1;
          }
          var syl = s.slice(start, end), vi = v[k] - start;
          out.push({
            t: syl,
            onset: syl.slice(0, vi),
            v: syl[vi],
            coda: syl.slice(vi + 1),
            ak: syl.length > vi + 1 ? 'K' : 'A'
          });
          start = end;
        }
      }
      cache.set(s, out);
      return out;
    }

    // İki ünsüz kümesinin yakınlığı: 1 aynı, 0.7 aynı grup, 0.4 son ünsüz yakın, 0 uzak
    function codaSim(a, b) {
      if (a === b) return 1;
      if (!a || !b) return 0;
      if (a.indexOf(b) === 0 || b.indexOf(a) === 0) return 0.7;
      if (a.length === b.length) {
        var all = true;
        for (var i = 0; i < a.length; i++) {
          if (a[i] !== b[i] && (grp[a[i]] == null || grp[a[i]] !== grp[b[i]])) { all = false; break; }
        }
        if (all) return 0.7;
      }
      var x = a[a.length - 1], y = b[b.length - 1];
      if (x === y || (grp[x] != null && grp[x] === grp[y])) return 0.4;
      return 0;
    }

    function score(a, b) {
      var A = syllables(a), B = syllables(b);
      var na = norm(a), nb = norm(b);
      var res = { score: 0, type: 'Kafiye yok', multi: false, matched: 0, detail: '' };
      if (!A.length || !B.length) return res;
      if (na === nb) { res.score = 100; res.type = 'Tekrar'; return res; }
      var la = A[A.length - 1], lb = B[B.length - 1];
      var pa = A.length > 1 ? A[A.length - 2] : null, pb = B.length > 1 ? B[B.length - 2] : null;
      var both2 = !!(pa && pb);

      // 1) Ünlü iskeleti: son 2 hecenin ünlüleri birebir aynı olmalı
      if (la.v !== lb.v) { res.detail = 'son ünlüler farklı'; return res; }
      if (both2 && pa.v !== pb.v) { res.detail = 'ünlü iskeleti farklı'; return res; }

      var base, type, notes = [];
      var rimeA = la.v + la.coda, rimeB = lb.v + lb.coda;
      var sim = codaSim(la.coda, lb.coda);

      // 2) Taban puan: son hecenin yapısı
      if (rimeA === rimeB && (la.coda || la.t === lb.t)) {
        base = 90; type = 'Tam';
      } else if (!la.coda && !lb.coda) {
        base = 80; type = 'Asonans';
      } else if (la.coda && lb.coda && sim >= 0.7) {
        base = 78; type = 'Asonans'; notes.push('yakın ünsüz');
      } else if (la.coda && lb.coda && sim > 0) {
        base = 70; type = 'Asonans'; notes.push('son ünsüz yakın');
      } else if (la.coda && lb.coda) {
        base = 64; type = 'Asonans'; notes.push('son ünsüzler farklı');
      } else {
        base = 66; type = 'Asonans';
      }

      var sc = base;
      // 3) Açık/kapalı hece ritmi (A/K)
      if (la.ak !== lb.ak) { sc -= 30; notes.push('son hece açık/kapalı uyuşmuyor'); }
      if (both2) {
        if (pa.ak !== pb.ak) { sc -= 30; notes.push('hece ritmi uyuşmuyor (' + pa.ak + '-' + la.ak + ' / ' + pb.ak + '-' + lb.ak + ')'); }
        else {
          // 4) Ünsüz yakınlığı bonusu (sondan ikinci hece)
          if (pa.coda && pb.coda) {
            var ps = codaSim(pa.coda, pb.coda);
            if (ps === 1) sc += 4; else if (ps >= 0.4) sc += 2;
          } else sc += 2;
        }
      }
      if (type === 'Tam' && la.onset === lb.onset && la.onset) sc += 3;
      if (both2 && type === 'Tam' && pa.t === pb.t) sc += 2;

      // 5) Sondan üçüncü ünlü de aynıysa çok heceli
      var matched = both2 ? 2 : 1;
      for (var k = 3; k <= Math.min(A.length, B.length, 4); k++) {
        var xa = A[A.length - k], xb = B[B.length - k];
        if (xa.v !== xb.v) break;
        matched = k;
        sc += k === 3 ? 6 : 3;
        if (xa.ak === xb.ak) sc += 1;
      }
      if (!both2 && type !== 'Tam') sc -= 2; // tek hece ile karşılaştırma daha sığ

      sc = Math.max(0, Math.min(100, Math.round(sc)));
      if (type !== 'Tam' && both2 && pa.ak === pb.ak && la.ak === lb.ak) type = 'Asonans + ritim';
      res.score = sc;
      res.multi = matched >= 3 && sc >= THRESHOLD;
      res.matched = matched;
      res.type = sc < THRESHOLD ? 'Zayıf' : (res.multi ? type + ' · çok heceli' : type);
      res.detail = notes.join(', ');
      return res;
    }

    // Gruplama imzası: son 2 ünlü + A/K deseni
    function sig(word) {
      var S = syllables(word);
      if (!S.length) return null;
      var t = S.slice(-2);
      var cd = S[S.length - 1].coda, lc = cd ? cd[cd.length - 1] : '';
      return t.map(function (x) { return x.v; }).join('-') + ':' + t.map(function (x) { return x.ak; }).join('') + ':' + (lc ? (grp[lc] != null ? 'g' + grp[lc] : lc) : '');
    }
    function label(word) {
      var S = syllables(word);
      if (!S.length) return '';
      return S.slice(-2).map(function (x) { return x.v; }).join('-') + (S[S.length - 1].coda ? S[S.length - 1].coda : '');
    }
    function sylCount(word) { return syllables(word).length; }

    return { norm: norm, spoken: spoken, syllables: syllables, score: score, sig: sig, label: label, sylCount: sylCount, depth: sylCount };
  })();

  /* =====================================================================
   * İNGİLİZCE (fonem + vurgu)
   * ===================================================================== */
  var EN = (function () {
    var dict = new Map();
    var CLASS = {};
    [['P B T D K G', 'stop'], ['F V TH DH S Z SH ZH HH', 'fric'], ['M N NG', 'nasal'],
     ['L R', 'liquid'], ['CH JH', 'affr'], ['W Y', 'glide']].forEach(function (p) {
      p[0].split(' ').forEach(function (c) { CLASS[c] = p[1]; });
    });
    var PLACE = {};
    [['P B M F V W', 'lab'], ['T D S Z N L R TH DH', 'alv'], ['SH ZH CH JH Y', 'pal'], ['K G NG HH', 'vel']].forEach(function (p) {
      p[0].split(' ').forEach(function (c) { PLACE[c] = p[1]; });
    });
    var REDUCED = { AH: 1, IH: 1, ER: 1, IY: 1, UH: 1 };
    var isVow = function (p) { return /\d$/.test(p); };
    var base = function (p) { return p.replace(/\d$/, ''); };

    function load(text) {
      var lines = text.split('\n');
      for (var i = 0; i < lines.length; i++) {
        var l = lines[i];
        var sp = l.indexOf(' ');
        if (sp < 1) continue;
        dict.set(l.slice(0, sp), l.slice(sp + 1).trim());
      }
      return dict.size;
    }

    function norm(w) {
      return String(w).toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z']/g, '').replace(/^'+|'+$/g, '');
    }

    /* --- sözlükte olmayan kelimeler için telaffuz tahmini --- */
    function g2p(word) {
      var s = String(word).toLowerCase().replace(/[^a-z]/g, '');
      if (!s) return [];
      if (/in$/.test(s) && s.length > 3 && /'$/.test(word)) s += 'g';
      var magic = -1;
      var mm = s.match(/([aeiou])([^aeiouy])e$/);
      if (mm && s.length > 3) { magic = s.length - 3; s = s.slice(0, -1); }
      else if (/[^aeiou]e$/.test(s) && /[aeiouy]/.test(s.slice(0, -2))) s = s.slice(0, -1);
      var ph = [], i = 0, n = s.length;
      var vowelsLeft = function (k) { return /[aeiouy]/.test(s.slice(k)); };
      var hasOtherVowel = /[aeiou]/.test(s.slice(0, -1));
      while (i < n) {
        var r = s.slice(i), c = s[i], nx = s[i + 1] || '';
        var m;
        if ((m = r.match(/^tion/))) { ph.push('SH', 'AH', 'N'); i += 4; continue; }
        if ((m = r.match(/^sion/))) { ph.push('ZH', 'AH', 'N'); i += 4; continue; }
        if (r.indexOf('eigh') === 0) { ph.push('EY'); i += 4; continue; }
        if (r.indexOf('igh') === 0) { ph.push('AY'); i += 3; continue; }
        if (r.indexOf('augh') === 0 || r.indexOf('ough') === 0) { ph.push('AO'); i += 4; continue; }
        if (/^(ear|eer)(?![aeiou])/.test(r)) { ph.push('IH', 'R'); i += 3; continue; }
        if (/^(air|are$)/.test(r)) { ph.push('EH', 'R'); i += 3; continue; }
        if (/^ar(?![aeiour])/.test(r)) { ph.push('AA', 'R'); i += 2; continue; }
        if (/^or(?![aeiour])/.test(r)) { ph.push('AO', 'R'); i += 2; continue; }
        if (/^(er|ir|ur|yr)(?![aeiour])/.test(r)) { ph.push('ER'); i += 2; continue; }
        if (/^(ee|ea)/.test(r)) { ph.push('IY'); i += 2; continue; }
        if (/^(ai|ay|ei|ey)/.test(r)) { ph.push('EY'); i += 2; continue; }
        if (/^oa/.test(r)) { ph.push('OW'); i += 2; continue; }
        if (/^oo/.test(r)) { ph.push('UW'); i += 2; continue; }
        if (/^ou/.test(r)) { ph.push('AW'); i += 2; continue; }
        if (/^ow/.test(r)) { ph.push(i + 2 >= n ? 'OW' : 'AW'); i += 2; continue; }
        if (/^(oi|oy)/.test(r)) { ph.push('OY'); i += 2; continue; }
        if (/^(au|aw)/.test(r)) { ph.push('AO'); i += 2; continue; }
        if (/^(ew|ue|ui)/.test(r)) { ph.push('UW'); i += 2; continue; }
        if (/^ie/.test(r)) { ph.push(i + 2 >= n ? 'AY' : 'IY'); i += 2; continue; }
        if (/^ch/.test(r)) { ph.push('CH'); i += 2; continue; }
        if (/^sh/.test(r)) { ph.push('SH'); i += 2; continue; }
        if (/^th/.test(r)) { ph.push('TH'); i += 2; continue; }
        if (/^ph/.test(r)) { ph.push('F'); i += 2; continue; }
        if (/^wh/.test(r)) { ph.push('W'); i += 2; continue; }
        if (/^ck/.test(r)) { ph.push('K'); i += 2; continue; }
        if (/^ng/.test(r)) { ph.push('NG'); i += 2; continue; }
        if (/^qu/.test(r)) { ph.push('K', 'W'); i += 2; continue; }
        if (/^dg/.test(r)) { ph.push('JH'); i += 2; continue; }
        if (/^gh/.test(r)) { if (i === 0) ph.push('G'); i += 2; continue; }
        if (i === 0 && /^kn/.test(r)) { ph.push('N'); i += 2; continue; }
        if (i === 0 && /^wr/.test(r)) { ph.push('R'); i += 2; continue; }
        if ('aeiou'.indexOf(c) >= 0) {
          if (i === magic) ph.push({ a: 'EY', e: 'IY', i: 'AY', o: 'OW', u: 'UW' }[c]);
          else if (i === n - 1) ph.push({ a: 'AH', e: 'IY', i: 'IY', o: 'OW', u: 'UW' }[c]);
          else ph.push({ a: 'AE', e: 'EH', i: 'IH', o: 'AA', u: 'AH' }[c]);
          i++; continue;
        }
        if (c === 'y') {
          if (i === 0 || (nx && 'aeiou'.indexOf(nx) >= 0)) ph.push('Y');
          else if (i === n - 1) ph.push(hasOtherVowel ? 'IY' : 'AY');
          else ph.push('IH');
          i++; continue;
        }
        if (c === 'c') { ph.push('eiy'.indexOf(nx) >= 0 && nx ? 'S' : 'K'); i++; continue; }
        if (c === 'g') { ph.push('eiy'.indexOf(nx) >= 0 && nx && i > 0 ? 'JH' : 'G'); i++; continue; }
        if (c === 'x') { ph.push('K', 'S'); i++; continue; }
        var map = { b: 'B', d: 'D', f: 'F', h: 'HH', j: 'JH', k: 'K', l: 'L', m: 'M', n: 'N', p: 'P', q: 'K', r: 'R', s: 'S', t: 'T', v: 'V', w: 'W', z: 'Z' };
        if (map[c]) ph.push(map[c]);
        i++;
      }
      // çift ünsüzleri teke indir, h'yi hece sonunda at
      var out = [];
      ph.forEach(function (p, k) {
        if (k && p === ph[k - 1] && !/^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)$/.test(p)) return;
        out.push(p);
      });
      // vurgu: ilk ünlü (kelime -tion/-sion ile bitiyorsa ondan önceki ünlü)
      var vIdx = [];
      out.forEach(function (p, k) { if (/^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)$/.test(p)) vIdx.push(k); });
      var stressAt = vIdx[0];
      if (/(tion|sion)$/.test(s) && vIdx.length >= 2) stressAt = vIdx[vIdx.length - 2];
      return out.map(function (p, k) {
        if (vIdx.indexOf(k) < 0) return p;
        return p + (k === stressAt ? '1' : '0');
      });
    }

    var pcache = new Map();
    // Tek kelimenin telaffuzu: { ph: [...], oov: bool }
    function pron(word) {
      var w = norm(word);
      if (!w) return { ph: [], oov: false };
      if (pcache.has(w)) return pcache.get(w);
      var p = dict.get(w), oov = false;
      if (!p && /in'$/.test(w)) p = dict.get(w.slice(0, -1) + 'g');
      if (!p && /'s$/.test(w)) { var b = dict.get(w.slice(0, -2)); if (b) p = b + ' Z'; }
      if (!p && /s$/.test(w)) { var b2 = dict.get(w.slice(0, -1)); if (b2) p = b2 + ' Z'; }
      if (!p && /in$/.test(w) && w.length > 4) p = dict.get(w + 'g');
      if (!p) p = dict.get(w.replace(/'/g, ''));
      if (!p) {
        // ekli hâller: vibin' -> vibe + IH0 NG, flexed -> flex + T
        var bare = w.replace(/'/g, ''), m2 = bare.match(/^(.{2,}?)(ing|in|ed|er|ers|es|s|y)$/);
        if (m2) {
          var st = m2[1], suf = m2[2];
          var stp = dict.get(st) || dict.get(st + 'e') || (/(.)\1$/.test(st) ? dict.get(st.slice(0, -1)) : null);
          var add = { ing: 'IH0 NG', in: 'IH0 NG', ed: 'D', er: 'ER0', ers: 'ER0 Z', es: 'IH0 Z', s: 'Z', y: 'IY0' }[suf];
          if (stp) p = stp + ' ' + add;
        }
      }
      var ph;
      if (p) ph = p.split(' ');
      else { ph = g2p(word); oov = true; }
      var r = { ph: ph, oov: oov };
      pcache.set(w, r);
      return r;
    }
    function phrase(text) {
      var ws = String(text).split(/\s+/).filter(Boolean), ph = [], oov = false;
      ws.forEach(function (w) { var r = pron(w); ph = ph.concat(r.ph); if (r.oov) oov = true; });
      return { ph: ph, oov: oov, words: ws.length };
    }

    // Kafiye bölümünün başladığı ünlünün indeksi (son birincil vurgu, yoksa ikincil, yoksa son ünlü)
    function stressIndex(ph, want) {
      for (var k = ph.length - 1; k >= 0; k--) if (isVow(ph[k]) && ph[k].slice(-1) === want) return k;
      return -1;
    }
    function rhymeStart(ph) {
      var k = stressIndex(ph, '1');
      if (k < 0) k = stressIndex(ph, '2');
      if (k < 0) for (var j = ph.length - 1; j >= 0; j--) if (isVow(ph[j])) { k = j; break; }
      return k;
    }
    // Vurgulu ünlüden sonrasını hecelere böl: [ünsüzler, ünlü, ünsüzler, ...]
    function tail(ph, from) {
      var segs = [], cons = [], vows = [];
      for (var k = from + 1; k < ph.length; k++) {
        if (isVow(ph[k])) { segs.push(cons); cons = []; vows.push(ph[k]); }
        else cons.push(ph[k]);
      }
      segs.push(cons);
      return { cons: segs, vows: vows };
    }
    function clusterPenalty(a, b) {
      if (a.join(' ') === b.join(' ')) return 0;
      if (!a.length || !b.length) return 16;
      var ja = a.join(' '), jb = b.join(' ');
      if (ja.indexOf(jb) === 0 || jb.indexOf(ja) === 0) return 8;
      var ca = a.map(function (p) { return CLASS[p]; }).join(' '), cb = b.map(function (p) { return CLASS[p]; }).join(' ');
      if (ca === cb) return 6;
      var xa = a[a.length - 1], xb = b[b.length - 1];
      var lenPen = a.length !== b.length ? 6 : 0;
      if (CLASS[xa] === CLASS[xb] || CLASS[a[0]] === CLASS[b[0]]) return 10 + lenPen;
      if (PLACE[xa] === PLACE[xb]) return 12;
      return 20;
    }

    function compareAt(PA, PB, ia, ib) {
      if (base(PA[ia]) !== base(PB[ib])) return null;
      var ta = tail(PA, ia), tb = tail(PB, ib);
      var pen = 0, identical = true, notes = [];
      var nv = Math.min(ta.vows.length, tb.vows.length);
      if (ta.vows.length !== tb.vows.length) { pen += 16; identical = false; notes.push('vurgu kayıyor'); }
      for (var s = 0; s <= nv; s++) {
        var cp = clusterPenalty(ta.cons[s] || [], tb.cons[s] || []);
        if (cp) identical = false;
        pen += s === 0 ? cp : cp * 0.6;
        if (s < nv) {
          var va = base(ta.vows[s]), vb = base(tb.vows[s]);
          if (va !== vb) { identical = false; pen += (REDUCED[va] && REDUCED[vb]) ? 3 : 8; }
        }
      }
      var sc, type;
      if (identical) { sc = 97 + Math.min(3, nv * 3); type = 'Tam (Perfect)'; }
      else { sc = 90 - pen; type = pen <= 20 ? 'Yarım (Slant)' : 'Asonans'; }

      // Çok heceli: vurgulu ünlüden geriye doğru ünlü dizisini karşılaştır
      var matched = 1, i = ia - 1, j = ib - 1, steps = 0, stressedExtra = 0, flowOk = true;
      while (steps < 3) {
        while (i >= 0 && !isVow(PA[i])) i--;
        while (j >= 0 && !isVow(PB[j])) j--;
        if (i < 0 || j < 0) break;
        var sa = PA[i].slice(-1), sb = PB[j].slice(-1);
        if (base(PA[i]) === base(PB[j])) {
          matched++; if (sa !== '0' || sb !== '0') stressedExtra++; else if (base(PA[i]) !== 'AH') stressedExtra += 0.5;
          if ((sa === '0') !== (sb === '0')) flowOk = false;
        } else if (sa === '0' && sb === '0') {
          // iki vurgusuz ünlü: akışı bozmaz, sayılmaz
        } else break;
        i--; j--; steps++;
      }
      var multi = matched >= 2 && (stressedExtra >= 0.5 || matched >= 3);
      if (matched >= 2) sc += 3 * (matched - 1);
      if (multi && flowOk) sc += 2; else if (multi && !flowOk) sc -= 4;
      sc = Math.max(0, Math.min(100, Math.round(sc)));
      if (multi && sc >= THRESHOLD) type = 'Çok heceli (Multisyllabic)';
      return { score: sc, type: type, multi: multi && sc >= THRESHOLD, matched: matched, detail: notes.join(', ') };
    }

    function score(a, b) {
      var A = phrase(a), B = phrase(b);
      var res = { score: 0, type: 'Kafiye yok', multi: false, matched: 0, detail: '', oov: A.oov || B.oov };
      if (!A.ph.length || !B.ph.length) return res;
      if (norm(a) === norm(b) && A.words === 1 && B.words === 1) { res.score = 100; res.type = 'Tekrar'; return res; }
      var ia = rhymeStart(A.ph), ib = rhymeStart(B.ph);
      if (ia < 0 || ib < 0) return res;
      var best = compareAt(A.ph, B.ph, ia, ib);
      if (!best) res.detail = 'vurgulu ünlüler farklı';
      // vurgu kayması: son ünlülerden karşılaştır (ör. ago / cargo), puan kırılır
      var la = -1, lb = -1, k;
      for (k = A.ph.length - 1; k >= 0; k--) if (isVow(A.ph[k]) && A.ph[k].slice(-1) !== '0') { la = k; break; }
      for (k = B.ph.length - 1; k >= 0; k--) if (isVow(B.ph[k]) && B.ph[k].slice(-1) !== '0') { lb = k; break; }
      if ((la !== ia || lb !== ib) && la >= 0 && lb >= 0) {
        var alt = compareAt(A.ph, B.ph, la, lb);
        if (alt) {
          alt.score = Math.max(0, alt.score - 10);
          alt.detail = (alt.detail ? alt.detail + ', ' : '') + 'vurgu kayması';
          if (alt.type === 'Tam (Perfect)') alt.type = 'Yarım (Slant)';
          if (alt.score < THRESHOLD) alt.multi = false;
          if (!best || alt.score > best.score) best = alt;
        }
      }
      if (!best) return res;
      res.score = best.score; res.multi = best.multi; res.matched = best.matched; res.detail = best.detail;
      res.type = best.score < THRESHOLD ? 'Zayıf' : best.type;
      return res;
    }

    function sig(word) {
      var P = pron(word).ph, k = rhymeStart(P);
      if (k < 0) return null;
      var t = tail(P, k);
      return base(P[k]) + ':' + t.cons.map(function (c) { return c.map(function (p) { return CLASS[p]; }).join('.'); }).join('|') + ':' + t.vows.map(base).join('.');
    }
    function label(word) {
      var P = pron(word).ph, k = rhymeStart(P);
      if (k < 0) return '';
      return P.slice(k).map(base).join(' ').toLowerCase();
    }
    // vurgulu ünlü dahil, kelimenin kafiye bölümüne kadar olan ünlü sayısı
    function depth(word) {
      var P = pron(word).ph, k = rhymeStart(P), c = 0;
      for (var i = 0; i <= k; i++) if (isVow(P[i])) c++;
      return c;
    }
    function sylCount(word) {
      var P = pron(word).ph, c = 0;
      P.forEach(function (p) { if (isVow(p)) c++; });
      return c;
    }
    function clearCache() { pcache.clear(); }
    return { clearCache: clearCache, load: load, dict: dict, pron: pron, phrase: phrase, g2p: g2p, score: score, sig: sig, label: label, sylCount: sylCount, depth: depth, norm: norm };
  })();

  /* =====================================================================
   * ORTAK: gruplama, kafiye bulma
   * ===================================================================== */
  var STOP = {
    tr: new Set('ve ile bir bu şu o da de ki mi mı mu mü ne ben sen biz siz için gibi çok en hep her ama ya ile daha var yok değil'.split(' ')),
    en: new Set('the a an and or of to in on at is it i me my you we he she they but for with as be was are this that so do not no oh yeah uh its im your his her our their just'.split(' '))
  };
  var lists = { tr: [], en: [] };
  var rank = { tr: new Map(), en: new Map() };

  function mod(lang) { return lang === 'en' ? EN : TR; }
  function score(a, b, lang) {
    var key = lang + '|' + a + '|' + b;
    if (scache.has(key)) return scache.get(key);
    var r = mod(lang).score(a, b);
    if (scache.size > 200000) scache.clear();
    scache.set(key, r);
    return r;
  }
  var scache = new Map();

  function loadList(lang, text) {
    var arr = text.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    lists[lang] = arr;
    rank[lang] = new Map();
    arr.forEach(function (w, i) { if (!rank[lang].has(w)) rank[lang].set(w, i); });
    return arr.length;
  }

  /*
   * toks: [{id, line, w, n}] (n = sıra)
   * Aynı ya da yakın satırlardaki (±3) kelime çiftlerini puanlar, eşik (70) ve üstünü birleştirir.
   * Satır sonundaki iki kelimelik ifadeler çok heceli kafiye için ayrıca karşılaştırılır.
   */
  function group(toks, lang, opts) {
    opts = opts || {};
    var win = opts.window || 3, th = opts.threshold || THRESHOLD;
    var loc = lang === 'en' ? 'en' : 'tr', stop = STOP[loc], M = mod(lang);
    var lineEnd = new Map();
    toks.forEach(function (t) { lineEnd.set(t.line, t); });
    var cand = toks.filter(function (t) {
      var lw = t.w.toLocaleLowerCase(loc).replace(/[’']/g, '');
      if (lw.length < 2 && !(lineEnd.get(t.line) === t && lw.length)) return false;
      if (stop.has(lw) && lineEnd.get(t.line) !== t) return false;
      return M.sylCount(t.w) > 0;
    });
    // Kenarları topla
    var edges = [], pairScore = new Map();
    var pkey = function (x, y) { return x < y ? x + '|' + y : y + '|' + x; };
    var addEdge = function (x, y, r, phraseEdge) {
      edges.push({ a: x.id, b: y.id, r: r, s: r.score + (phraseEdge ? 2 : 0) });
      var k = pkey(x.id, y.id), old = pairScore.get(k);
      if (!old || old < r.score) pairScore.set(k, r.score);
    };
    for (var i = 0; i < cand.length; i++) {
      for (var j = i + 1; j < cand.length; j++) {
        var a = cand[i], b = cand[j];
        if (b.line - a.line > win) break;
        var la = a.w.toLocaleLowerCase(loc), lb = b.w.toLocaleLowerCase(loc);
        if (la === lb) continue;
        var r = score(a.w, b.w, lang);
        if (r.score >= th) addEdge(a, b, r);
      }
    }
    // satır sonu ifadeleri (iki kelime): çok heceli kafiye ilk kelimeye uzanıyorsa ilk kelimeler de eşleşir
    var byLine = new Map();
    toks.forEach(function (t) { if (!byLine.has(t.line)) byLine.set(t.line, []); byLine.get(t.line).push(t); });
    var ends = [];
    byLine.forEach(function (arr, line) { if (arr.length >= 2) ends.push({ line: line, a: arr[arr.length - 2], b: arr[arr.length - 1] }); });
    for (i = 0; i < ends.length; i++) {
      for (j = i + 1; j < ends.length; j++) {
        var E = ends[i], F = ends[j];
        if (F.line - E.line > win + 1) break;
        if (E.b.w.toLocaleLowerCase(loc) === F.b.w.toLocaleLowerCase(loc)) continue;
        var pr = score(E.a.w + ' ' + E.b.w, F.a.w + ' ' + F.b.w, lang);
        if (pr.score < th || !pr.multi) continue;
        if (pr.matched <= Math.max(M.depth(E.b.w), M.depth(F.b.w))) continue; // kafiye ilk kelimeye uzanmıyor
        addEdge(E.b, F.b, pr, true);
        addEdge(E.a, F.a, pr, true);
      }
    }
    // Ortalama bağlantılı kümeleme: iki küme, aralarındaki ortalama puan eşiği geçerse birleşir
    var cl = new Map(), members = new Map();
    edges.forEach(function (e) { [e.a, e.b].forEach(function (id) { if (!cl.has(id)) { cl.set(id, id); members.set(id, [id]); } }); });
    var tokOf = new Map(); toks.forEach(function (t) { tokOf.set(t.id, t); });
    var pairVal = function (x, y) {
      var k = pkey(x, y);
      if (pairScore.has(k)) return pairScore.get(k);
      var tx = tokOf.get(x), ty = tokOf.get(y);
      if (tx.w.toLocaleLowerCase(loc) === ty.w.toLocaleLowerCase(loc)) return 100;
      return score(tx.w, ty.w, lang).score;
    };
    edges.slice().sort(function (x, y) { return y.s - x.s; }).forEach(function (e) {
      var X = cl.get(e.a), Y = cl.get(e.b);
      if (X === Y) return;
      var mx = members.get(X), my = members.get(Y), sum = 0, n = 0;
      mx.forEach(function (x) { my.forEach(function (y) { sum += pairVal(x, y); n++; }); });
      if (sum / n < (mx.length === 1 && my.length === 1 ? th : Math.max(th, MERGE))) return;
      my.forEach(function (y) { cl.set(y, X); });
      members.set(X, mx.concat(my)); members.delete(Y);
    });
    var find = function (id) { return cl.get(id); };
    var parent = cl;
    var groups = new Map();
    var tokById = new Map(); toks.forEach(function (t) { tokById.set(t.id, t); });
    parent.forEach(function (_, id) {
      var root = find(id);
      if (!groups.has(root)) groups.set(root, { ids: new Set(), edges: [] });
      groups.get(root).ids.add(id);
    });
    edges.forEach(function (e) { if (find(e.a) === find(e.b)) groups.get(find(e.a)).edges.push(e.r); });
    var out = [];
    groups.forEach(function (g) {
      var ids = Array.from(g.ids).map(function (id) { return tokById.get(id); }).sort(function (x, y) { return x.n - y.n; });
      var distinct = new Set(ids.map(function (t) { return t.w.toLocaleLowerCase(loc); }));
      if (ids.length < 2 || distinct.size < 2 || !g.edges.length) return;
      var cnt = {}, sum = 0, multi = false;
      g.edges.forEach(function (r) { var tp = r.type.replace(/ · çok heceli$/, ''); cnt[tp] = (cnt[tp] || 0) + 1; sum += r.score; if (r.multi) multi = true; });
      var type = Object.keys(cnt).sort(function (x, y) { return cnt[y] - cnt[x]; })[0];
      if (multi) type = lang === 'en' ? 'Çok heceli (Multisyllabic)' : type.replace(/ · çok heceli$/, '') + ' · çok heceli';
      var avg = Math.round(sum / g.edges.length);
      var lastTok = ids[ids.length - 1];
      out.push({
        tokens: ids.map(function (t) { return t.id; }),
        first: ids[0].n,
        type: type, score: avg, multi: multi,
        ses: M.label(lastTok.w),
        aciklama: type + ' · ortalama ' + avg + ' puan'
      });
    });
    return out.sort(function (x, y) { return x.first - y.first; });
  }

  function sig(word, lang) { return mod(lang).sig(word); }
  function label(word, lang) { return mod(lang).label(word); }
  function sylCount(word, lang) { return mod(lang).sylCount(word); }

  // Kelime listesinden kafiye bul: puana, sonra sıklığa göre sıralı
  function findRhymes(word, lang, limit) {
    limit = limit || 60;
    var arr = lists[lang] || [], out = [], M = mod(lang);
    var q = lang === 'en' ? EN.norm(word) : TR.norm(word);
    if (!q) return out;
    var qv = null;
    if (lang !== 'en') { var S = TR.syllables(q); if (!S.length) return out; qv = S[S.length - 1].v; }
    for (var i = 0; i < arr.length; i++) {
      var w = arr[i];
      if (w === q || (w.length < 3 && q.length >= 3) || (w.length <= 3 && i > 40000)) continue;
      if (qv) { var lv = w.match(/[aeıioöuü][^aeıioöuü]*$/); if (!lv || lv[0][0] !== qv) continue; }
      if (lang !== 'en' && w.length > 3 && q.length > 3 && w.slice(-q.length) === q) continue; // sadece ek almış hâli
      var r = M.score(q, w);
      if (r.score >= THRESHOLD && r.type !== 'Tekrar') out.push({ w: w, score: r.score, type: r.type, m: Math.min(r.matched || 1, 3), i: i });
    }
    // önce daha çok hecesi eşleşen, sonra kafiye sınıfı (90+, 80+, 70+), en son en sık kullanılan kelime
    var tier = function (x) { return x.score >= 90 ? 0 : x.score >= 80 ? 1 : 2; };
    out.sort(function (a, b) { return b.m - a.m || tier(a) - tier(b) || a.i - b.i; });
    return out.slice(0, limit);
  }

  function reset() { scache.clear(); EN.clearCache(); }
  function has(word, lang) {
    if (lang === 'en') return EN.dict.has(EN.norm(word));
    return rank.tr.has(TR.norm(word));
  }
  function explain(word, lang) {
    if (lang === 'en') { var r = EN.pron(word.split(/\s+/).pop()); var ph = EN.phrase(word); return { ph: ph.ph.join(' '), oov: ph.oov }; }
    return { syl: TR.syllables(word.replace(/\s+/g, '')) };
  }

  return {
    THRESHOLD: THRESHOLD, reset: reset, has: has, explain: explain,
    tr: TR, en: EN,
    score: score, group: group, sig: sig, label: label, sylCount: sylCount,
    syllables: TR.syllables, spoken: TR.spoken,
    loadCMU: EN.load, loadList: loadList, find: findRhymes,
    lists: lists, STOP: STOP
  };
});
