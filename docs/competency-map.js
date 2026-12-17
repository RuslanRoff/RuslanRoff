(() => {
  const section = document.querySelector("#skill-map.km-section");
  if (!section) return;
  const filters = Array.from(section.querySelectorAll("[data-km-filter]"));
  const grid = section.querySelector("#km-grid"), cards = Array.from(grid.querySelectorAll("[data-km-card]"));
  const status = section.querySelector(".km-status");
  let active = "all";
  function setStatus() {
    const en = document.documentElement.lang === "en";
    const count = active === "all" ? cards.length : 1;
    status.textContent = en ? `${count} of ${cards.length} domains · Select a skill to explore its application` : `${count} из ${cards.length} направлений · Нажми на навык, чтобы увидеть его применение`;
  }
  function selectDomain(next) {
    active = next;
    filters.forEach(btn => btn.setAttribute("aria-pressed", String(btn.dataset.kmFilter === next)));
    cards.forEach(card => { card.hidden = next !== "all" && card.dataset.kmCard !== next; });
    grid.dataset.kmFocus = String(next !== "all");
    setStatus();
  }
  filters.forEach(btn => btn.addEventListener("click", () => selectDomain(btn.dataset.kmFilter === active ? "all" : btn.dataset.kmFilter)));
  cards.forEach(card => {
    const buttons = Array.from(card.querySelectorAll("[data-km-skill]"));
    const panels = Array.from(card.querySelectorAll("[data-km-evidence]"));
    buttons.forEach(btn => btn.addEventListener("click", () => {
      buttons.forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
      panels.forEach(panel => { panel.hidden = panel.dataset.kmEvidence !== btn.dataset.kmSkill; });
    }));
  });
  new MutationObserver(setStatus).observe(document.documentElement, {attributes:true,attributeFilter:["lang"]});
  selectDomain("all");
})();