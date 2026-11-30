const API_URL = 'https://pokemon-3d-api.onrender.com/v1/pokemon';
const SPRITE_URL = id =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
const PAGE_SIZE = 24;
const CACHE_KEY = 'pokemon3d-cache';

const els = {
  search: document.getElementById('search'),
  count: document.getElementById('count'),
  status: document.getElementById('status'),
  grid: document.getElementById('grid'),
  pagination: document.getElementById('pagination'),
  modal: document.getElementById('viewerModal'),
  title: document.getElementById('viewerTitle'),
  viewer: document.getElementById('viewer'),
  forms: document.getElementById('forms'),
};

const modal = new bootstrap.Modal(els.modal);
let allPokemon = [];
let filtered = [];
let currentPage = 1;

const escapeHtml = s => String(s).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = id => '#' + String(id).padStart(4, '0');

// O nome "base" é o da forma regular (ou a primeira disponível)
function baseName(p) {
  const regular = p.forms.find(f => f.formName === 'regular');
  return (regular || p.forms[0]).name;
}

async function loadData() {
  try {
    const cached = sessionStorage.getItem(CACHE_KEY);
    if (cached) return JSON.parse(cached);
  } catch { /* ignora cache inválido */ }

  const res = await fetch(API_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch { /* sem espaço */ }
  return data;
}

function applySearch() {
  const q = els.search.value.trim().toLowerCase().replace(/^#/, '');
  filtered = !q ? allPokemon : allPokemon.filter(p =>
    String(p.id) === String(Number(q)) ||
    p.forms.some(f => f.name.toLowerCase().includes(q)));
  currentPage = 1;
  render();
}

function render() {
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  currentPage = Math.min(currentPage, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  els.count.textContent = `${filtered.length} Pokémon encontrado(s)`;

  els.grid.innerHTML = pageItems.length
    ? pageItems.map(p => `
      <div class="col">
        <div class="card h-100 poke-card" tabindex="0" role="button" data-id="${p.id}">
          <img src="${SPRITE_URL(p.id)}" class="card-img-top" alt="${escapeHtml(p.name)}" loading="lazy"
               onerror="this.style.visibility='hidden'">
          <div class="card-body text-center p-2">
            <small class="text-muted">${pad(p.id)}</small>
            <h6 class="card-title mb-1">${escapeHtml(p.name)}</h6>
            <span class="badge text-bg-secondary">${p.forms.length} forma(s)</span>
          </div>
        </div>
      </div>`).join('')
    : '<p class="text-center text-muted w-100 py-5">Nenhum Pokémon encontrado.</p>';

  renderPagination(totalPages);
}

function renderPagination(totalPages) {
  if (totalPages <= 1) { els.pagination.innerHTML = ''; return; }

  const item = (label, page, { disabled = false, active = false } = {}) => `
    <li class="page-item ${disabled ? 'disabled' : ''} ${active ? 'active' : ''}">
      <a class="page-link" href="#" data-page="${page}">${label}</a>
    </li>`;

  // Mostra no máximo 5 páginas ao redor da atual, mais primeira e última
  const from = Math.max(1, currentPage - 2);
  const to = Math.min(totalPages, currentPage + 2);
  let html = item('&laquo;', currentPage - 1, { disabled: currentPage === 1 });
  if (from > 1) html += item(1, 1) + (from > 2 ? item('…', 0, { disabled: true }) : '');
  for (let i = from; i <= to; i++) html += item(i, i, { active: i === currentPage });
  if (to < totalPages) html += (to < totalPages - 1 ? item('…', 0, { disabled: true }) : '') + item(totalPages, totalPages);
  html += item('&raquo;', currentPage + 1, { disabled: currentPage === totalPages });

  els.pagination.innerHTML = html;
}

function openViewer(id) {
  const p = allPokemon.find(x => x.id === id);
  if (!p) return;

  els.forms.innerHTML = p.forms.map((f, i) => `
    <button type="button" class="btn btn-sm btn-outline-danger" data-index="${i}">${escapeHtml(f.name)}</button>`).join('');

  const select = i => {
    const form = p.forms[i];
    els.title.textContent = `${pad(p.id)} · ${form.name}`;
    els.viewer.setAttribute('data-loading', '');
    els.viewer.src = form.model;
    els.forms.querySelectorAll('button').forEach((b, j) => {
      b.classList.toggle('active', j === i);
    });
  };

  els.forms.onclick = e => {
    const btn = e.target.closest('button[data-index]');
    if (btn) select(Number(btn.dataset.index));
  };

  const regularIndex = Math.max(0, p.forms.findIndex(f => f.formName === 'regular'));
  select(regularIndex);
  modal.show();
}

// Eventos
let searchTimer;
els.search.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(applySearch, 200);
});

els.pagination.addEventListener('click', e => {
  const link = e.target.closest('a[data-page]');
  if (!link) return;
  e.preventDefault();
  const page = Number(link.dataset.page);
  if (!page || page === currentPage) return;
  currentPage = page;
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

els.grid.addEventListener('click', e => {
  const card = e.target.closest('.poke-card');
  if (card) openViewer(Number(card.dataset.id));
});
els.grid.addEventListener('keydown', e => {
  const card = e.target.closest('.poke-card');
  if (card && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    openViewer(Number(card.dataset.id));
  }
});

els.viewer.addEventListener('load', () => els.viewer.removeAttribute('data-loading'));
els.viewer.addEventListener('error', () => els.viewer.removeAttribute('data-loading'));
// Libera o modelo da memória ao fechar o modal
els.modal.addEventListener('hidden.bs.modal', () => els.viewer.removeAttribute('src'));

// Inicialização
loadData()
  .then(data => {
    allPokemon = data
      .filter(p => Array.isArray(p.forms) && p.forms.length)
      .map(p => ({ ...p, name: baseName(p) }))
      .sort((a, b) => a.id - b.id);
    els.status.remove();
    els.search.disabled = false;
    els.search.focus();
    applySearch();
  })
  .catch(err => {
    els.status.innerHTML = `
      <div class="alert alert-danger d-inline-block">
        Não foi possível carregar os Pokémon (${escapeHtml(err.message)}).
        <button class="btn btn-sm btn-danger ms-2" onclick="location.reload()">Tentar novamente</button>
      </div>`;
  });
