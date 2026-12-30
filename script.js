// TechPulse: shared frontend behaviour and Supabase data loading.
const SUPABASE_URL = "https://kttkarcmvcxmcdypmkqd.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_w02DGbSEv0Hx3YWQdCE4dw_ZLKANUtR";

const copyright = document.querySelector(".copyright");
if (copyright) copyright.textContent = `© ${new Date().getFullYear()} TechPulse. All rights reserved.`;

const searchInput = document.querySelector("#story-search");
const searchStatus = document.querySelector("#search-status");
const emptyState = document.querySelector("#empty-state");

if (searchInput) {
    const filterStories = () => {
        const cards = [...document.querySelectorAll(".news-card")];
        const query = searchInput.value.trim().toLowerCase();
        let visible = 0;
        cards.forEach(card => {
            const matches = card.textContent.toLowerCase().includes(query);
            card.hidden = !matches;
            if (matches) visible++;
        });
        if (searchStatus) searchStatus.textContent = query
            ? `Showing ${visible} of ${cards.length} topics for “${searchInput.value.trim()}”.`
            : `Showing all ${cards.length} topics.`;
        if (emptyState) emptyState.hidden = visible !== 0;
    };
    searchInput.addEventListener("input", filterStories);
    document.addEventListener("keydown", event => {
        const target = event.target;
        const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target.isContentEditable;
        if (event.key === "/" && !typing) { event.preventDefault(); searchInput.focus(); }
        if (event.key === "Escape" && document.activeElement === searchInput) {
            searchInput.value = ""; searchInput.dispatchEvent(new Event("input")); searchInput.blur();
        }
    });
}

const aiFeed = document.querySelector("#ai-feed");
const databaseStatus = document.querySelector("#database-status");
const tabs = [...document.querySelectorAll(".ai-tab")];
const sectionInfo = {
    news: { title: "Latest AI News", eyebrow: "LATEST UPDATES", empty: "No AI news has been published yet." },
    voice: { title: "AI Industry Voices", eyebrow: "PEOPLE & PERSPECTIVES", empty: "No industry posts or opinions have been published yet." },
    research: { title: "Research", eyebrow: "PAPERS & BREAKTHROUGHS", empty: "No research updates have been published yet." },
    breakdown: { title: "Breakdowns", eyebrow: "UNDERSTAND THE DEVELOPMENTS", empty: "No explainers or analysis have been published yet." }
};
let activeContentType = "news";
let publishedArticles = [];

function renderAiFeed() {
    if (!aiFeed) return;
    const info = sectionInfo[activeContentType];
    const heading = document.querySelector("#ai-feed-title");
    const eyebrow = document.querySelector("#ai-feed-eyebrow");
    if (heading) heading.textContent = info.title;
    if (eyebrow) eyebrow.textContent = info.eyebrow;
    aiFeed.replaceChildren();

    const matching = publishedArticles.filter(article => article.content_type === activeContentType);
    if (!matching.length) {
        const empty = document.createElement("p");
        empty.className = "ai-empty";
        empty.textContent = info.empty;
        aiFeed.append(empty);
        return;
    }

    matching.forEach(article => {
        const card = document.createElement("article");
        card.className = "ai-story-card";
        const label = document.createElement("p");
        label.className = "news-category";
        label.textContent = article.category || info.title;
        const title = document.createElement("h3");
        const articleLink = document.createElement("a");
        articleLink.href = `../articles/index.html?id=${encodeURIComponent(article.id)}`;
        articleLink.textContent = article.title || "Untitled article";
        title.append(articleLink);
        card.append(label, title);
        if (article.summary) {
            const summary = document.createElement("p");
            summary.className = "ai-story-summary";
            summary.textContent = article.summary;
            card.append(summary);
        }
        const metaParts = [article.author_name, article.source_name];
        if (article.published_at) {
            const date = new Date(article.published_at);
            if (!Number.isNaN(date.getTime())) {
                metaParts.push(date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }));
            }
        }
        const meta = metaParts.filter(Boolean).join(" · ");
        if (meta) {
            const metadata = document.createElement("p");
            metadata.className = "ai-story-meta";
            metadata.textContent = meta;
            card.append(metadata);
        }
        const readLink = document.createElement("a");
        readLink.className = "ai-read-link";
        readLink.href = articleLink.href;
        readLink.textContent = "Read on TechPulse →";
        card.append(readLink);
        aiFeed.append(card);
    });
}

if (tabs.length) {
    tabs.forEach(tab => tab.addEventListener("click", () => {
        activeContentType = tab.dataset.contentType;
        tabs.forEach(item => {
            const selected = item === tab;
            item.classList.toggle("is-active", selected);
            item.setAttribute("aria-pressed", String(selected));
        });
        renderAiFeed();
    }));
}

async function loadAiArticles() {
    if (!aiFeed) return;
    const endpoint = new URL("/rest/v1/articles", SUPABASE_URL);
    endpoint.search = new URLSearchParams({
        select: "id,title,summary,content,content_type,author_name,source_name,source_url,category,published_at",
        status: "eq.published",
        order: "published_at.desc.nullslast"
    });
    try {
        const response = await fetch(endpoint, {
            headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}` }
        });
        if (!response.ok) throw new Error(`Supabase returned HTTP ${response.status}`);
        publishedArticles = await response.json();
        if (databaseStatus) databaseStatus.textContent = `Connected to Supabase · ${publishedArticles.length} published item(s).`;
        renderAiFeed();
    } catch (error) {
        console.error("TechPulse could not load AI content:", error);
        if (databaseStatus) databaseStatus.textContent = "Could not connect to the database. Please try refreshing.";
        const empty = aiFeed.querySelector(".ai-empty");
        if (empty) empty.textContent = "We couldn't load AI content. Please refresh the page.";
    }
}

loadAiArticles();
loadArticlePage();
