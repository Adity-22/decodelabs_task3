/**
 * script.js — CineMatch Movie Recommendation System
 * ─────────────────────────────────────────────────
 * Responsibilities:
 *  1. Theme toggle (dark / light)
 *  2. Load filter metadata from /api/metadata and render chips
 *  3. Collect user preferences and POST to /api/recommend
 *  4. Render movie cards with scores + reasons
 *  5. Live search / filter on rendered cards
 *  6. Reset filters
 *  7. Animated range slider background fill
 */

'use strict';

/* ─────────────────────────────────────────────
   1. THEME TOGGLE
   ───────────────────────────────────────────── */

(function initTheme() {
  const html        = document.documentElement;
  const toggleBtn   = document.getElementById('themeToggle');
  const STORAGE_KEY = 'cinematch-theme';

  // Restore saved preference
  const saved = localStorage.getItem(STORAGE_KEY) || 'dark';
  html.setAttribute('data-theme', saved);

  if (!toggleBtn) return;

  toggleBtn.addEventListener('click', () => {
    const current = html.getAttribute('data-theme');
    const next    = current === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    localStorage.setItem(STORAGE_KEY, next);
  });
})();


/* ─────────────────────────────────────────────
   2. RANGE SLIDER FILL (recommend page only)
   ───────────────────────────────────────────── */

function initRangeSlider() {
  const slider  = document.getElementById('ratingSlider');
  const display = document.getElementById('ratingDisplay');
  if (!slider) return;

  function updateFill() {
    const pct = ((slider.value - slider.min) / (slider.max - slider.min)) * 100;
    slider.style.setProperty('--range-pct', pct + '%');
    display.textContent = parseFloat(slider.value).toFixed(1);
    slider.setAttribute('aria-valuenow', slider.value);
  }

  slider.addEventListener('input', updateFill);
  updateFill(); // initialise
}


/* ─────────────────────────────────────────────
   3. CHIP HELPERS
   ───────────────────────────────────────────── */

/**
 * Render a list of string values as toggle chips inside a container.
 * @param {HTMLElement} container
 * @param {string[]}    items
 * @param {string}      groupName  — used for aria-label on each chip
 */
function renderChips(container, items, groupName) {
  container.innerHTML = '';

  if (!items || items.length === 0) {
    container.innerHTML = '<span style="font-size:0.8rem;color:var(--clr-text-muted)">None available</span>';
    return;
  }

  items.forEach(item => {
    const btn = document.createElement('button');
    btn.type          = 'button';
    btn.className     = 'chip';
    btn.textContent   = item;
    btn.dataset.value = item;
    btn.setAttribute('role', 'checkbox');
    btn.setAttribute('aria-checked', 'false');
    btn.setAttribute('aria-label', `${groupName}: ${item}`);

    btn.addEventListener('click', () => {
      const active = btn.classList.toggle('active');
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });

    container.appendChild(btn);
  });
}

/** Return array of active chip values from a container */
function getSelectedChips(container) {
  return Array.from(container.querySelectorAll('.chip.active'))
              .map(c => c.dataset.value);
}

/** Deactivate all chips in a container */
function clearChips(container) {
  container.querySelectorAll('.chip').forEach(c => {
    c.classList.remove('active');
    c.setAttribute('aria-checked', 'false');
  });
}


/* ─────────────────────────────────────────────
   4. YEAR DROPDOWN HELPER
   ───────────────────────────────────────────── */

function populateYears(selectEl, minYear, maxYear) {
  selectEl.innerHTML = '<option value="">Any Year</option>';
  for (let y = maxYear; y >= minYear; y--) {
    const opt = document.createElement('option');
    opt.value       = y;
    opt.textContent = y;
    selectEl.appendChild(opt);
  }
}


/* ─────────────────────────────────────────────
   5. LOAD METADATA & INIT FILTERS
   ───────────────────────────────────────────── */

async function loadMetadata() {
  const genreChips  = document.getElementById('genreChips');
  const tagChips    = document.getElementById('tagChips');
  const langSelect  = document.getElementById('languageSelect');
  const yearSelect  = document.getElementById('yearSelect');

  if (!genreChips) return; // not on recommend page

  try {
    const res  = await fetch('/api/metadata');
    const data = await res.json();

    renderChips(genreChips, data.genres, 'Genre');
    renderChips(tagChips,   data.tags,   'Tag');

    // Populate language dropdown
    langSelect.innerHTML = '<option value="">Any Language</option>';
    data.languages.forEach(lang => {
      const opt = document.createElement('option');
      opt.value       = lang;
      opt.textContent = lang;
      langSelect.appendChild(opt);
    });

    // Populate year dropdown
    if (data.year_range) {
      populateYears(yearSelect, data.year_range[0], data.year_range[1]);
    }

  } catch (err) {
    console.error('Failed to load metadata:', err);
    genreChips.innerHTML = '<span style="color:#f87171">Failed to load filters. Is the server running?</span>';
  }
}


/* ─────────────────────────────────────────────
   6. MOOD TOGGLE
   ───────────────────────────────────────────── */

function initMoodButtons() {
  const moodGrid = document.getElementById('moodGrid');
  if (!moodGrid) return;

  let activeMood = null;

  moodGrid.addEventListener('click', e => {
    const btn = e.target.closest('.mood-btn');
    if (!btn) return;

    if (btn.classList.contains('active')) {
      // Deselect
      btn.classList.remove('active');
      btn.setAttribute('aria-pressed', 'false');
      activeMood = null;
    } else {
      // Deselect others, select this one
      moodGrid.querySelectorAll('.mood-btn').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      activeMood = btn.dataset.mood;
    }
  });

  // Expose getter
  window.getActiveMood = () => activeMood;

  // Expose reset
  window.resetMood = () => {
    moodGrid.querySelectorAll('.mood-btn').forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    });
    activeMood = null;
  };
}


/* ─────────────────────────────────────────────
   7. BUILD & DISPLAY RECOMMENDATION CARDS
   ───────────────────────────────────────────── */

/**
 * Render star rating string (⭐⭐½ etc.)
 */
function renderStars(rating) {
  const full = Math.floor(rating / 2);
  const half = (rating % 2) >= 0.5;
  let stars  = '⭐'.repeat(full);
  if (half) stars += '✨';
  return stars;
}

/**
 * Build a single movie card DOM element.
 * @param {object} movie  — from API response
 * @param {number} rank   — 1-based position
 */
function buildMovieCard(movie, rank) {
  const card = document.createElement('article');
  card.className   = 'movie-card';
  card.setAttribute('aria-label', `${rank}. ${movie.title}`);
  card.style.setProperty('--card-delay', `${rank * 0.05}s`);

  // Limit genre display length
  const genres     = movie.genre.split('|').slice(0, 3);
  const genrePills = genres.map(g =>
    `<span class="meta-pill genre" aria-label="Genre: ${g}">${g}</span>`
  ).join('');

  // Tags (top 6)
  const tagList = movie.tags.split(',').slice(0, 6).map(t =>
    `<span class="tag-pill" aria-label="Tag: ${t.trim()}">${t.trim()}</span>`
  ).join('');

  // Reasons
  const reasonsHTML = movie.reasons.length > 0
    ? movie.reasons.map(r =>
        `<div class="reason-item">
           <em class="reason-check" aria-hidden="true">✓</em>
           <span>${escapeHtml(r)}</span>
         </div>`
      ).join('')
    : '<div class="reason-item"><em class="reason-check" aria-hidden="true">✓</em><span>Score above threshold</span></div>';

  card.innerHTML = `
    <div class="card-rank" aria-label="Rank ${rank}">${rank}</div>

    <!-- Poster -->
    <div class="card-poster">
      <img
        class="poster-img"
        src="${escapeHtml(movie.poster)}"
        alt="Poster for ${escapeHtml(movie.title)}"
        loading="lazy"
        onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
      />
      <div class="poster-fallback" style="display:none" aria-hidden="true">🎬</div>
    </div>

    <!-- Card body -->
    <div class="card-body">

      <div class="card-top">
        <h3 class="movie-title">${escapeHtml(movie.title)}</h3>
        <div class="score-badge" aria-label="Similarity score ${movie.score}">
          <div class="score-number">${movie.score.toFixed(1)}</div>
          <div class="score-label">Score</div>
        </div>
      </div>

      <!-- Meta pills -->
      <div class="card-meta" aria-label="Movie details">
        ${genrePills}
        <span class="meta-pill lang"  aria-label="Language: ${movie.language}">🌍 ${movie.language}</span>
        <span class="meta-pill year"  aria-label="Year: ${movie.year}">📅 ${movie.year}</span>
        <span class="meta-pill mood"  aria-label="Mood: ${movie.mood}">😊 ${movie.mood}</span>
      </div>

      <!-- IMDb Rating -->
      <div class="imdb-rating" aria-label="IMDb rating ${movie.rating}">
        <em class="star-icon" aria-hidden="true">⭐</em>
        <strong>${movie.rating.toFixed(1)}</strong>
        <span style="color:var(--clr-text-muted);font-weight:400;font-size:0.78rem">/ 10 IMDb</span>
      </div>

      <!-- Description -->
      <p class="card-description">${escapeHtml(movie.description)}</p>

      <!-- Reasons -->
      <div class="card-reasons">
        <div class="reasons-title" aria-label="Recommended because">Recommended because:</div>
        ${reasonsHTML}
      </div>

      <!-- Tags -->
      <div class="card-tags" aria-label="Tags">
        ${tagList}
      </div>

    </div>
  `;

  return card;
}

/** HTML escape helper */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


/* ─────────────────────────────────────────────
   8. MAIN RECOMMEND ACTION
   ───────────────────────────────────────────── */

function initRecommendButton() {
  const btnRecommend  = document.getElementById('btnRecommend');
  const resultsGrid   = document.getElementById('resultsGrid');
  const loadingOverlay= document.getElementById('loadingOverlay');
  const emptyState    = document.getElementById('emptyState');
  const introCards    = document.getElementById('introCards');
  const resultsHeader = document.getElementById('resultsHeader');
  const countNumber   = document.getElementById('countNumber');
  const activeFilters = document.getElementById('activeFilterBadges');

  if (!btnRecommend) return;

  // Track all cards for search filtering
  window._allCards = [];

  btnRecommend.addEventListener('click', async () => {
    const genreChips = document.getElementById('genreChips');
    const tagChips   = document.getElementById('tagChips');
    const langSel    = document.getElementById('languageSelect');
    const yearSel    = document.getElementById('yearSelect');
    const ratingSldr = document.getElementById('ratingSlider');

    // Build preferences payload
    const payload = {
      genres:     getSelectedChips(genreChips),
      language:   langSel?.value   || '',
      min_rating: ratingSldr ? parseFloat(ratingSldr.value) : 0,
      year:       yearSel?.value   ? parseInt(yearSel.value) : null,
      mood:       window.getActiveMood ? window.getActiveMood() : '',
      tags:       getSelectedChips(tagChips),
      top_n:      10,
    };

    // ── UI: show loading
    introCards.classList.add('hidden');
    emptyState.classList.remove('visible');
    resultsGrid.innerHTML = '';
    resultsHeader.classList.add('hidden');
    loadingOverlay.classList.add('visible');

    try {
      const res  = await fetch('/api/recommend', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();

      // ── UI: hide loading
      loadingOverlay.classList.remove('visible');

      if (!data.results || data.results.length === 0) {
        emptyState.classList.add('visible');
        return;
      }

      // ── Render cards
      window._allCards = [];
      data.results.forEach((movie, i) => {
        const card = buildMovieCard(movie, i + 1);
        resultsGrid.appendChild(card);
        window._allCards.push({ card, movie });
      });

      // ── Show header
      countNumber.textContent = data.results.length;
      resultsHeader.classList.remove('hidden');

      // ── Active filter badges
      renderActiveBadges(activeFilters, payload);

      // ── Re-apply search if text is typed
      applySearchFilter();

    } catch (err) {
      loadingOverlay.classList.remove('visible');
      resultsGrid.innerHTML = `
        <div style="padding:2rem;text-align:center;color:#f87171">
          <p>⚠️ Could not reach the server. Make sure Flask is running on port 5000.</p>
          <p style="font-size:0.8rem;margin-top:0.5rem;color:var(--clr-text-muted)">${err.message}</p>
        </div>`;
      console.error('Recommendation error:', err);
    }
  });
}

/** Render small active-filter indicator badges */
function renderActiveBadges(container, payload) {
  container.innerHTML = '';
  const add = (label, color) => {
    const badge = document.createElement('span');
    badge.className = 'meta-pill';
    badge.style.borderColor = color;
    badge.style.color = color;
    badge.textContent = label;
    container.appendChild(badge);
  };

  if (payload.genres?.length)    add(`🎭 ${payload.genres.join(', ')}`, '#a855f7');
  if (payload.language)          add(`🌍 ${payload.language}`, '#06b6d4');
  if (payload.mood)              add(`😊 ${payload.mood}`, '#ec4899');
  if (payload.min_rating > 0)    add(`⭐ ≥ ${payload.min_rating}`, '#fbbf24');
  if (payload.year)              add(`📅 ~${payload.year}`, '#fbbf24');
  if (payload.tags?.length)      add(`🏷️ ${payload.tags.slice(0,3).join(', ')}${payload.tags.length > 3 ? ' …' : ''}`, '#22c55e');
}


/* ─────────────────────────────────────────────
   9. LIVE SEARCH FILTER
   ───────────────────────────────────────────── */

function initSearchBar() {
  const searchBar = document.getElementById('searchBar');
  if (!searchBar) return;

  searchBar.addEventListener('input', applySearchFilter);
}

function applySearchFilter() {
  const searchBar = document.getElementById('searchBar');
  const query     = (searchBar?.value || '').trim().toLowerCase();
  const allCards  = window._allCards || [];

  if (allCards.length === 0) return;

  let visible = 0;
  allCards.forEach(({ card, movie }) => {
    const match = !query
      || movie.title.toLowerCase().includes(query)
      || movie.genre.toLowerCase().includes(query)
      || movie.language.toLowerCase().includes(query)
      || movie.tags.toLowerCase().includes(query)
      || movie.mood.toLowerCase().includes(query);

    card.style.display = match ? '' : 'none';
    if (match) visible++;
  });

  // Update count
  const countNumber = document.getElementById('countNumber');
  if (countNumber) {
    countNumber.textContent = query ? `${visible} of ${allCards.length}` : allCards.length;
  }
}


/* ─────────────────────────────────────────────
   10. RESET FILTERS
   ───────────────────────────────────────────── */

function initResetButton() {
  const btnReset = document.getElementById('btnReset');
  if (!btnReset) return;

  btnReset.addEventListener('click', () => {
    // Clear genre chips
    const genreChips = document.getElementById('genreChips');
    const tagChips   = document.getElementById('tagChips');
    if (genreChips) clearChips(genreChips);
    if (tagChips)   clearChips(tagChips);

    // Reset dropdowns
    const langSel = document.getElementById('languageSelect');
    const yearSel = document.getElementById('yearSelect');
    if (langSel) langSel.value = '';
    if (yearSel) yearSel.value = '';

    // Reset rating slider
    const ratingSldr = document.getElementById('ratingSlider');
    if (ratingSldr) {
      ratingSldr.value = 6;
      ratingSldr.dispatchEvent(new Event('input'));
    }

    // Reset mood
    if (window.resetMood) window.resetMood();

    // Clear search bar
    const searchBar = document.getElementById('searchBar');
    if (searchBar) searchBar.value = '';

    // Clear results
    const resultsGrid   = document.getElementById('resultsGrid');
    const emptyState    = document.getElementById('emptyState');
    const introCards    = document.getElementById('introCards');
    const resultsHeader = document.getElementById('resultsHeader');

    if (resultsGrid)   resultsGrid.innerHTML = '';
    if (emptyState)    emptyState.classList.remove('visible');
    if (resultsHeader) resultsHeader.classList.add('hidden');
    if (introCards)    introCards.classList.remove('hidden');

    window._allCards = [];
  });
}


/* ─────────────────────────────────────────────
   11. SCROLL-REVEAL ANIMATION (landing page)
   ───────────────────────────────────────────── */

function initScrollReveal() {
  const cards = document.querySelectorAll('.step-card, .feature-badge, .intro-card');
  if (!cards.length || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.animation = 'fadeSlideUp 0.6s var(--ease-fast) both';
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  cards.forEach((card, i) => {
    card.style.opacity = '0';
    card.style.animationDelay = `${i * 0.07}s`;
    observer.observe(card);
  });
}


/* ─────────────────────────────────────────────
   INIT — run everything on DOMContentLoaded
   ───────────────────────────────────────────── */

document.addEventListener('DOMContentLoaded', () => {
  initRangeSlider();
  initMoodButtons();
  initRecommendButton();
  initResetButton();
  initSearchBar();
  initScrollReveal();

  // Load metadata last (async, no blocking)
  loadMetadata();
});
