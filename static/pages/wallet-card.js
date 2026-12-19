const heroCard = document.querySelector(".wallet-hero img");
const cardURL = heroCard.src;
const index = document.querySelector(".guide-body aside");
const inline = window.matchMedia("(max-width: 800px), (max-height: 680px)");
const detail = document.createElement("figure");
detail.className = "feature-location";
const card = heroCard.cloneNode();
const caption = document.createElement("figcaption");
detail.append(card, caption);
let selected = null;

function positionCard() {
    if (!selected) return;
    if (inline.matches) {
        selected.closest("li").append(detail);
    } else {
        index.prepend(detail);
    }
}

inline.addEventListener("change", positionCard);
document.querySelectorAll(".guide-features strong").forEach((heading, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = heading.textContent;
    button.setAttribute("aria-pressed", "false");
    heading.replaceChildren(button);
    button.addEventListener("click", () => {
        selected?.setAttribute("aria-pressed", "false");
        if (selected === button) {
            selected = null;
            detail.remove();
            heroCard.src = cardURL;
            return;
        }

        selected = button;
        button.setAttribute("aria-pressed", "true");
        const number = i + 1;
        heroCard.src = card.src = cardURL + "#tool-" + number;
        card.alt = button.textContent + " highlighted on the wallet card";
        caption.textContent = String(number).padStart(2, "0") + " / " + button.textContent;
        positionCard();
        button.closest("li").scrollIntoView({ block: "nearest" });
    });
});
