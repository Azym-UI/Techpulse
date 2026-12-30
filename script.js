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


async function loadArticlePage() {
    const articleContent = document.querySelector("#article-content");
    if (!articleContent) return;

    const articleId = new URLSearchParams(window.location.search).get("id");
    if (!articleId || !Number.isSafeInteger(Number(articleId)) || Number(articleId) < 1) {
        showArticleError(articleContent, "That article could not be found. Return to the AI page and choose a story.");
        return;
    }

    const endpoint = new URL("/rest/v1/articles", SUPABASE_URL);
    endpoint.search = new URLSearchParams({
        select: "id,title,summary,content,content_type,author_name,source_name,source_url,category,published_at",
        id: `eq.${articleId}`,
        status: "eq.published",
        limit: "1"
    });

    try {
        const response = await fetch(endpoint, {
            headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}` }
        });
        if (!response.ok) throw new Error(`Supabase returned HTTP ${response.status}`);
        const rows = await response.json();
        if (!rows.length) throw new Error("Article not found");
        const article = rows[0];

        document.title = `${article.title} | TechPulse`;
        articleContent.replaceChildren();

        const back = document.createElement("a");
        back.className = "article-back-link";
        back.href = "../ai/index.html";
        back.textContent = "← Back to AI stories";

        const category = document.createElement("p");
        category.className = "news-category";
        category.textContent = article.category || sectionInfo[article.content_type]?.title || "Artificial Intelligence";

        const title = document.createElement("h1");
        title.textContent = article.title || "Untitled article";

        const lead = document.createElement("p");
        lead.className = "article-lead";
        lead.textContent = article.summary || "";

        const meta = document.createElement("div");
        meta.className = "article-meta";
        const metaValues = [
            article.author_name,
            article.source_name,
            article.published_at ? new Date(article.published_at).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : ""
        ].filter(Boolean);
        metaValues.forEach((value, index) => {
            if (index) {
                const separator = document.createElement("span");
                separator.textContent = "·";
                meta.append(separator);
            }
            const item = document.createElement("span");
            item.textContent = value;
            meta.append(item);
        });

        articleContent.append(back, category, title);
        if (article.summary) articleContent.append(lead);
        if (metaValues.length) articleContent.append(meta);

        const body = document.createElement("div");
        body.className = "article-body";
        const paragraphs = (article.content || "").split(/\r?\n\s*\r?\n/).map(part => part.trim()).filter(Boolean);
        if (paragraphs.length) {
            paragraphs.forEach(paragraphText => {
                // Content headings are stored as **Heading** so they can be
                // displayed as real section headings without inserting HTML.
                const isHeading = /^\*\*.+\*\*$/.test(paragraphText);
                const section = document.createElement(isHeading ? "h2" : "p");
                section.textContent = isHeading
                    ? paragraphText.slice(2, -2)
                    : paragraphText.replace(/\*\*(.*?)\*\*/g, "$1");
                body.append(section);
            });
        } else {
            const paragraph = document.createElement("p");
            paragraph.textContent = "A full TechPulse write-up for this story is not available yet. Visit the original source below for more details.";
            body.append(paragraph);
        }
        articleContent.append(body);

        if (article.source_url) {
            try {
                const source = new URL(article.source_url);
                if (["https:", "http:"].includes(source.protocol)) {
                    const sourceBlock = document.createElement("div");
                    sourceBlock.className = "article-source";
                    const note = document.createElement("p");
                    note.textContent = article.source_name ? `Original reporting and information: ${article.source_name}` : "Read the original publication";
                    const link = document.createElement("a");
                    link.href = source.href;
                    link.target = "_blank";
                    link.rel = "noopener noreferrer";
                    link.textContent = "Visit original source ↗";
                    sourceBlock.append(note, link);
                    articleContent.append(sourceBlock);
                }
            } catch { /* Ignore malformed source links. */ }
        }

        const bottomBack = document.createElement("a");
        bottomBack.className = "article-back-link article-bottom-link";
        bottomBack.href = "../ai/index.html";
        bottomBack.textContent = "← Explore more AI stories";
        articleContent.append(bottomBack);
    } catch (error) {
        console.error("TechPulse could not load this article:", error);
        showArticleError(articleContent, "We couldn't load this article. It may no longer be available, or the database connection may have failed.");
    }
}

function showArticleError(container, messageText) {
    container.replaceChildren();
    const back = document.createElement("a");
    back.className = "article-back-link";
    back.href = "../ai/index.html";
    back.textContent = "← Back to AI stories";
    const message = document.createElement("p");
    message.className = "ai-empty";
    message.textContent = messageText;
    container.append(back, message);
}

loadAiArticles();
loadArticlePage();
