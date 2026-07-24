"""
app.py
------
Flask web application for the Movie Recommendation System.

Routes:
  GET  /              → Landing page (index.html)
  GET  /recommend     → Recommendation page (recommend.html)
  POST /api/recommend → JSON endpoint → returns top recommendations
  GET  /api/metadata  → JSON endpoint → returns dropdown/filter options
"""

import os
import json
from flask import Flask, render_template, request, jsonify

from recommendation import (
    load_movies,
    get_recommendations,
    get_all_genres,
    get_all_languages,
    get_all_tags,
    get_all_moods,
    get_year_range,
)

# ─────────────────────────────────────────────
# App Setup
# ─────────────────────────────────────────────

app = Flask(__name__)

# Resolve dataset path relative to this file
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(BASE_DIR, 'dataset', 'movies.csv')

# Load dataset once at startup (not on every request)
movies_df = load_movies(CSV_PATH)

# Pre-compute metadata for filters
METADATA = {
    'genres':    get_all_genres(movies_df),
    'languages': get_all_languages(movies_df),
    'tags':      get_all_tags(movies_df),
    'moods':     get_all_moods(movies_df),
    'year_range': get_year_range(movies_df),
}


# ─────────────────────────────────────────────
# Page Routes
# ─────────────────────────────────────────────

@app.route('/')
def index():
    """Render the landing page."""
    return render_template('index.html')


@app.route('/recommend')
def recommend_page():
    """Render the recommendation / preference selection page."""
    return render_template('recommend.html', metadata=METADATA)


# ─────────────────────────────────────────────
# API Routes
# ─────────────────────────────────────────────

@app.route('/api/metadata', methods=['GET'])
def api_metadata():
    """Return filter metadata (genres, languages, tags, moods, year range)."""
    return jsonify(METADATA)


@app.route('/api/recommend', methods=['POST'])
def api_recommend():
    """
    Accept user preferences and return top movie recommendations.

    Expected JSON body:
    {
        "genres":      ["Sci-Fi", "Drama"],   // optional
        "language":    "English",              // optional
        "min_rating":  7.5,                   // optional, float
        "year":        2015,                  // optional, int
        "mood":        "Thrilling",           // optional
        "tags":        ["space", "survival"], // optional
        "top_n":       10                     // optional, default 10
    }
    """
    data = request.get_json(force=True, silent=True) or {}

    # Build preferences dict (only include truthy values)
    prefs = {}

    genres = data.get('genres', [])
    if genres:
        prefs['genres'] = [str(g).strip() for g in genres if g]

    language = data.get('language', '').strip()
    if language:
        prefs['language'] = language

    min_rating = data.get('min_rating')
    if min_rating is not None:
        try:
            prefs['min_rating'] = float(min_rating)
        except (ValueError, TypeError):
            pass

    year = data.get('year')
    if year:
        try:
            prefs['year'] = int(year)
        except (ValueError, TypeError):
            pass

    mood = data.get('mood', '').strip()
    if mood:
        prefs['mood'] = mood

    tags = data.get('tags', [])
    if tags:
        prefs['tags'] = [str(t).strip().lower() for t in tags if t]

    top_n = int(data.get('top_n', 10))
    top_n = max(1, min(top_n, 20))  # clamp between 1 and 20

    # Get recommendations
    results = get_recommendations(movies_df, prefs, top_n=top_n)

    return jsonify({
        'status': 'ok',
        'count': len(results),
        'preferences': prefs,
        'results': results,
    })


# ─────────────────────────────────────────────
# Entry Point
# ─────────────────────────────────────────────

if __name__ == '__main__':
    print("=" * 60)
    print("  CineMatch - Movie Recommendation System")
    print("  Running at: http://127.0.0.1:5000")
    print("=" * 60)
    app.run(debug=True, host='0.0.0.0', port=5000)
