const SCORE_THRESHOLDS = [
  { min: -99999, max: 3000, value: 120 },
  { min: 3001, max: 6000, value: 150 },
  { min: 6001, max: 9000, value: 180 },
  { min: 9001, max: 12000, value: 200 },
  { min: 12001, max: 15000, value: 250 },
  { min: 15001, max: 18000, value: 280 },
  { min: 18001, max: 20000, value: 300 },
  { min: 20001, max: 999999, value: 300 },
];

let state = {
  active: false,
  players: [],
  history: []
};

let currentModalMode = 'new';
let editingRoundIdx = null;
let currentRoundData = {};
let activeTabPlayer = '';

// --- Inicialización ---

function init() {
  const saved = localStorage.getItem('pata_v3_state');
  if (saved) state = JSON.parse(saved);
  
  if (!state.active) {
    renderSetupScreen();
  } else {
    document.getElementById('setup-overlay').classList.remove('active');
    renderDashboard();
  }
}

function saveState() {
  localStorage.setItem('pata_v3_state', JSON.stringify(state));
}

// --- Pantalla de Configuración ---

function renderSetupScreen() {
  const overlay = document.getElementById('setup-overlay');
  overlay.classList.add('active');
  
  const countContainer = document.getElementById('player-count-btns');
  countContainer.innerHTML = '';
  for (let i = 2; i <= 10; i++) {
    const btn = document.createElement('button');
    btn.className = 'btn-secondary';
    btn.textContent = i;
    btn.onclick = () => selectCount(i);
    countContainer.appendChild(btn);
  }
}

function selectCount(num) {
  const btns = document.querySelectorAll('#player-count-btns button');
  btns.forEach(b => b.classList.remove('btn-primary'));
  btns[num - 2].classList.add('btn-primary');

  document.getElementById('player-names-section').style.display = 'block';
  const inputList = document.getElementById('player-inputs');
  const startBtn = document.getElementById('start-game-btn');
  
  startBtn.style.display = 'flex';
  inputList.innerHTML = '';
  for (let i = 1; i <= num; i++) {
    const input = document.createElement('input');
    input.placeholder = `Nombre Jugador ${i}`;
    input.className = 'player-name-input';
    inputList.appendChild(input);
  }
  
  startBtn.onclick = () => {
    const inputs = document.querySelectorAll('.player-name-input');
    const names = Array.from(inputs).map((inp, idx) => inp.value.trim() || `Jugador ${idx + 1}`);
    state.players = names.map(name => ({ name, total: 0 }));
    state.active = true;
    state.history = [];
    saveState();
    document.getElementById('setup-overlay').classList.remove('active');
    renderDashboard();
  };
}

// --- Tablero e Historial ---

function renderDashboard() {
  const scoreboard = document.getElementById('scoreboard');
  scoreboard.innerHTML = '';
  
  const totals = {};
  state.players.forEach(p => totals[p.name] = 0);
  state.history.forEach(round => {
    Object.entries(round.scores).forEach(([name, pts]) => {
      totals[name] += pts;
    });
  });

  state.players.forEach((p, idx) => {
    p.total = totals[p.name] || 0;
    const card = document.createElement('div');
    card.className = 'player-card';
    card.style.animationDelay = `${idx * 0.05}s`;
    const threshold = SCORE_THRESHOLDS.find(t => p.total >= t.min && p.total <= t.max);
    const bajada = threshold ? threshold.value : 120;
    
    card.innerHTML = `
      <div class="player-name">${p.name}</div>
      <div class="player-score">${p.total.toLocaleString()}</div>
      <div class="bajada-tag">Bajada: ${bajada}</div>
    `;
    scoreboard.appendChild(card);
  });
  renderHistory();
}

function renderHistory() {
  const list = document.getElementById('history-list');
  list.innerHTML = '';
  if (state.history.length === 0) {
    list.innerHTML = '<p style="color:var(--text-secondary); text-align:center; padding:2rem;">Sin rondas registradas.</p>';
    return;
  }

  [...state.history].reverse().forEach((round, revIdx) => {
    const idx = state.history.length - 1 - revIdx;
    const item = document.createElement('div');
    item.className = 'history-card';
    item.innerHTML = `
      <div style="display:flex; justify-content:space-between; margin-bottom:0.75rem;">
        <div>
          <span class="history-round-num">Ronda ${idx + 1}</span>
          <div style="font-size:0.7rem; color:var(--text-secondary);">${new Date(round.timestamp).toLocaleTimeString()}</div>
        </div>
        <div style="display:flex; gap:0.5rem;">
          <button class="btn-secondary" style="padding:0.4rem; font-size:0.8rem;" onclick="editRound(${idx})">✏️</button>
          <button class="btn-secondary" style="padding:0.4rem; font-size:0.8rem; border-color:var(--danger);" onclick="deleteRound(${idx})">🗑️</button>
        </div>
      </div>
      <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:0.4rem; border-top:1px solid rgba(255,255,255,0.03); padding-top:0.6rem;">
        ${Object.entries(round.scores).map(([name, pts]) => `
          <div style="font-size:0.8rem; display:flex; justify-content:space-between;">
            <span style="color:var(--text-secondary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${name}:</span>
            <span style="font-weight:700; color:${pts >= 0 ? 'var(--success)' : 'var(--danger)'}">${pts >= 0 ? '+' : ''}${pts.toLocaleString()}</span>
          </div>
        `).join('')}
      </div>
    `;
    list.appendChild(item);
  });
}

// --- Captura de Puntos (Modal) ---

const FIELDS = [
  { id: 'limpias', label: 'Canastas Limpias', pts: 500, type: 'counter' },
  { id: 'sucias', label: 'Canastas Sucias', pts: 300, type: 'counter' },
  { id: 'partidaLimpia', label: 'Extras Partida Limpia', pts: 500, type: 'counter' },
  { id: 'partidaSucia', label: 'Extras Partida Sucia', pts: 300, type: 'counter' },
  { id: 'sieteCanastas', label: '7 o más Canastas', pts: 2000, type: 'counter' },
  { id: 'jokerLimpia', label: 'Comodín Joker Limpia', pts: 5000, type: 'canasta' },
  { id: 'jokerSucia', label: 'Comodín Joker Sucia', pts: 2000, type: 'canasta' },
  { id: 'patoLimpia', label: 'Comodín Pato Limpio', pts: 4000, type: 'canasta' },
  { id: 'rojo3', label: '3 Rojos', pts: -200, type: 'counter' },
  { id: 'negro3', label: '3 Negros', pts: -100, type: 'counter' },
  { id: 'conteo', label: 'Conteo de Cartas (+/-)', pts: 1, type: 'input' }
];

function openModal(mode, idx = null) {
  currentModalMode = mode;
  editingRoundIdx = idx;
  const existing = idx !== null ? state.history[idx] : null;
  
  currentRoundData = {
    timestamp: existing ? existing.timestamp : Date.now(),
    idaWinner: existing ? existing.idaWinner : null,
    playerData: {}
  };
  
  state.players.forEach(p => {
    currentRoundData.playerData[p.name] = existing ? { ...existing.playerData[p.name] } : {
      limpias: 0, sucias: 0, partidaLimpia: 0, partidaSucia: 0,
      sieteCanastas: 0, jokerLimpia: 'none', jokerSucia: 'none',
      patoLimpia: 'none', rojo3: 0, negro3: 0, conteo: 0
    };
  });

  document.getElementById('modal-title').textContent = mode === 'new' ? 'Nueva Ronda' : `Editando Ronda ${idx+1}`;
  renderIdaSelector();
  activeTabPlayer = state.players[0].name;
  renderTabs();
  renderForm();
  document.getElementById('modal').classList.add('active');
}

function renderIdaSelector() {
  const container = document.getElementById('ida-selector');
  container.innerHTML = `<button class="btn-secondary ${!currentRoundData.idaWinner ? 'active' : ''}" onclick="setIda(null)">Nadie</button>`;
  state.players.forEach(p => {
    const btn = document.createElement('button');
    btn.className = `btn-secondary ${currentRoundData.idaWinner === p.name ? 'active' : ''}`;
    btn.textContent = p.name;
    btn.onclick = () => { currentRoundData.idaWinner = p.name; renderIdaSelector(); };
    container.appendChild(btn);
  });
}

function setIda(name) { currentRoundData.idaWinner = name; renderIdaSelector(); }

function renderTabs() {
  const container = document.getElementById('player-selector-tab');
  container.innerHTML = '';
  state.players.forEach(p => {
    const btn = document.createElement('button');
    btn.className = `btn-secondary ${activeTabPlayer === p.name ? 'active' : ''}`;
    btn.textContent = p.name;
    btn.onclick = () => { activeTabPlayer = p.name; renderTabs(); renderForm(); };
    container.appendChild(btn);
  });
}

function renderForm() {
  const form = document.getElementById('entry-form');
  const data = currentRoundData.playerData[activeTabPlayer];
  form.innerHTML = '';
  
  FIELDS.forEach(f => {
    const row = document.createElement('div');
    row.className = 'entry-row';
    let ctrl = '';
    if (f.type === 'counter') {
      ctrl = `<div class="number-control"><button class="btn-secondary btn-icon" onclick="upF('${f.id}',-1)">-</button><div class="num-display">${data[f.id]}</div><button class="btn-secondary btn-icon" onclick="upF('${f.id}',1)">+</button></div>`;
    } else if (f.type === 'canasta') {
      const m = data[f.id];
      ctrl = `<div class="number-control"><button class="btn-secondary btn-icon ${m==='success'?'btn-primary':''}" style="color:var(--success)" onclick="setCM('${f.id}','success')">✓</button><button class="btn-secondary btn-icon ${m==='fail'?'btn-danger':''}" style="color:var(--danger)" onclick="setCM('${f.id}','fail')">✗</button></div>`;
    } else {
      ctrl = `<input type="number" value="${data[f.id]}" onchange="upF('${f.id}',parseInt(this.value)||0,true)" style="background:transparent; color:white; border:1px solid var(--glass-border); padding:0.5rem; width:4.5rem; text-align:center; border-radius:0.5rem;">`;
    }
    row.innerHTML = `<span>${f.label}</span>` + ctrl;
    form.appendChild(row);
  });
}

window.upF = (id,v,abs=false) => { 
  const d = currentRoundData.playerData[activeTabPlayer];
  d[id]=abs?v:Math.max(0,d[id]+v); renderForm(); 
};
window.setCM=(id,m)=>{ 
  const d=currentRoundData.playerData[activeTabPlayer];
  d[id]=d[id]===m?'none':m; renderForm(); 
};

// --- Cálculo y Guardado ---

function calcRound(roundObj) {
  const scores = {};
  Object.keys(roundObj.playerData).forEach(name => {
    const d = roundObj.playerData[name];
    let t = 0;
    FIELDS.forEach(f => {
      if (f.type==='counter') t += d[f.id]*f.pts;
      if (f.type==='canasta') {
        if (d[f.id]==='success') t+=f.pts;
        if (d[f.id]==='fail') t-=f.pts;
      }
      if (f.type==='input') t += d[f.id];
    });
    if (roundObj.idaWinner === name) t += 500;
    scores[name] = t;
  });
  return scores;
}

document.getElementById('save-round').onclick = () => {
  currentRoundData.scores = calcRound(currentRoundData);
  if (currentModalMode === 'new') state.history.push(currentRoundData);
  else state.history[editingRoundIdx] = currentRoundData;
  saveState(); renderDashboard();
  document.getElementById('modal').classList.remove('active');
};

// --- Extras (Compartir, Reset, Reglas) ---

document.getElementById('share-game-btn').onclick = () => {
  if (state.players.length === 0) return;
  const sorted = [...state.players].sort((a,b) => b.total - a.total);
  let text = "🎴 *Marcador PATA*\n\n";
  sorted.forEach((p,i) => {
    const emoji = i === 0 ? "🏆" : (i === 1 ? "🥈" : (i === 2 ? "🥉" : "🔹"));
    text += `${emoji} *${p.name}*: ${p.total.toLocaleString()} pts\n`;
  });
  
  if (navigator.share) {
    navigator.share({ title: 'Marcador PATA', text: text }).catch(() => copyToClipboard(text));
  } else {
    copyToClipboard(text);
  }
};

function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => alert("¡Resultados copiados al portapapeles!"));
}

document.getElementById('add-round-btn').onclick = () => openModal('new');
document.getElementById('close-modal').onclick = () => document.getElementById('modal').classList.remove('active');
document.getElementById('cancel-entry').onclick = () => document.getElementById('modal').classList.remove('active');
window.editRound = (idx) => openModal('edit', idx);
window.deleteRound = (idx) => { if(confirm("¿Borrar ronda?")) { state.history.splice(idx,1); saveState(); renderDashboard(); }};
document.getElementById('reset-game-btn').onclick = () => { if(confirm("¿Reiniciar juego?")) { state.active=false; renderSetupScreen(); }};

document.getElementById('show-rules-btn').onclick = () => {
  alert(`REGLAS PATA
Ida (Cierre): +500

CANASTAS:
Limpia: 500 | Sucia: 300
7+ Canastas: +2000
Partida: Doble puntos (Anota el Extra de +500 o +300)

COMODINES (Penalty if failed):
Joker Limpia: 5000 | Joker Sucia: 2000
Pato Limpio: 4000

CARTAS:
Joker: 50 | 2 y A: 20
8-K: 10 | 4-7: 5`);
};

init();
