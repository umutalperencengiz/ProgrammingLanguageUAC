/* UAC site — hash router and view lifecycle. */
(() => {
  "use strict";

  const ROUTES = ["overview", "playground", "blocks", "grammar", "reference", "about"];
  const LABELS = {
    overview: "Overview",
    playground: "Playground",
    blocks: "Blocks",
    grammar: "Grammar",
    reference: "Reference",
    about: "About",
  };
  const TITLE = "UAC — a tiny language you can read out loud";

  const views = new Map();
  const tabs = new Map();
  document.querySelectorAll(".view").forEach((el) => views.set(el.dataset.view, el));
  document.querySelectorAll(".topnav a[data-view]").forEach((el) => tabs.set(el.dataset.view, el));

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function parseHash() {
    const raw = (location.hash || "").replace(/^#\/?/, "");
    const name = raw.split("?")[0].split("/")[0];
    return ROUTES.includes(name) ? name : null;
  }

  function show(name, scroll = true) {
    const target = views.get(name) || views.get("overview");
    const active = target.dataset.view;

    views.forEach((el, key) => {
      el.hidden = key !== active;
    });
    tabs.forEach((el, key) => {
      el.setAttribute("aria-selected", key === active ? "true" : "false");
    });

    document.title = active === "overview" ? TITLE : `${LABELS[active] || active} — UAC`;

    const tab = tabs.get(active);
    if (tab && tab.scrollIntoView) tab.scrollIntoView({ block: "nearest", inline: "nearest" });

    document.dispatchEvent(new CustomEvent("uac:view", { detail: { view: active } }));
    if (scroll) window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function route() {
    const name = parseHash();
    if (name) {
      show(name);
      return;
    }
    show("overview", false);
    const id = location.hash.slice(1);
    if (id) {
      const el = document.getElementById(id);
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY - 96;
        window.scrollTo({ top, behavior: "instant" });
      }
    }
  }

  window.addEventListener("hashchange", route);
  route();
})();
