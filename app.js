// ============================================
// FORTNITE CHAMPIONSHIP - APP.JS
// ============================================

// ---------- STATE ----------
const ADMIN_PASS = "xndz";
const STORAGE_KEY = "fn_champ_data_v2";

let appState = {
  role: null, // 'player' | 'admin'
  currentMode: "Solo",
  currentBuild: "No Build",
  viewMode: "Solo",
  viewBuild: "No Build",
  players: [],   // { id, name, mode, build, totalPoints, kills, games, placements }
  matches: [],   // { id, playerId, playerName, mode, build, kills, placement, points, date }
};

// ---------- PERSIST ----------
function saveData() {
  const toSave = {
    currentMode: appState.currentMode,
    currentBuild: appState.currentBuild,
    players: appState.players,
    matches: appState.matches,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      appState.currentMode = d.currentMode || "Solo";
      appState.currentBuild = d.currentBuild || "No Build";
      appState.players = d.players || [];
      appState.matches = d.matches || [];
      appState.viewMode = appState.currentMode;
      appState.viewBuild = appState.currentBuild;
    }
  } catch (e) { console.warn("Load failed", e); }
}

// ---------- POINTS FORMULA ----------
// Placement points: 1st=12, 2nd=9, 3rd=7, 4th=5, 5th=4, 6-10=3, 11-25=1, else 0
// Kill points: 1 per kill (cap 10)
function calcPoints(kills, placement) {
  let placePts = 0;
  if (placement === 1) placePts = 12;
  else if (placement === 2) placePts = 9;
  else if (placement === 3) placePts = 7;
  else if (placement === 4) placePts = 5;
  else if (placement === 5) placePts = 4;
  else if (placement <= 10) placePts = 3;
  else if (placement <= 25) placePts = 1;
  const killPts = Math.min(Number(kills) || 0, 10);
  return placePts + killPts;
}

// ---------- AUTH ----------
function enterAsPlayer() {
  appState.role = "player";
  loadData();
  initDashboard();
}

function showAdminLogin() {
  document.getElementById("modal-admin-login").style.display = "flex";
  document.getElementById("admin-password-input").value = "";
  document.getElementById("admin-pass-error").style.display = "none";
  setTimeout(() => document.getElementById("admin-password-input").focus(), 100);
}

function closeAdminLogin() {
  document.getElementById("modal-admin-login").style.display = "none";
}

function checkAdminPass() {
  const val = document.getElementById("admin-password-input").value;
  if (val === ADMIN_PASS) {
    closeAdminLogin();
    appState.role = "admin";
    loadData();
    initDashboard();
  } else {
    document.getElementById("admin-pass-error").style.display = "block";
    document.getElementById("admin-password-input").value = "";
    document.getElementById("admin-password-input").focus();
  }
}

function logout() {
  appState.role = null;
  document.getElementById("screen-main").style.display = "none";
  document.getElementById("screen-login").style.display = "flex";
}

// ---------- DASHBOARD INIT ----------
function initDashboard() {
  document.getElementById("screen-login").style.display = "none";
  document.getElementById("screen-main").style.display = "block";

  const isAdmin = appState.role === "admin";
  document.getElementById("header-role").textContent = isAdmin ? "⚙️ ADMIN" : "🎮 JOGADOR";
  document.getElementById("nav-admin").style.display = isAdmin ? "inline-block" : "none";

  updateModeBadge();
  showTab("tab-ranking");
  setViewMode(appState.viewMode, appState.viewBuild);

  if (isAdmin) refreshAdminPanel();
}

function updateModeBadge() {
  document.getElementById("mode-badge").textContent =
    `${appState.currentMode} · ${appState.currentBuild}`;
}

// ---------- TABS ----------
function showTab(tabId) {
  document.querySelectorAll(".tab-content").forEach(t => t.style.display = "none");
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  document.getElementById(tabId).style.display = "block";

  const navMap = {
    "tab-ranking": 0,
    "tab-matches": 1,
    "tab-admin": 2,
  };
  const navBtns = document.querySelectorAll(".nav-btn");
  const idx = navMap[tabId];
  if (navBtns[idx]) navBtns[idx].classList.add("active");

  if (tabId === "tab-ranking") renderRanking();
  if (tabId === "tab-matches") renderMatches();
  if (tabId === "tab-admin") refreshAdminPanel();
}

// ---------- VIEW MODE ----------
function setViewMode(mode, build) {
  appState.viewMode = mode;
  appState.viewBuild = build;

  // Update pills
  document.querySelectorAll(".mode-pill").forEach(p => p.classList.remove("active"));
  const pillId = `pill-${mode.toLowerCase()}-${build === "No Build" ? "nobuild" : "build"}`;
  const pill = document.getElementById(pillId);
  if (pill) pill.classList.add("active");

  renderRanking();
}

// ---------- RANKING ----------
function renderRanking() {
  const container = document.getElementById("ranking-table-container");
  const filtered = appState.players.filter(
    p => p.mode === appState.viewMode && p.build === appState.viewBuild
  );

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🏆</div>
        <p>NENHUM JOGADOR NESTA CATEGORIA</p>
        <p style="font-size:13px;margin-top:8px;color:#556">${appState.viewMode} · ${appState.viewBuild}</p>
      </div>`;
    return;
  }

  const sorted = [...filtered].sort((a, b) => b.totalPoints - a.totalPoints);

  let rows = sorted.map((p, i) => {
    const rank = i + 1;
    const rankClass = rank <= 3 ? `rank-${rank}` : "rank-other";
    const rowClass = rank <= 3 ? `rank-${rank}-row` : "";
    const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : rank;
    const kd = p.games > 0 ? (p.kills / p.games).toFixed(1) : "0.0";
    return `<tr class="${rowClass}">
      <td><span class="rank-pos ${rankClass}">${medal}</span></td>
      <td>
        <div class="player-name">${escHtml(p.name)}</div>
        <span class="player-tag">${p.mode} · ${p.build}</span>
      </td>
      <td><span class="points-value">${p.totalPoints}</span></td>
      <td class="kills-value">⚔️ ${p.kills}</td>
      <td class="games-value">${p.games}</td>
      <td class="kd-value">${kd}</td>
    </tr>`;
  }).join("");

  container.innerHTML = `
    <table class="ranking-table">
      <thead>
        <tr>
          <th>#</th>
          <th>JOGADOR</th>
          <th>PONTOS</th>
          <th>ELIMINAÇÕES</th>
          <th>PARTIDAS</th>
          <th>E/P</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

// ---------- MATCHES ----------
function renderMatches() {
  const container = document.getElementById("matches-container");
  if (appState.matches.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🎯</div><p>NENHUMA PARTIDA REGISTRADA</p></div>`;
    return;
  }

  const sorted = [...appState.matches].sort((a, b) => new Date(b.date) - new Date(a.date));
  container.innerHTML = sorted.map(m => {
    const modeBadgeClass = m.mode === "Solo" ? "badge-solo" : m.mode === "Duo" ? "badge-duo" : "badge-squads";
    const buildBadgeClass = m.build === "Build" ? "badge-build" : "badge-nobuild";
    const d = new Date(m.date);
    const timeStr = d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    return `
      <div class="match-item">
        <div class="match-player">${escHtml(m.playerName)}</div>
        <span class="match-badge ${modeBadgeClass}">${m.mode}</span>
        <span class="match-badge ${buildBadgeClass}">${m.build}</span>
        <div class="match-stat">Elim: <span>${m.kills}</span></div>
        <div class="match-stat">Pos: <span>#${m.placement}</span></div>
        <div class="match-pts">+${m.points} pts</div>
        <div class="match-time">${timeStr}</div>
      </div>`;
  }).join("");
}

// ---------- ADMIN: CONFIG ----------
function setMode(mode) {
  appState.currentMode = mode;
  ["solo", "duo", "squads"].forEach(m => {
    document.getElementById("tog-" + m).classList.toggle("active", m === mode.toLowerCase());
  });
  updateCurrentConfigDisplay();
  updateModeBadge();
  saveData();
}

function setBuild(build) {
  appState.currentBuild = build;
  document.getElementById("tog-nobuild").classList.toggle("active", build === "No Build");
  document.getElementById("tog-build").classList.toggle("active", build === "Build");
  updateCurrentConfigDisplay();
  updateModeBadge();
  saveData();
}

function updateCurrentConfigDisplay() {
  const el = document.getElementById("current-config-display");
  if (el) el.textContent = `⚡ MODO ATIVO: ${appState.currentMode} · ${appState.currentBuild}`;
}

// ---------- ADMIN: ADD PLAYER ----------
function addPlayer() {
  const name = document.getElementById("new-player-name").value.trim();
  const mode = document.getElementById("new-player-mode").value;
  const build = document.getElementById("new-player-build").value;
  if (!name) { showToast("❌ Digite o nome do jogador!"); return; }
  const exists = appState.players.find(
    p => p.name.toLowerCase() === name.toLowerCase() && p.mode === mode && p.build === build
  );
  if (exists) { showToast("❌ Jogador já existe nesta categoria!"); return; }
  appState.players.push({
    id: Date.now().toString(),
    name, mode, build,
    totalPoints: 0, kills: 0, games: 0,
  });
  saveData();
  document.getElementById("new-player-name").value = "";
  showToast(`✅ ${name} adicionado!`);
  refreshAdminPanel();
  renderRanking();
}

// ---------- ADMIN: ADD POINTS ----------
function addPoints() {
  const playerId = document.getElementById("points-player").value;
  const kills = parseInt(document.getElementById("points-kills").value) || 0;
  const placement = parseInt(document.getElementById("points-placement").value) || 1;
  if (!playerId) { showToast("❌ Selecione um jogador!"); return; }
  if (kills < 0) { showToast("❌ Eliminações inválidas!"); return; }
  if (placement < 1 || placement > 100) { showToast("❌ Colocação inválida (1-100)!"); return; }

  const pts = calcPoints(kills, placement);
  const player = appState.players.find(p => p.id === playerId);
  if (!player) { showToast("❌ Jogador não encontrado!"); return; }

  player.totalPoints += pts;
  player.kills += kills;
  player.games += 1;

  appState.matches.push({
    id: Date.now().toString(),
    playerId: player.id,
    playerName: player.name,
    mode: player.mode,
    build: player.build,
    kills, placement, points: pts,
    date: new Date().toISOString(),
  });

  saveData();
  document.getElementById("points-kills").value = "";
  document.getElementById("points-placement").value = "";
  document.getElementById("points-preview").textContent = "Pontos: 0";
  showToast(`✅ +${pts} pts para ${player.name}!`);
  refreshAdminPanel();
  renderRanking();
}

function updatePointsPreview() {
  const kills = parseInt(document.getElementById("points-kills").value) || 0;
  const placement = parseInt(document.getElementById("points-placement").value) || 1;
  const pts = calcPoints(kills, placement);
  document.getElementById("points-preview").textContent = `Pontos: ${pts}`;
}

function removePlayer(id) {
  if (!confirm("Remover este jogador e todas as suas partidas?")) return;
  const player = appState.players.find(p => p.id === id);
  appState.players = appState.players.filter(p => p.id !== id);
  appState.matches = appState.matches.filter(m => m.playerId !== id);
  saveData();
  showToast(`🗑️ ${player ? player.name : "Jogador"} removido!`);
  refreshAdminPanel();
  renderRanking();
}

function editPlayerPoints(id) {
  const input = document.getElementById("edit-pts-" + id);
  const val = parseInt(input.value);
  if (isNaN(val) || val < 0) { showToast("❌ Valor inválido!"); return; }
  const player = appState.players.find(p => p.id === id);
  if (!player) return;
  player.totalPoints = val;
  saveData();
  showToast(`✅ Pontos de ${player.name} atualizados!`);
  refreshAdminPanel();
  renderRanking();
}

// ---------- ADMIN: REFRESH PANEL ----------
function refreshAdminPanel() {
  // Sync toggles
  ["solo", "duo", "squads"].forEach(m => {
    const el = document.getElementById("tog-" + m);
    if (el) el.classList.toggle("active", appState.currentMode.toLowerCase() === m);
  });
  if (document.getElementById("tog-nobuild")) {
    document.getElementById("tog-nobuild").classList.toggle("active", appState.currentBuild === "No Build");
    document.getElementById("tog-build").classList.toggle("active", appState.currentBuild === "Build");
  }
  updateCurrentConfigDisplay();

  // Populate player select
  const sel = document.getElementById("points-player");
  if (sel) {
    const prev = sel.value;
    sel.innerHTML = '<option value="">-- Selecionar Jogador --</option>';
    appState.players.forEach(p => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = `${p.name} (${p.mode} · ${p.build})`;
      sel.appendChild(opt);
    });
    if (prev) sel.value = prev;
  }

  // Manage players list
  const list = document.getElementById("manage-players-list");
  if (!list) return;
  if (appState.players.length === 0) {
    list.innerHTML = `<div class="empty-state" style="padding:24px"><div class="empty-icon" style="font-size:32px">👥</div><p>Nenhum jogador cadastrado</p></div>`;
    return;
  }
  const sorted = [...appState.players].sort((a, b) => {
    const key = p => `${p.mode}|${p.build}`;
    return key(a).localeCompare(key(b)) || b.totalPoints - a.totalPoints;
  });
  list.innerHTML = sorted.map(p => {
    const modeCls = p.mode === "Solo" ? "badge-solo" : p.mode === "Duo" ? "badge-duo" : "badge-squads";
    const buildCls = p.build === "Build" ? "badge-build" : "badge-nobuild";
    return `
      <div class="manage-player-item">
        <div class="mp-name">${escHtml(p.name)}</div>
        <span class="match-badge ${modeCls}" style="font-size:11px">${p.mode}</span>
        <span class="match-badge ${buildCls}" style="font-size:11px">${p.build}</span>
        <div class="mp-pts">⭐ ${p.totalPoints} pts</div>
        <div class="mp-actions">
          <input type="number" id="edit-pts-${p.id}" class="mp-edit-pts" value="${p.totalPoints}" min="0" placeholder="Pts"/>
          <button class="fn-btn fn-btn-sm fn-btn-primary" onclick="editPlayerPoints('${p.id}')">OK</button>
          <button class="fn-btn fn-btn-danger" onclick="removePlayer('${p.id}')">🗑️</button>
        </div>
      </div>`;
  }).join("");
}

// ---------- UTILS ----------
function escHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.style.display = "block";
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => { t.style.display = "none"; }, 3000);
}

// ---------- PARTICLES ----------
function initParticles() {
  const container = document.getElementById("particles");
  for (let i = 0; i < 30; i++) {
    const p = document.createElement("div");
    p.className = "particle";
    p.style.left = Math.random() * 100 + "vw";
    p.style.animationDuration = (6 + Math.random() * 10) + "s";
    p.style.animationDelay = (-Math.random() * 10) + "s";
    p.style.width = p.style.height = (1 + Math.random() * 2) + "px";
    p.style.opacity = 0.1 + Math.random() * 0.3;
    container.appendChild(p);
  }
}

// ---------- LIVE INPUT LISTENERS ----------
document.addEventListener("DOMContentLoaded", () => {
  initParticles();

  // Points preview on input
  document.addEventListener("input", e => {
    if (e.target.id === "points-kills" || e.target.id === "points-placement") {
      updatePointsPreview();
    }
  });
});
