(() => {
  const STORAGE_KEY = "deKeurUieData_v2";
  const META_KEY = "deKeurSyncMeta_v1";
  const TABLE = "app_data";
  let supabase = null;
  let session = null;
  let saveTimer = null;
  let originalSaveState = null;

  function configured() {
    const c = window.DEKEUR_SUPABASE || {};
    return /^https:\/\//.test(c.url || "") && !!c.anonKey;
  }

  function metaGet(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }

  function metaSet(key, value) {
    try { localStorage.setItem(key, value); } catch (_) {}
  }

  function setStatus(text, kind = "") {
    const el = document.getElementById("syncStatus");
    if (el) {
      el.textContent = text;
      el.dataset.kind = kind;
    }
  }

  function addStyles() {
    if (document.getElementById("syncStyles")) return;
    const style = document.createElement("style");
    style.id = "syncStyles";
    style.textContent = `
      .sync-wrap{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      #syncStatus{font-size:.78rem;opacity:.9}
      #syncStatus[data-kind="error"]{color:#ffd7d7}
      #syncStatus[data-kind="ok"]{color:#d7ffd7}
      .sync-dialog{border:none;border-radius:10px;padding:22px 24px;max-width:440px;width:calc(100% - 32px);background:var(--card);color:var(--text)}
      .sync-dialog::backdrop{background:rgba(20,36,26,.45)}
      .sync-dialog h2{margin:0 0 8px;color:var(--primary-dark)}
      .sync-dialog p{line-height:1.45;font-size:.9rem}
      .sync-dialog input{width:100%;padding:9px;margin:8px 0 12px;border:1px solid var(--border);border-radius:6px;background:var(--surface);color:var(--text)}
      .sync-actions{display:flex;justify-content:flex-end;gap:8px}
      .sync-notice{position:fixed;z-index:1001;left:18px;right:18px;bottom:18px;padding:10px 14px;border-radius:7px;background:#9a6700;color:#fff;font-size:.82rem}
    `;
    document.head.appendChild(style);
  }

  function addUi() {
    addStyles();
    const actions = document.querySelector(".header-actions") || document.querySelector("header") || document.body;

    if (!document.getElementById("syncLoginBtn")) {
      const wrap = document.createElement("div");
      wrap.className = "sync-wrap";
      wrap.innerHTML = `
        <button id="syncLoginBtn" class="btn-light" type="button">✉️ Teken in / Sinkroniseer</button>
        <button id="syncLogoutBtn" class="btn-light" type="button" hidden>🚪 Teken uit</button>
        <span id="syncStatus"></span>
      `;
      actions.appendChild(wrap);

      document.getElementById("syncLoginBtn").addEventListener("click", openLogin);
      document.getElementById("syncLogoutBtn").addEventListener("click", logout);
    }

    if (!document.getElementById("syncDialog")) {
      const dialog = document.createElement("dialog");
      dialog.id = "syncDialog";
      dialog.className = "sync-dialog";
      dialog.innerHTML = `
        <h2>✉️ Sinkroniseer De Keur-data</h2>
        <p>Voer jou e-posadres in. Ons stuur 'n veilige aanmeldskakel na jou posbus—geen wagwoord nodig nie.</p>
        <form id="syncLoginForm">
          <label for="syncEmail">E-posadres</label>
          <input id="syncEmail" type="email" autocomplete="email" required placeholder="naam@voorbeeld.co.za">
          <div class="sync-actions">
            <button id="syncCancelBtn" class="btn-light" type="button">Kanselleer</button>
            <button id="syncSendBtn" class="btn-primary" type="submit">Stuur aanmeldskakel</button>
          </div>
        </form>
      `;
      document.body.appendChild(dialog);
      document.getElementById("syncCancelBtn").addEventListener("click", () => dialog.close());
      document.getElementById("syncLoginForm").addEventListener("submit", sendMagicLink);
    }

    updateUi();
  }

  function updateUi() {
    const login = document.getElementById("syncLoginBtn");
    const logout = document.getElementById("syncLogoutBtn");
    if (!login || !logout) return;
    if (session) {
      login.hidden = true;
      logout.hidden = false;
      setStatus(session.user.email || "Ingeteken", "ok");
    } else {
      login.hidden = false;
      logout.hidden = true;
      setStatus(configured() ? "Alleen op hierdie toestel" : "Sinkronisering moet opgestel word", configured() ? "" : "error");
    }
  }

  function openLogin() {
    if (!configured()) {
      const notice = document.createElement("div");
      notice.className = "sync-notice";
      notice.textContent = "Sinkronisering: vul jou Supabase Project URL en anon key in public/sync-config.js, en laat die app herbegin.";
      document.body.appendChild(notice);
      setTimeout(() => notice.remove(), 9000);
      return;
    }
    const dialog = document.getElementById("syncDialog");
    if (dialog && dialog.showModal) dialog.showModal();
  }

  async function sendMagicLink(event) {
    event.preventDefault();
    if (!configured()) return;
    const email = document.getElementById("syncEmail").value.trim();
    const send = document.getElementById("syncSendBtn");
    send.disabled = true;
    setStatus("Stuur aanmeldskakel…");
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: location.origin }
    });
    send.disabled = false;
    if (error) {
      setStatus(error.message, "error");
      return;
    }
    document.getElementById("syncDialog").close();
    setStatus("Kyk in jou e-pos vir die aanmeldskakel");
  }

  async function logout() {
    if (!supabase) return;
    await supabase.auth.signOut();
  }

  function latestLocalUpdate() {
    const value = metaGet(META_KEY);
    return value ? new Date(value).getTime() : 0;
  }

  function markLocalUpdated() {
    metaSet(META_KEY, new Date().toISOString());
  }

  async function pushNow() {
    if (!supabase || !session) return;
    let data;
    try { data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch (_) { data = null; }
    if (!data) return;

    const now = new Date().toISOString();
    const { error } = await supabase.from(TABLE).upsert({
      user_id: session.user.id,
      data,
      updated_at: now
    }, { onConflict: "user_id" });

    if (error) {
      setStatus(error.message, "error");
    } else {
      metaSet(META_KEY, now);
      setStatus("✓ Data gesinkroniseer", "ok");
    }
  }

  function schedulePush() {
    if (!session) return;
    clearTimeout(saveTimer);
    markLocalUpdated();
    setStatus("Stoor na Wolk…");
    saveTimer = setTimeout(pushNow, 700);
  }

  async function pullAndResolve() {
    if (!session) return;
    setStatus("Laai Wolk-data…");
    const { data: row, error } = await supabase.from(TABLE).select("data,updated_at").eq("user_id", session.user.id).maybeSingle();
    if (error) {
      setStatus(error.message, "error");
      return;
    }

    const remoteTime = row && row.updated_at ? new Date(row.updated_at).getTime() : 0;
    const localTime = latestLocalUpdate();

    if (row && remoteTime >= localTime) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(row.data));
      metaSet(META_KEY, row.updated_at);
      if (typeof window.render === "function") window.render();
      setStatus("✓ Wolk-data gelaai", "ok");
    } else if (row) {
      await pushNow();
    } else {
      await pushNow();
    }
  }

  function wrapSaveState() {
    if (typeof window.saveState === "function") {
      if (originalSaveState) return;
      originalSaveState = window.saveState;
      window.saveState = function () {
        const result = originalSaveState.apply(this, arguments);
        schedulePush();
        return result;
      };
    } else {
      setTimeout(wrapSaveState, 100);
    }
  }

  async function loadSupabase() {
    if (!configured()) return;
    if (!window.supabase) {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js";
        script.onload = resolve;
        script.onerror = () => reject(new Error("Kon nie Supabase-lêer laai nie"));
        document.head.appendChild(script);
      });
    }

    supabase = window.supabase.createClient(window.DEKEUR_SUPABASE.url, window.DEKEUR_SUPABASE.anonKey);
    supabase.auth.getSession().then(({ data }) => {
      session = data.session;
      updateUi();
      if (session) pullAndResolve();
    });

    supabase.auth.onAuthStateChange((_event, nextSession) => {
      const changed = !!session !== !!nextSession || (session && nextSession && session.user.id !== nextSession.user.id);
      session = nextSession;
      updateUi();
      if (changed && session) pullAndResolve();
    });

    supabase.channel("dekeur-cloud-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: TABLE, filter: `user_id=eq.${session?.user?.id || "00000000-0000-0000-0000-000000000000"}` }, () => {
        if (session) pullAndResolve();
      })
      .subscribe();
  }

  addUi();
  wrapSaveState();
  loadSupabase().catch(error => setStatus(error.message, "error"));
})();
