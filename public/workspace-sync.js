import { isMeasurementData } from "./data-format.js";

const ui = Object.fromEntries([
  "AccountBtn", "Account", "Status", "Retry", "Seed", "UseDevice", "UseDefaults", "Conflict",
  "KeepDevice", "UseCloud", "Dialog", "Title", "Help", "AuthMessage", "AuthForm", "EmailField",
  "Email", "PasswordField", "Password", "Submit", "Signup", "Recover", "Back", "Close",
].map(name => [name, document.getElementById(`sync${name}`)]));

const deviceStatus = "Data bly op hierdie toestel totdat jy inteken.";
const syncedStatus = "✓ Data gesinkroniseer";
const offlineStatus = "Vanlyn. Veranderinge sinkroniseer wanneer jy weer aanlyn is.";
const workspaceKey = id => `deKeurWorkspace_v1:${id}`;
let account = null;
let syncTimer;
let identity;
let mode = "login";
let inviteToken;
let authBusy = false;

function setStatus(message) {
  if (ui.Status.textContent !== message) ui.Status.textContent = message;
}

function readWorkspace(id) {
  try {
    const saved = JSON.parse(localStorage.getItem(workspaceKey(id)));
    return isMeasurementData(saved?.data) ? saved : null;
  } catch { return null; }
}

function storeWorkspace(target, workspace) {
  localStorage.setItem(workspaceKey(target.id), JSON.stringify(workspace));
  target.workspace = workspace;
}

function updateActions() {
  ui.Account.textContent = account?.email || "Hierdie toestel";
  ui.AccountBtn.textContent = account && !account.needsLogin ? "🚪 Teken uit" : "✉️ Teken in om te sinkroniseer";
  ui.Retry.hidden = !account || account.needsLogin || account.chooseSeed || !!account.conflict;
  ui.Seed.hidden = !account?.chooseSeed;
  ui.Conflict.hidden = !account?.conflict;
}

function connect(user) {
  if (user && account?.id === user.id) {
    account.email = user.email;
    account.needsLogin = false;
  } else {
    const wasLinked = !!account?.workspace;
    clearTimeout(syncTimer);
    account = user ? { id: user.id, email: user.email, workspace: readWorkspace(user.id) } : null;
    if (account?.workspace) replaceMeasurements(account.workspace.data);
    else if (wasLinked) replaceMeasurements(readDeviceData() || DEFAULT_DATA);
  }
  updateActions();
  if (!account) setStatus(deviceStatus);
  else if (!navigator.onLine) setStatus(offlineStatus);
  else {
    setStatus(account.workspace?.dirty ? "Plaaslike veranderinge wag om te sinkroniseer." : "Soek wolkdata…");
    void synchronize();
  }
}

function editingMeasurements() {
  return document.activeElement?.matches("#contentArea :is(input, textarea, select)");
}

function useWorkspace(target, data, revision, dirty) {
  storeWorkspace(target, { data, revision, dirty });
  replaceMeasurements(data);
}

async function workspaceRequest(target, snapshot) {
  const headers = { "X-Workspace-Account": target.id };
  if (snapshot) headers["Content-Type"] = "application/json";
  const options = {
    method: snapshot ? "PUT" : "POST", headers, cache: "no-store", signal: AbortSignal.timeout(15000),
    body: snapshot ? JSON.stringify({ revision: snapshot.revision, data: snapshot.data }) : undefined,
  };
  let result = await fetch("/api/workspace", options);
  if (result.status === 401 && account === target) {
    const refreshed = await identity.refreshSession();
    if (refreshed && account === target) result = await fetch("/api/workspace", options);
  }
  return result;
}

async function synchronize() {
  const target = account;
  if (!target || target.busy || target.needsLogin || target.conflict || target.chooseSeed || authBusy) return;
  if (!navigator.onLine) {
    setStatus(offlineStatus);
    return;
  }
  const before = target.workspace;
  const pending = before?.dirty ? before : null;
  if (!pending && (editingMeasurements() || ui.Dialog.open)) return;
  target.busy = true;
  let replay = false;
  try {
    if (pending) setStatus("Stoor veranderinge in die wolk…");
    const result = await workspaceRequest(target, pending);
    if (account !== target) return;
    if (result.status === 401) {
      target.needsLogin = true;
      setStatus("Teken weer in om te sinkroniseer. Jou plaaslike data bly behoue.");
      updateActions();
      return;
    }
    if (result.status === 400 || result.status === 413) {
      setStatus("Kon nie hierdie data na die wolk stuur nie. Maak 'n JSON-rugsteun; jou data bly op dié toestel.");
      return;
    }
    if (!result.ok && result.status !== 409) throw new Error();
    const cloud = await result.json();
    if (account !== target) return;
    if (result.status === 409) {
      target.conflict = cloud;
      setStatus("Albei rekenaars het veranderinge. Maak eers 'n JSON-rugsteun en kies dan watter weergawe om te behou.");
    } else if (pending) {
      replay = target.workspace !== pending;
      storeWorkspace(target, { ...target.workspace, revision: cloud.revision, dirty: replay });
      if (!replay) setStatus(syncedStatus);
    } else if (target.workspace === before && !editingMeasurements() && !ui.Dialog.open) {
      if (cloud.data) {
        if (!isMeasurementData(cloud.data)) throw new Error();
        if (cloud.revision !== before?.revision) useWorkspace(target, cloud.data, cloud.revision, false);
        setStatus(syncedStatus);
      } else if (readDeviceData()) {
        target.chooseSeed = true;
        setStatus("Hierdie rekening het nog geen data nie. Kies waarmee om te begin.");
      } else {
        useWorkspace(target, DEFAULT_DATA, 0, true);
        replay = true;
      }
    }
    updateActions();
  } catch {
    if (account === target) setStatus(navigator.onLine
      ? "Kon nie sinkroniseer nie. Jou plaaslike data bly behoue; probeer weer."
      : offlineStatus);
  } finally {
    target.busy = false;
    if (replay && account === target) scheduleSync();
  }
}

function scheduleSync() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(synchronize, 500);
}

window.saveLinkedData = data => {
  if (!account?.workspace) return false;
  const workspace = { data: structuredClone(data), revision: account.workspace.revision, dirty: true };
  account.workspace = workspace;
  storeWorkspace(account, workspace);
  if (!account.conflict && !account.needsLogin) {
    setStatus(navigator.onLine ? "Plaaslike veranderinge wag om te sinkroniseer." : offlineStatus);
    scheduleSync();
  }
  return true;
};

function chooseSeed(data) {
  if (!account?.chooseSeed) return;
  if (!isMeasurementData(data)) {
    setStatus("Dié toesteldata kan nie gesinkroniseer word nie. Maak 'n JSON-rugsteun of begin met voorbeelddata.");
    return;
  }
  try {
    useWorkspace(account, data, 0, true);
    account.chooseSeed = false;
    updateActions();
    void synchronize();
  } catch { setStatus("Kon nie data op hierdie toestel stoor nie."); }
}

function resolveConflict(keepDevice) {
  const cloud = account?.conflict;
  if (!cloud) return;
  const question = keepDevice ? "Vervang die wolkweergawe met dié toestel se data?"
    : "Vervang hierdie toestel se weergawe met die wolkweergawe?";
  if (!confirm(question)) return;
  try {
    if (keepDevice) storeWorkspace(account, { ...account.workspace, revision: cloud.revision, dirty: true });
    else useWorkspace(account, cloud.data || DEFAULT_DATA, cloud.revision, !cloud.data);
    account.conflict = null;
    updateActions();
    void synchronize();
  } catch { setStatus("Kon nie data op hierdie toestel stoor nie."); }
}

const dialogCopy = {
  login: ["Teken in by De Keur", "Gebruik dieselfde e-posrekening op albei rekenaars om jou metings te deel.", "Teken in"],
  signup: ["Skep jou De Keur-rekening", "Bevestig jou e-posadres nadat jy geregistreer het.", "Skep rekening"],
  recover: ["Stel jou wagwoord terug", "Ons stuur 'n skakel na jou e-posadres.", "Stuur skakel"],
  reset: ["Kies 'n nuwe wagwoord", "Gebruik minstens 6 karakters.", "Stoor nuwe wagwoord"],
  invite: ["Aanvaar jou uitnodiging", "Kies 'n wagwoord van minstens 6 karakters.", "Aanvaar uitnodiging"],
};

function setMode(nextMode, message = "") {
  mode = nextMode;
  const [title, help, action] = dialogCopy[mode];
  ui.Title.textContent = title;
  ui.Help.textContent = help;
  ui.Submit.textContent = action;
  ui.AuthMessage.textContent = message;
  ui.Signup.hidden = ui.Recover.hidden = mode !== "login";
  ui.Back.hidden = !["signup", "recover"].includes(mode);
  ui.EmailField.hidden = ui.Email.disabled = ["reset", "invite"].includes(mode);
  ui.PasswordField.hidden = ui.Password.disabled = mode === "recover";
  ui.Password.autocomplete = mode === "login" ? "current-password" : "new-password";
  ui.Password.minLength = mode === "login" ? 0 : 6;
  ui.Password.value = "";
}

function showDialog(nextMode, message) {
  setMode(nextMode, message);
  if (!ui.Dialog.open) ui.Dialog.showModal();
}

function authError(error) {
  if (!navigator.onLine) return "Koppel aan die internet en probeer weer.";
  if (!identity) return "Inteken is nie nou beskikbaar nie. Herlaai die toepassing en probeer weer.";
  if (error?.status === 429) return "Te veel pogings. Wag 'n rukkie en probeer weer.";
  if (mode === "login" && [400, 401].includes(error?.status)) return "Kontroleer jou e-posadres en wagwoord, en maak seker jy het jou e-posadres bevestig.";
  if (mode === "signup" && error?.status === 403) return "Hierdie projek aanvaar slegs rekeninge op uitnodiging.";
  return "Kon nie die versoek voltooi nie. Kontroleer jou besonderhede of probeer later weer.";
}

async function submitAuth(event) {
  event.preventDefault();
  if (authBusy) return;
  authBusy = true;
  const buttons = [...ui.AuthForm.querySelectorAll("button")];
  buttons.forEach(button => { button.disabled = true; });
  ui.AuthMessage.textContent = "Besig…";
  let signedIn;
  try {
    const sdk = await identityReady;
    const email = ui.Email.value.trim();
    const password = ui.Password.value;
    if (mode === "login") signedIn = await sdk.login(email, password);
    if (mode === "signup") {
      const user = await sdk.signup(email, password);
      if (user.confirmedAt) signedIn = user;
      else setMode("login", "Kyk in jou posbus vir die bevestigingskakel. Teken daarna in.");
    }
    if (mode === "recover") {
      await sdk.requestPasswordRecovery(email);
      setMode("login", "As die rekening bestaan, ontvang jy 'n skakel per e-pos.");
    }
    if (mode === "reset") signedIn = await sdk.updateUser({ password });
    if (mode === "invite") {
      const user = await sdk.acceptInvite(inviteToken, password);
      inviteToken = undefined;
      signedIn = await sdk.login(user.email, password);
    }
  } catch (error) { ui.AuthMessage.textContent = authError(error); }
  finally {
    authBusy = false;
    buttons.forEach(button => { button.disabled = false; });
  }
  if (signedIn) {
    ui.Dialog.close();
    connect(signedIn);
  }
}

const identityReady = import("/identity-client.js");
async function restoreSession() {
  try {
    identity = await identityReady;
    const callback = await identity.handleAuthCallback();
    identity.onAuthChange((event, user) => {
      if (!authBusy && (event === "login" || event === "logout")) connect(user);
    });
    if (callback?.type === "recovery") showDialog("reset");
    else if (callback?.type === "invite") {
      inviteToken = callback.token;
      showDialog("invite");
    } else connect(await identity.getUser());
  } catch {
    if (location.hash) showDialog("login", "Hierdie e-poskakel kon nie oopmaak nie. Teken in of vra vir 'n nuwe skakel.");
  }
}

ui.AccountBtn.addEventListener("click", async () => {
  if (!account || account.needsLogin) {
    if (account?.email) ui.Email.value = account.email;
    showDialog("login");
    return;
  }
  if (account.workspace?.dirty && !confirm("Sommige veranderinge is nog net op dié toestel. Teken uit en sinkroniseer dit later?")) return;
  ui.AccountBtn.disabled = true;
  try {
    await identity.logout();
    connect(null);
  } catch { setStatus("Kon nie uitteken nie. Maak seker jy is aanlyn en probeer weer."); }
  finally { ui.AccountBtn.disabled = false; }
});
ui.AuthForm.addEventListener("submit", submitAuth);
ui.Signup.addEventListener("click", () => setMode("signup"));
ui.Recover.addEventListener("click", () => setMode("recover"));
ui.Back.addEventListener("click", () => setMode("login"));
ui.Close.addEventListener("click", () => ui.Dialog.close());
ui.Dialog.addEventListener("close", () => { ui.Password.value = ""; });
ui.Dialog.addEventListener("cancel", event => { if (authBusy) event.preventDefault(); });
ui.Retry.addEventListener("click", synchronize);
ui.UseDevice.addEventListener("click", () => chooseSeed(readDeviceData()));
ui.UseDefaults.addEventListener("click", () => chooseSeed(DEFAULT_DATA));
ui.KeepDevice.addEventListener("click", () => resolveConflict(true));
ui.UseCloud.addEventListener("click", () => resolveConflict(false));
window.addEventListener("online", synchronize);
window.addEventListener("offline", () => { if (account && !account.conflict) setStatus(offlineStatus); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) void synchronize(); });
setInterval(() => { if (!document.hidden) void synchronize(); }, 20000);
void restoreSession();
