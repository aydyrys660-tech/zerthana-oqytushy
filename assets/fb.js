// =====================================================
// Виртуалдық зертхана · Firebase: аккаунт, нәтижені сақтау, баға, тәжірибені жабу
// Бұл файлды екі сайт та қолданады: оқушы сайты және оқытушы сайты (бөлек мекенжайлар).
// Firebase — екі сайтты байланыстыратын сервер: оқушы жазған нәтижені оқытушы көреді.
// Рейтинг: әр оқушының қысқаша нәтижесі sciencelab_reiting жинағында, оны барлық кірген оқушы көреді.
// Оқушының нәтижесі "sciencelab" жинағында, оқытушы қойған баға
// "sciencelab_baga" жинағында сақталады. Басқа жинақтарға жазбайды.
// Оқытушы аккаунттары: төмендегі OQYTUSHY тізімінде (қазір логин admin)
// =====================================================
(function () {
  const cfg = {
    apiKey: "AIzaSyCpHK5Pmvu7F5zEahg4HOF99vTJK9SfRtM",
    authDomain: "virtualdyq-zerthana.firebaseapp.com",
    projectId: "virtualdyq-zerthana",
    storageBucket: "virtualdyq-zerthana.firebasestorage.app",
    messagingSenderId: "530362879451",
    appId: "1:530362879451:web:9d305d0704119e1f966bfe"
  };
  const S = window.SLsync = { user: null, data: null, ready: false, settings: null, err: null, cbs: [] };
  S.poshta = (login) => login + "@mathpro.app";
  // Оқытушылардың тізімі. Жаңа оқытушы қосу: Firebase консолінде аккаунт аш
  // (логин@mathpro.app), осы тізімге және firestore.rules ішіндегі тізімге қос.
  S.OQYTUSHY = ["admin"].map(S.poshta);
  S.ADMIN = S.OQYTUSHY[0];                       // ескі кодпен үйлесімділік үшін
  S.oqytushyMa = (u) => !!(u && S.OQYTUSHY.includes(u.email));
  S.baga = null;                                 // оқытушы қойған бағалар (оқушы өзінікін көреді)
  S.onReady = (f) => { if (S.ready) f(); else S.cbs.push(f); };
  if (!window.firebase) { S.ready = true; return; }   // интернет жоқ: қонақ режимі
  if (!firebase.apps.length) firebase.initializeApp(cfg);
  const auth = S.auth = firebase.auth(), db = S.db = firebase.firestore();
  const TS = () => firebase.firestore.FieldValue.serverTimestamp();
  const ref = () => db.collection("sciencelab").doc(S.user.uid);
  const exp = document.body.dataset.exp || "";

  S.bos = (aty, login) => ({ aty, login, upai: 0, jetistik: {}, suraq: {}, tajiribe: {}, kirgen: {}, tirkelgen: TS(), songy: TS() });

  auth.onAuthStateChanged(async (u) => {
    S.user = u; S.data = null; S.baga = null;
    if (u && !S.oqytushyMa(u) && !S.noProfile) {
      try {
        const d = await ref().get();
        if (d.exists) S.data = Object.assign({ upai: 0, jetistik: {}, suraq: {}, tajiribe: {}, kirgen: {} }, d.data());
        else {
          // Бұрыннан бар аккаунт: атын бар профильден аламыз
          const login = u.email.split("@")[0]; let aty = S.pendingName || login;
          if (!S.pendingName) { try { const m = await db.collection("oqushylar").doc(u.uid).get(); if (m.exists && m.data().aty) aty = m.data().aty; } catch (e) { } }
          S.data = S.bos(aty, login); await ref().set(S.data);
        }
        // оқытушы қойған бағалар (ереже жаңартылмаса, қате береді: оны елемейміз)
        try { const b = await db.collection("sciencelab_baga").doc(u.uid).get(); S.baga = b.exists ? b.data() : null; } catch (e) { S.baga = null; }
        S.reiting();
        if (exp) { S.data.kirgen[exp] = Date.now(); ref().set({ kirgen: { [exp]: Date.now() }, songy: TS() }, { merge: true }).catch(fail); }
      } catch (e) { fail(e); }
    }
    S.ready = true; header(); showPts();
    S.cbs.splice(0).forEach(f => f());
  });
  function fail(e) { S.err = e; console.warn("Виртуалдық зертхана · Firebase:", e && e.code); }

  // тақырыптағы «Кіру / Тіркелу» батырмалары
  function header() {
    const a = document.getElementById("hdrIn"), b = document.getElementById("hdrReg");
    if (!a || !b) return;
    if (S.user) {
      const nm = (S.data && S.data.aty) || S.user.email.split("@")[0];
      const oq = S.oqytushyMa(S.user);
      // оқытушы аккаунты: оқытушы сайтында панельге, оқушы сайтында жай жазу (сілтеме жоқ)
      a.textContent = oq ? "Оқытушы" : nm; a.href = oq ? (S.PANEL || "#") : "profil.html";
      b.textContent = "Шығу"; b.href = "#";
      b.onclick = (e) => { e.preventDefault(); auth.signOut().then(() => location.reload()); };
    }
  }
  function showPts() { const el = document.querySelector(".pts b"); if (el && S.data) el.textContent = S.data.upai; }
  S.showPts = showPts;

  // Ұпай: бір жетістік үшін бір рет қана
  S.award = (key, n, title) => {
    if (!S.data) return false;
    if (S.data.jetistik[key]) return "dup";
    const j = { upai: n, aty: title, t: Date.now() };
    S.data.jetistik[key] = j; S.data.upai += n; showPts();
    ref().set({ upai: firebase.firestore.FieldValue.increment(n), jetistik: { [key]: j }, songy: TS() }, { merge: true }).catch(fail);
    S.reiting();
    return true;
  };
  // Рейтингке қысқаша нәтиже: аты, ұпайы, орындаған тәжірибе саны (бәріне көрінеді)
  let rt = null;
  S.reiting = () => {
    if (!S.data || !S.user) return;
    clearTimeout(rt);
    rt = setTimeout(() => {
      const d = S.data, C = window.SLcat;
      const r = { aty: d.aty || "", login: d.login || "", upai: d.upai || 0, songy: TS() };
      if (C) r.orynd = C.EXP.filter(e => e.done(d.tajiribe && d.tajiribe[e.k])).length;
      db.collection("sciencelab_reiting").doc(S.user.uid).set(r, { merge: true }).catch(fail);
    }, 1200);
  };
  // «Неге?» сұрағы: талпыныс саны және дұрыс па
  S.quiz = (e, ok) => {
    if (!S.data) return;
    const q = S.data.suraq[e] || { talpynys: 0, durys: false };
    if (q.durys) return;
    q.talpynys++; if (ok) q.durys = true; S.data.suraq[e] = q;
    ref().set({ suraq: { [e]: q }, songy: TS() }, { merge: true }).catch(fail);
  };
  // Тәжірибенің барысы
  S.progress = (e, obj) => {
    if (!S.data) return;
    S.data.tajiribe[e] = Object.assign(S.data.tajiribe[e] || {}, obj);
    ref().set({ tajiribe: { [e]: S.data.tajiribe[e] }, songy: TS() }, { merge: true }).catch(fail);
    S.reiting();
  };

  // Оқытушы жапқан тәжірибе
  db.collection("sciencelab_baptau").doc("negizgi").get().then(d => {
    S.settings = d.exists ? d.data() : {};
    if (exp && S.settings[exp] === false) {
      const o = document.createElement("div");
      o.style.cssText = "position:fixed;inset:76px 0 0;z-index:60;background:rgba(31,63,96,.95);display:grid;place-items:center;text-align:center;padding:24px";
      o.innerHTML = `<div><div class="kick" style="justify-content:center">Уақытша жабық</div><h1 class="serif" style="font:400 40px var(--serif);margin:18px 0 10px">Бұл тәжірибе әзірге жабық</h1><p class="mut">Оқытушы оны кейінірек ашады.</p><p style="margin-top:22px"><a class="b1" href="index.html">Басты бетке</a></p></div>`;
      document.body.appendChild(o);
    }
  }).catch(() => { S.settings = {}; });
})();
