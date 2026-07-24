# 🎬 CineMatch — Movie Recommendation System
### Project 3 · AI Recommendation Logic

> A **production-quality**, fully local movie recommendation web application built with **Flask + Vanilla JS**.  
> No machine learning. No databases. No cloud. Just clean algorithmic logic.

---

## 📌 Project Overview

CineMatch takes user preferences (genre, language, mood, rating, year, tags) and recommends movies from a local CSV dataset using a **rule-based scoring algorithm** with optional **cosine similarity** on tags.

This project demonstrates core recommendation-system concepts:
- **Content-based filtering** via feature matching
- **Rule-based scoring** with weighted criteria
- **Cosine similarity** using `CountVectorizer` (scikit-learn) — no training required

---

## ✨ Features

| Feature | Details |
|---|---|
| 🎭 Genre filter | Multi-select chip UI — mix any genres |
| 🌍 Language filter | Dropdown — English, Hindi, Korean, Japanese, French & more |
| ⭐ Rating slider | Set minimum IMDb rating (0–10) |
| 📅 Year filter | Proximity-based year matching (±5 years) |
| 😊 Mood filter | Happy · Emotional · Thrilling · Funny · Inspirational |
| 🏷️ Tag chips | Fine-tune with keywords: `space`, `anime`, `heist`, `romance`… |
| 🔍 Live search | Instantly filter results by title, genre, language, or tag |
| ↺ Reset Filters | One-click clear of all preferences and results |
| 🌙 Dark / Light mode | Persisted per browser via `localStorage` |
| 📱 Responsive design | Desktop · Tablet · Mobile |
| ✅ Reason cards | Every recommendation explains *why* it matched |
| ⚡ Zero ML training | Pure math — no fit(), no predict(), no model files |

---

## 🛠️ Technology Used

### Backend
- **Python 3.10+**
- **Flask 3** — lightweight web framework
- **pandas** — CSV loading & DataFrame operations
- **numpy** — numeric operations
- **scikit-learn** — `CountVectorizer` + `cosine_similarity` (tag scoring only)

### Frontend
- **HTML5** — semantic, accessible markup
- **Vanilla CSS** — glassmorphism design system with custom properties
- **Vanilla JavaScript (ES2022)** — no frameworks, no bundlers
- **Google Fonts** — Inter + Space Grotesk

### Data
- **Local CSV** (`dataset/movies.csv`) — ~100 hand-curated movies

---

## 📁 Folder Structure

```
movie-recommendation/
│
├── app.py                  # Flask routes + API endpoints
├── recommendation.py       # Core scoring & similarity logic
├── requirements.txt        # Python dependencies
├── README.md               # This file
│
├── dataset/
│   └── movies.csv          # ~100 curated movies with metadata
│
├── templates/
│   ├── index.html          # Landing page
│   └── recommend.html      # Preference + results page
│
└── static/
    ├── css/
    │   └── style.css       # Complete design system
    └── js/
        └── script.js       # All client-side logic
```

---

## 🚀 Installation & Running

### 1. Prerequisites
- Python 3.10 or higher
- pip

### 2. Clone / Download the project
```bash
# If using git
git clone <repo-url>
cd movie-recommendation
```

### 3. (Recommended) Create a virtual environment
```bash
python -m venv venv

# Windows
venv\Scripts\activate

# macOS / Linux
source venv/bin/activate
```

### 4. Install dependencies
```bash
pip install -r requirements.txt
```

### 5. Run the application
```bash
python app.py
```

### 6. Open in browser
```
http://127.0.0.1:5000
```

---

## ⚙️ How the Recommendation Logic Works

### Dataset
`movies.csv` contains ~100 movies with these columns:

| Column | Example |
|---|---|
| `title` | Interstellar |
| `genre` | Sci-Fi\|Adventure |
| `language` | English |
| `year` | 2014 |
| `rating` | 8.6 |
| `description` | A team travels through a wormhole… |
| `poster` | https://image.tmdb.org/… |
| `tags` | space,time,future,nasa,wormhole |
| `mood` | Thrilling |

---

### Scoring Algorithm (Rule-Based)

For every movie in the dataset, a **relevance score** is calculated:

```
score = 0

For each selected genre that matches the movie's genre list:
    score += 3

If selected language == movie language:
    score += 2

If movie rating >= user's minimum rating:
    score += 1

If |movie year - selected year| <= 5:
    score += 1

If selected mood == movie mood:
    score += 2

For each matching tag (user tags ∩ movie tags):
    score += 1  (capped at 5 tag bonus points)
```

Movies with **score = 0** are excluded.  
Results are sorted **descending by score** → top 10 returned.

---

### Cosine Similarity (Optional Tag Boost)

On top of rule-based scoring, a **cosine similarity bonus (0–1 scale, max +2 points)** is computed:

```python
# scikit-learn CountVectorizer tokenises tags
vectorizer = CountVectorizer(tokenizer=lambda x: x.split(','))
matrix     = vectorizer.fit_transform([movie_tags..., user_tags])

# Cosine similarity between user vector and each movie
similarities = cosine_similarity(user_vector, movie_matrix)

# Bonus added to base score
score += similarity * 2.0
```

This is **not machine learning** — no training data, no model, no learned weights.  
It is a pure mathematical operation (dot product / magnitudes).

---

### Why Each Movie Was Recommended

Every result card shows the exact reasons:
- ✓ Genre matched (Action, Drama)
- ✓ Language matched
- ✓ Rating ≥ 7.5 (actual: 8.6)
- ✓ Year close to 2015 (2014)
- ✓ 3 common tag(s): space, future, nasa

---

## 🌐 API Endpoints

| Method | URL | Description |
|---|---|---|
| GET | `/` | Landing page |
| GET | `/recommend` | Recommendation page |
| GET | `/api/metadata` | Returns genres, languages, tags, moods, year range |
| POST | `/api/recommend` | Accepts preferences JSON, returns ranked movies |

### POST `/api/recommend` — Request Body
```json
{
  "genres":     ["Sci-Fi", "Drama"],
  "language":   "English",
  "min_rating": 7.5,
  "year":       2015,
  "mood":       "Thrilling",
  "tags":       ["space", "survival"],
  "top_n":      10
}
```

### POST `/api/recommend` — Response
```json
{
  "status": "ok",
  "count": 5,
  "results": [
    {
      "title":       "Interstellar",
      "genre":       "Sci-Fi|Adventure",
      "language":    "English",
      "year":        2014,
      "rating":      8.6,
      "description": "A team of explorers travel through a wormhole…",
      "poster":      "https://…",
      "tags":        "space,time,future,nasa,wormhole",
      "mood":        "Thrilling",
      "score":       11.4,
      "reasons":     [
        "Genre matched (Sci-Fi)",
        "Language matched",
        "Rating ≥ 7.5 (actual: 8.6)",
        "Year close to 2015 (2014)",
        "Mood matched (Thrilling)",
        "3 common tag(s): space, future, nasa"
      ]
    }
  ]
}
```

---

## 🎨 Design System

- **Theme**: Dark glassmorphism with a vivid violet–pink gradient accent
- **Fonts**: Inter (body) + Space Grotesk (headings) via Google Fonts
- **Cards**: `backdrop-filter: blur()`, soft shadows, rounded corners
- **Animations**: CSS keyframe entrance, hover lifts, floating blobs
- **Responsive**: CSS Grid + clamp() for fluid typography

---

## 📝 Notes

- All data is stored **locally in CSV** — no database required
- **No user accounts**, no login, no session storage (except theme preference)
- **No internet calls** except for movie poster images (TMDB CDN) and Google Fonts
- To use fully offline: download poster images locally and update CSV paths

---

*Built for Project 3 – AI Recommendation Logic · CineMatch*
