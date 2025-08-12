document.addEventListener("DOMContentLoaded", () => {
    // --- 1. SELECT ALL NECESSARY ELEMENTS ---
    const moodForm = document.getElementById("mood-form");
    const submitButton = document.getElementById("submit-button");
    const recommendationsContainer = document.getElementById("recommendations-container");
    const topMonthlyContainer = document.getElementById("top-monthly-container");
    const mostRecentContainer = document.getElementById("most-recent-container");

    // --- 2. LOADER HELPER FUNCTIONS ---
    const showLoader = () => {
        submitButton.disabled = true;
        submitButton.innerHTML = '<div class="loader"></div>';
    };

    const hideLoader = () => {
        submitButton.disabled = false;
        submitButton.innerHTML = 'Get Suggestions';
    };

    // --- 3. FETCH TOP ANIME FOR THE LANDING PAGE ---
    const fetchTopAnime = async () => {
        try {
            const response = await fetch("/api/top_anime");
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            const data = await response.json();
            if (data.error) throw new Error(data.error);

            // Use a helper function to display the anime in their respective containers
            displayAnimeGrid(data.top_of_the_month, topMonthlyContainer);
            displayAnimeGrid(data.most_recent, mostRecentContainer);
        } catch (error) {
            console.error("Error fetching top anime:", error);
            topMonthlyContainer.innerHTML = "<p>Could not fetch top anime.</p>";
            mostRecentContainer.innerHTML = "<p>Could not fetch recent anime.</p>";
        }
    };

    // Helper function to render the top anime grids
    const displayAnimeGrid = (animeList, container) => {
        container.innerHTML = "";
        if (!animeList || animeList.length === 0) {
            container.innerHTML = "<p>No anime found.</p>";
            return;
        }
        animeList.forEach(anime => {
            const animeCard = document.createElement("div");
            animeCard.className = "anime-card";
            animeCard.innerHTML = `
                <a href="${anime.url}" target="_blank" rel="noopener noreferrer">
                    <img src="${anime.images.jpg.large_image_url}" alt="${anime.title}">
                    <h3>${anime.title}</h3>
                </a>
            `;
            container.appendChild(animeCard);
        });
    };

    // --- 4. MAIN EVENT LISTENER FOR GETTING RECOMMENDATIONS ---
    moodForm.addEventListener("submit", async (e) => {
        e.preventDefault(); // Prevent the form from reloading the page
        showLoader();
        recommendationsContainer.innerHTML = "<p>Getting recommendations and fetching anime data...</p>";

        try {
            const response = await fetch("/api/recommendations", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    mood: document.getElementById("mood-input").value,
                    genre: document.getElementById("genre-select").value
                }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            if (data.error) throw new Error(data.error);

            // Call the function to build the final table
            buildRecommendationsTable(data.recommendations);

        } catch (error) {
            console.error("Error fetching recommendations:", error);
            recommendationsContainer.innerHTML = `<p>Sorry, something went wrong: ${error.message}</p>`;
        } finally {
            hideLoader();
        }
    });

    // --- 5. FUNCTION TO BUILD THE RESPONSIVE RECOMMENDATIONS TABLE ---
    const buildRecommendationsTable = (animeList) => {
        if (!animeList || animeList.length === 0) {
            recommendationsContainer.innerHTML = "<p>Couldn't find any recommendations. Try a different mood!</p>";
            return;
        }

        let tableHTML = `
            <table class="recommendations-table">
                <thead>
                    <tr>
                        <th>Anime</th>
                        <th>Synopsis</th>
                        <th>Watch Links</th>
                    </tr>
                </thead>
                <tbody>
        `;

        animeList.forEach(anime => {
            // These data-label attributes are ESSENTIAL for the responsive CSS
            tableHTML += `
                <tr>
                    <td data-label="Anime" class="anime-cell">
                        <img src="${anime.image_url}" alt="Cover for ${anime.title}">
                        <span>${anime.title}</span>
                    </td>
                    <td data-label="Synopsis" class="synopsis-cell">${anime.synopsis || 'No synopsis available.'}</td>
                    <td data-label="Watch Links" class="links-cell">
                        <a href="${anime.hianime_url}" class="watch-button hianime-button" target="_blank" rel="noopener noreferrer">HiAnime</a>
                        <a href="${anime.crunchyroll_url}" class="watch-button crunchyroll-button" target="_blank" rel="noopener noreferrer">Crunchyroll</a>
                    </td>
                </tr>
            `;
        });

        tableHTML += '</tbody></table>';
        recommendationsContainer.innerHTML = tableHTML;
    };

    // --- 6. INITIAL CALL TO POPULATE THE LANDING PAGE ---
    fetchTopAnime();
});