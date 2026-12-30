// TechPulse Supabase connection.
// The publishable key is designed for browser use; database access is protected by RLS.
const SUPABASE_URL = "https://kttkarcmvcxmcdypmkqd.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_w02DGbSEv0Hx3YWQdCE4dw_ZLKANUtR";

// Keep the footer year current.
const copyright = document.querySelector(".copyright");
if (copyright) {
    copyright.textContent = `© ${new Date().getFullYear()} TechPulse. All rights reserved.`;
}

const searchInput = document.querySelector("#story-search");
const newsContainer = document.querySelector("#news-container");
const searchStatus = document.querySelector("#search-status");
const emptyState = document.querySelector("#empty-state");
const databaseStatus = document.querySelector("#database-status");

function getStoryCards() {
    return [...document.querySelectorAll(".news-card")];
}

function filterStories() {
    const cards = getStoryCards();
    const query = searchInput ? searchInput.value.trim().toLowerCase() : "";
    let visibleCount = 0;

    cards.forEach((card) => {
        const matches = card.textContent.toLowerCase().includes(query);
        card.hidden = !matches;
        if (matches) visibleCount += 1;
    });

    if (searchStatus) {
        searchStatus.textContent = query
            ? `Showing ${visibleCount} of ${cards.length} stories for “${searchInput.value.trim()}”.`
            : `Showing all ${cards.length} stories.`;
    }

    if (emptyState) emptyState.hidden = visibleCount !== 0;
}

function addArticleCard(article) {
    const card = document.createElement("article");
    card.className = "news-card database-story";

    const category = document.createElement("p");
    category.className = "news-category";
    category.textContent = article.category || article.content_type || "AI";

    const heading = document.createElement("h3");
    heading.textContent = article.title || "Untitled article";

    card.append(category, heading);

    if (article.summary) {
        const summary = document.createElement("p");
        summary.textContent = article.summary;
        card.append(summary);
    }

    const details = [article.author_name, article.source_name].filter(Boolean).join(" · ");
    if (details) {
        const metadata = document.createElement("p");
        metadata.className = "article-meta";
        metadata.textContent = details;
        card.append(metadata);
    }

    if (article.source_url) {
        try {
            const source = new URL(article.source_url);
            if (source.protocol === "https:" || source.protocol === "http:") {
                const link = document.createElement("a");
                link.href = source.href;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                link.textContent = "View original source →";
                card.append(link);
            }
        } catch {
            // Ignore invalid source URLs rather than creating unsafe links.
        }
    }

    newsContainer.append(card);
}

async function loadPublishedArticles() {
    if (!newsContainer) return;

    const endpoint = new URL("/rest/v1/articles", SUPABASE_URL);
    endpoint.search = new URLSearchParams({
        select: "id,title,summary,content_type,author_name,source_name,source_url,category,published_at",
        status: "eq.published",
        order: "published_at.desc.nullslast"
    });

    try {
        const response = await fetch(endpoint, {
            headers: {
                apikey: SUPABASE_PUBLISHABLE_KEY,
                Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`
            }
        });

        if (!response.ok) throw new Error(`Supabase returned ${response.status}`);

        const articles = await response.json();
        articles.forEach(addArticleCard);

        if (databaseStatus) {
            databaseStatus.textContent = articles.length
                ? `Connected to Supabase · Loaded ${articles.length} published article(s). `
                : "Connected to Supabase · No published articles yet. Add a published article to see it here.";
        }
        filterStories();
    } catch (error) {
        console.error("Could not load articles from Supabase:", error);
        if (databaseStatus) {
            databaseStatus.textContent = "The database connection could not be completed. The sample stories are still available.";
        }
        filterStories();
    }
}

if (searchInput) {
    searchInput.addEventListener("input", filterStories);

    // Press / to jump straight to search, unless typing in another field.
    document.addEventListener("keydown", (event) => {
        const target = event.target;
        const isTyping = target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement ||
            target.isContentEditable;

        if (event.key === "/" && !isTyping) {
            event.preventDefault();
            searchInput.focus();
        }

        if (event.key === "Escape" && document.activeElement === searchInput) {
            searchInput.value = "";
            filterStories();
            searchInput.blur();
        }
    });
}

// Highlight the navigation link for the section currently in view.
const navigationLinks = document.querySelectorAll(".navigation a");
const pageSections = document.querySelectorAll("main section[id]");

if ("IntersectionObserver" in window && navigationLinks.length && pageSections.length) {
    const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            navigationLinks.forEach((link) => {
                const isCurrent = link.getAttribute("href") === `#${entry.target.id}`;
                if (isCurrent) link.setAttribute("aria-current", "location");
                else link.removeAttribute("aria-current");
            });
        });
    }, { rootMargin: "-25% 0px -60% 0px" });

    pageSections.forEach((section) => sectionObserver.observe(section));
}

loadPublishedArticles();
