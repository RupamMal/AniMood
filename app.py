from flask import Flask, render_template, request, jsonify
import requests
import google.generativeai as genai
import os
import re
from urllib.parse import quote_plus

app = Flask(__name__, static_folder='static', template_folder='templates')

try:
    genai.configure(api_key=os.environ.get("GEMINI_API_KEY"))
    model = genai.GenerativeModel('gemini-1.5-flash')
except Exception as e:
    print(f"FATAL: Could not configure Gemini API: {e}")
    model = None

JIKAN_API_URL = "https://api.jikan.moe/v4"

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/top_anime")
def get_top_anime():
    try:
        top_anime_response = requests.get(f"{JIKAN_API_URL}/top/anime")
        top_anime_response.raise_for_status()
        top_anime = top_anime_response.json().get("data", [])[:10]
        recent_anime_response = requests.get(f"{JIKAN_API_URL}/seasons/now")
        recent_anime_response.raise_for_status()
        recent_anime_data = recent_anime_response.json().get("data", [])
        recent_anime = sorted(recent_anime_data, key=lambda x: x.get('members', 0), reverse=True)[:10]
        return jsonify({"top_of_the_month": top_anime, "most_recent": recent_anime})
    except requests.exceptions.RequestException as e:
        print(f"Error fetching from Jikan API: {e}")
        return jsonify({"error": f"Could not connect to the anime database: {e}"}), 500

@app.route("/api/recommendations", methods=["POST"])
def get_recommendations():
    if model is None: return jsonify({"error": "The recommendation engine is not configured."}), 500
    data = request.get_json()
    mood, genre = data.get("mood"), data.get("genre")
    if not mood or not genre: return jsonify({"error": "Mood and genre are required fields."}), 400

    prompt = f"A user is feeling '{mood}' and wants to watch a '{genre}' anime. List exactly 10 anime titles that are a perfect fit. Do not add any other text, just the numbered list of titles."
    try:
        response = model.generate_content(prompt)
        text_response = ''.join(part.text for part in response.parts)
        titles = [re.sub(r'^\d+\.\s*', '', line).strip() for line in text_response.strip().split('\n')]
        titles = [title for title in titles if title]
    except Exception as e:
        print(f"Error during Gemini API call: {e}")
        return jsonify({"error": "Failed to get titles from recommendation engine."}), 500

    anime_data_list = []
    for title in titles[:10]:
        try:
            search_url = f"{JIKAN_API_URL}/anime?q={quote_plus(title)}&limit=1"
            jikan_response = requests.get(search_url)
            jikan_response.raise_for_status()
            jikan_data = jikan_response.json().get("data")
            
            if jikan_data:
                anime_info = jikan_data[0]
                
                # --- THIS IS THE FIX ---
                # Safely handle the synopsis before splitting it.
                raw_synopsis = anime_info.get('synopsis')
                if raw_synopsis and isinstance(raw_synopsis, str):
                    # If we have a valid string, process it
                    final_synopsis = raw_synopsis.split('[Written by MAL Rewrite]')[0].strip()
                else:
                    # Otherwise (if it's None or not a string), use the default
                    final_synopsis = 'No synopsis available.'

                search_term_query = quote_plus(anime_info.get('title', title))
                
                anime_data_list.append({
                    "title": anime_info.get('title', 'N/A'),
                    "image_url": anime_info.get('images', {}).get('jpg', {}).get('image_url', ''),
                    "synopsis": final_synopsis, # Use the safely processed synopsis
                    "hianime_url": f"https://hianime.to/search?keyword={search_term_query}",
                    "crunchyroll_url": f"https://www.crunchyroll.com/search?q={search_term_query}"
                })
        except requests.exceptions.RequestException as e:
            print(f"Could not fetch data for '{title}' from Jikan: {e}")
            continue # Safely skip to the next title if Jikan fails for one
            
    return jsonify({"recommendations": anime_data_list})