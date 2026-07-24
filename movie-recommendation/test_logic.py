import os, sys
sys.path.insert(0, '.')
from recommendation import load_movies, get_recommendations, get_all_genres, get_all_tags

df = load_movies(os.path.join('dataset', 'movies.csv'))
print(f"Loaded {len(df)} movies")
print("Genres sample:", get_all_genres(df)[:5])

prefs = {
    'genres': ['Sci-Fi'],
    'language': 'English',
    'min_rating': 7.0,
    'mood': 'Thrilling',
    'tags': ['space', 'time']
}
results = get_recommendations(df, prefs, top_n=5)
print(f"\nTop {len(results)} results for {prefs}:")
for r in results:
    print(f"  [{r['score']:.1f}] {r['title']} — {r['reasons']}")
