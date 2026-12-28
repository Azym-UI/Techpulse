// Keep the footer year current.
const copyright = document.querySelector(".copyright");
if (copyright) {
    copyright.textContent = `© ${new Date().getFullYear()} TechPulse. All rights reserved.`;
}

// Filter the sample story cards as the visitor types.
const searchInput = document.querySelector("#story-search");
const storyCards = [...document.querySelectorAll(".news-card")];
const searchStatus = document.querySelector("#search-status");
const emptyState = document.querySelector("#empty-state");

function filterStories() {
    const query = searchInput.value.trim().toLowerCase();
    let visibleCount = 0;

    storyCards.forEach((card) => {
        const matches = card.textContent.toLowerCase().includes(query);
        card.hidden = !matches;
        if (matches) visibleCount += 1;
    });

    if (query) {
        searchStatus.textContent = `Showing ${visibleCount} of ${storyCards.length} sample stories for “${searchInput.value.trim()}”.`;
    } else {
        searchStatus.textContent = `Showing all ${storyCards.length} sample stories.`;
    }

    emptyState.hidden = visibleCount !== 0;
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
