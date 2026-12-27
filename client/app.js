const API = '/api/cards';
const WEEK = 7 * 24 * 60 * 60 * 1000;

const cardForm = document.querySelector('#card-form');
const filterForm = document.querySelector('#filter-form');
const message = document.querySelector('#message');
const rows = document.querySelector('#cards');
let editingId = null;

function showError(text) {
  message.textContent = text;
  message.hidden = !text;
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(`${response.status}: ${data?.message ?? data?.error ?? response.statusText}`);
  }
  return data;
}

// Runs an action and shows the server's message if it fails.
async function run(action) {
  showError('');
  try {
    await action();
  } catch (error) {
    showError(error.message);
  }
}

function isExpired(card) {
  return Boolean(card.createdAt) && Date.now() - new Date(card.createdAt) > WEEK;
}

function addCell(row, text) {
  const cell = row.insertCell();
  cell.textContent = text;
  return cell;
}

function addButton(cell, label, onClick) {
  const button = document.createElement('button');
  button.textContent = label;
  button.addEventListener('click', onClick);
  cell.append(button, ' ');
}

function render(cards) {
  rows.replaceChildren();
  for (const card of cards) {
    const row = rows.insertRow();
    for (const value of [card.id, card.player, card.subject, card.score, card.type]) {
      addCell(row, value);
    }
    addCell(row, card.used ? 'used' : isExpired(card) ? 'expired' : 'ready');
    const actions = addCell(row, '');
    addButton(actions, 'Edit', () => startEdit(card));
    addButton(actions, 'Delete', () => run(async () => {
      await request(`${API}/${card.id}`, { method: 'DELETE' });
      await load();
    }));
  }
}

async function load() {
  const params = new URLSearchParams();
  for (const [key, value] of new FormData(filterForm)) {
    if (value.trim()) params.set(key, value.trim());
  }
  render(await request(`${API}?${params}`));
}

function startEdit(card) {
  editingId = card.id;
  for (const name of ['player', 'subject', 'score', 'type']) {
    cardForm.elements[name].value = card[name];
  }
  cardForm.elements.used.checked = card.used;
  document.querySelector('#form-title').textContent = `Edit card ${card.id}`;
  document.querySelector('#cancel').hidden = false;
}

function stopEdit() {
  editingId = null;
  cardForm.reset();
  document.querySelector('#form-title').textContent = 'New card';
  document.querySelector('#cancel').hidden = true;
}

cardForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const { player, subject, score, type, used } = cardForm.elements;
  // Empty fields are sent as they are so the server can answer 400.
  const body = {
    player: player.value.trim(),
    subject: subject.value.trim(),
    score: score.value === '' ? null : Number(score.value),
    type: type.value,
    used: used.checked,
  };
  run(async () => {
    await request(editingId === null ? API : `${API}/${editingId}`, {
      method: editingId === null ? 'POST' : 'PATCH',
      body: JSON.stringify(body),
    });
    stopEdit();
    await load();
  });
});

document.querySelector('#cancel').addEventListener('click', stopEdit);

filterForm.addEventListener('submit', (event) => {
  event.preventDefault();
  run(load);
});

document.querySelector('#find-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const id = event.target.elements.id.value.trim();
  if (!id) return;
  run(async () => render([await request(`${API}/${encodeURIComponent(id)}`)]));
});

document.querySelector('#battle-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const names = [event.target.elements.first.value.trim(), event.target.elements.second.value.trim()];
  run(async () => {
    const cards = await request(API);
    const scores = names.map((name) => {
      const own = cards.filter((card) => card.player === name && !card.used && !isExpired(card));
      return own.length ? own.reduce((sum, card) => sum + card.score, 0) / own.length : null;
    });
    const result = document.querySelector('#result');
    if (scores.includes(null)) {
      result.textContent = 'Both players need at least one ready card.';
      return;
    }
    const [a, b] = scores;
    const winner = a === b ? 'Draw' : `${names[a > b ? 0 : 1]} wins`;
    result.textContent = `${names[0]} ${a.toFixed(1)} : ${b.toFixed(1)} ${names[1]}. ${winner}.`;
  });
});

run(load);
