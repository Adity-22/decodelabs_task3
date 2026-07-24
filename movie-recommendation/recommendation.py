"""
recommendation.py
-----------------
Core recommendation logic for the Movie Recommendation System.

Algorithm: Rule-Based Scoring + Optional Cosine Similarity (tags only)

Scoring breakdown per movie:
  +3  → genre match
  +2  → language match
  +1  → rating >= selected minimum rating
  +1  → year within ±5 of selected year
  +1  → mood match
  +1  → each matching tag (up to 5 bonus points)
  +0-1 → cosine similarity on tags (scaled bonus)
"""

import pandas as pd
import numpy as np
import os

# ─────────────────────────────────────────────
# Optional: scikit-learn cosine similarity
# ─────────────────────────────────────────────
try:
    from sklearn.feature_extraction.text import CountVectorizer
    from sklearn.metrics.pairwise import cosine_similarity
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False


# ─────────────────────────────────────────────
# Data Loading
# ─────────────────────────────────────────────

def load_movies(csv_path: str) -> pd.DataFrame:
    """Load and pre-process the movies dataset from CSV."""
    df = pd.read_csv(csv_path)

    # Normalise column names
    df.columns = [c.strip().lower() for c in df.columns]

    # Fill missing values
    df['tags'] = df['tags'].fillna('')
    df['genre'] = df['genre'].fillna('')
    df['language'] = df['language'].fillna('')
    df['mood'] = df['mood'].fillna('')
    df['description'] = df['description'].fillna('')
    df['poster'] = df['poster'].fillna('')
    df['rating'] = pd.to_numeric(df['rating'], errors='coerce').fillna(0)
    df['year'] = pd.to_numeric(df['year'], errors='coerce').fillna(0).astype(int)

    return df


# ─────────────────────────────────────────────
# Scoring Engine
# ─────────────────────────────────────────────

def _score_movie(movie: pd.Series, prefs: dict) -> tuple[float, list[str]]:
    """
    Compute a relevance score for a single movie against user preferences.

    Returns
    -------
    (score, reasons)
        score   : numeric relevance score
        reasons : human-readable list of matched criteria
    """
    score = 0.0
    reasons = []

    # --- Genre (+3 per matching genre) ---
    if prefs.get('genres'):
        movie_genres = [g.strip().lower() for g in str(movie['genre']).split('|')]
        matched_genres = [g for g in prefs['genres'] if g.lower() in movie_genres]
        if matched_genres:
            score += 3 * len(matched_genres)
            reasons.append(f"Genre matched ({', '.join(matched_genres)})")

    # --- Language (+2) ---
    if prefs.get('language'):
        if str(movie['language']).strip().lower() == prefs['language'].lower():
            score += 2
            reasons.append("Language matched")

    # --- Rating (+1) ---
    if prefs.get('min_rating') is not None:
        if float(movie['rating']) >= float(prefs['min_rating']):
            score += 1
            reasons.append(f"Rating ≥ {prefs['min_rating']} (actual: {movie['rating']})")

    # --- Year proximity (+1 if within ±5 years) ---
    if prefs.get('year') and int(movie['year']) > 0:
        year_diff = abs(int(movie['year']) - int(prefs['year']))
        if year_diff <= 5:
            score += 1
            reasons.append(f"Year close to {prefs['year']} ({movie['year']})")

    # --- Mood (+2) ---
    if prefs.get('mood'):
        if str(movie['mood']).strip().lower() == prefs['mood'].lower():
            score += 2
            reasons.append(f"Mood matched ({prefs['mood']})")

    # --- Tags (+1 per matching tag, capped at 5) ---
    if prefs.get('tags'):
        movie_tags = [t.strip().lower() for t in str(movie['tags']).split(',')]
        matched_tags = [t for t in prefs['tags'] if t.lower() in movie_tags]
        tag_bonus = min(len(matched_tags), 5)
        if matched_tags:
            score += tag_bonus
            reasons.append(f"{len(matched_tags)} common tag(s): {', '.join(matched_tags[:5])}")

    return score, reasons


def _compute_cosine_bonus(df: pd.DataFrame, pref_tags: list[str]) -> np.ndarray:
    """
    Compute a cosine-similarity bonus (0–1) for every movie based on tags only.
    Requires scikit-learn.  Returns array of zeros if not available.
    """
    if not SKLEARN_AVAILABLE or not pref_tags:
        return np.zeros(len(df))

    # Build corpus: one doc per movie + one doc for user prefs
    tag_docs = df['tags'].tolist() + [' '.join(pref_tags)]

    vectorizer = CountVectorizer(tokenizer=lambda x: [t.strip() for t in x.split(',')],
                                 lowercase=True, token_pattern=None)
    matrix = vectorizer.fit_transform(tag_docs)

    # Last row is the user preference vector
    user_vec = matrix[-1]
    movie_matrix = matrix[:-1]

    similarities = cosine_similarity(user_vec, movie_matrix).flatten()
    return similarities


# ─────────────────────────────────────────────
# Main Recommendation Function
# ─────────────────────────────────────────────

def get_recommendations(df: pd.DataFrame, prefs: dict, top_n: int = 10) -> list[dict]:
    """
    Return the top N recommended movies for given user preferences.

    Parameters
    ----------
    df    : Full movies DataFrame
    prefs : {
        'genres'     : list[str]   e.g. ['Sci-Fi', 'Drama']
        'language'   : str         e.g. 'English'
        'min_rating' : float       e.g. 7.5
        'year'       : int         e.g. 2015
        'mood'       : str         e.g. 'Thrilling'
        'tags'       : list[str]   e.g. ['space', 'survival']
    }
    top_n : Maximum results to return

    Returns
    -------
    List of dicts with movie data + score + reasons
    """
    # Compute cosine bonus for every movie
    cosine_bonuses = _compute_cosine_bonus(df, prefs.get('tags', []))

    results = []

    for idx, movie in df.iterrows():
        base_score, reasons = _score_movie(movie, prefs)

        # Add scaled cosine bonus (max +2)
        cosine_bonus = float(cosine_bonuses[idx]) * 2
        base_score += cosine_bonus

        # Only include movies with at least 1 match
        if base_score > 0:
            results.append({
                'title':       str(movie['title']),
                'genre':       str(movie['genre']),
                'language':    str(movie['language']),
                'year':        int(movie['year']),
                'rating':      float(movie['rating']),
                'description': str(movie['description']),
                'poster':      str(movie['poster']),
                'tags':        str(movie['tags']),
                'mood':        str(movie['mood']),
                'score':       round(base_score, 2),
                'reasons':     reasons,
            })

    # Sort by score descending
    results.sort(key=lambda x: x['score'], reverse=True)

    return results[:top_n]


# ─────────────────────────────────────────────
# Metadata helpers (for UI dropdowns / chips)
# ─────────────────────────────────────────────

def get_all_genres(df: pd.DataFrame) -> list[str]:
    """Return sorted unique genres extracted from the dataset."""
    genres = set()
    for g_str in df['genre']:
        for g in str(g_str).split('|'):
            genres.add(g.strip())
    return sorted(genres)


def get_all_languages(df: pd.DataFrame) -> list[str]:
    """Return sorted unique languages."""
    return sorted(df['language'].dropna().unique().tolist())


def get_all_tags(df: pd.DataFrame) -> list[str]:
    """Return sorted unique tags from the dataset."""
    tags = set()
    for t_str in df['tags']:
        for t in str(t_str).split(','):
            tag = t.strip()
            if tag:
                tags.add(tag)
    return sorted(tags)


def get_all_moods(df: pd.DataFrame) -> list[str]:
    """Return sorted unique mood values."""
    return sorted(df['mood'].dropna().unique().tolist())


def get_year_range(df: pd.DataFrame) -> tuple[int, int]:
    """Return (min_year, max_year) from the dataset."""
    years = df['year'][df['year'] > 0]
    return int(years.min()), int(years.max())
