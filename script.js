// TechPulse starter interactions
// Update the copyright year automatically.
const copyright = document.querySelector(".copyright");
if (copyright) {
    copyright.textContent = `© ${new Date().getFullYear()} TechPulse. All rights reserved.`;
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
                if (isCurrent) {
                    link.setAttribute("aria-current", "location");
                } else {
                    link.removeAttribute("aria-current");
                }
            });
        });
    }, { rootMargin: "-25% 0px -60% 0px" });

    pageSections.forEach((section) => sectionObserver.observe(section));
}
