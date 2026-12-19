/* Portfolio analytics: aggregate visits and selected actions; opt-in only. */
(() => {
  "use strict";
  if (window.self !== window.top || window.__rrAnalyticsLoaded) return;
  window.__rrAnalyticsLoaded = true;
  const ID = 115175374, KEY = "rr-analytics-consent-v1";
  const SOURCE = "https://mc.yandex.ru/metrika/tag.js?id=" + ID;
  const path = location.pathname;
  const caseSlug = path.match(/\/cases\/([^/]+)\.html$/)?.[1];
  const viewerSlug = path.match(/\/viewer\/([^/]+)\.html$/)?.[1];
  let active = false;
  function preference() {
    try { return localStorage.getItem(KEY); } catch { return null; }
  }
  function save(value) {
    try { localStorage.setItem(KEY, value); } catch {}
  }
  function goal(name, context = {}) {
    if (!active || preference() === "denied" || typeof window.ym !== "function") return;
    try { window.ym(ID, "reachGoal", name, context); } catch {}
  }
  function start() {
    if (active) return;
    active = true;
    window.ym = window.ym || function () {(window.ym.a = window.ym.a || []).push(arguments);};
    window.ym.l = Date.now();
    if (![...document.scripts].some(s => s.src === SOURCE)) {
      const tag = document.createElement("script"); tag.async = true; tag.src = SOURCE;
      document.head.appendChild(tag);
    }
    // No recording of visitor sessions, no click maps, and no ecommerce integration.
    window.ym(ID, "init", {ssr:true, webvisor:false, clickmap:false, trackLinks:false, accurateTrackBounce:true});
    if (caseSlug) goal("project_open", {project:caseSlug});
    if (viewerSlug) goal("material_open", {material:viewerSlug});
  }
  document.addEventListener("click", event => {
    const link = event.target instanceof Element && event.target.closest("a[href]");
    if (!link || !active) return;
    let url;
    try { url = new URL(link.href, location.href); } catch { return; }
    const pathname = url.pathname.toLowerCase(), host = url.hostname;
    const context = caseSlug ? {project:caseSlug} : viewerSlug ? {material:viewerSlug} : {};
    if (/ruslan_razudalov_data_analyst\.pdf$/i.test(pathname)) {
      goal("resume_click", {...context, placement:link.dataset.resumePlacement || "other"}); return;
    }
    if (link.hash === "#file-preview" && caseSlug) {
      goal("material_open", context); return;
    }
    // A standalone internal viewer sends its own goal when it loads.
    if (url.origin === location.origin && /\/viewer\/[^/]+\.html$/i.test(pathname)) return;
    if (host === "docs.google.com" && pathname.includes("/spreadsheets/")) {
      goal("material_open", {...context, material:"google-sheets"}); return;
    }
    if (link.hasAttribute("download") ||
      ((host === "raw.githubusercontent.com" || (host === "github.com" && pathname.includes("/raw/"))) &&
        /\.(ipynb|pbix|docx|xlsx|csv|pdf|zip|py|json)$/i.test(pathname))) {
      goal("material_download", context); return;
    }
    if (host === "github.com" && /^\/ruslanroff(?:\/|$)/i.test(pathname)) goal("github_click", context);
  }, {capture:true});
  // A small first-party settings control; no analytics requests before opt-in.
  const style = document.createElement("style");
  style.textContent = [
    "#rr-analytics-control{position:fixed;left:12px;bottom:12px;z-index:9000;font:500 12px/1.45 system-ui,sans-serif}",
    "#rr-analytics-control button{font:600 12px/1.3 system-ui,sans-serif;cursor:pointer;border:1px solid #536576;border-radius:7px;background:#1b2936;color:#f4f7fb;padding:8px 11px}",
    "#rr-analytics-control button:focus-visible,#rr-analytics-control a:focus-visible{outline:2px solid #79c5a1;outline-offset:3px}",
    "#rr-analytics-panel{box-sizing:border-box;width:min(335px,calc(100vw - 24px));padding:14px;border:1px solid #536576;border-radius:11px;background:#14212d;color:#eef3f8;box-shadow:0 6px 25px #0005}",
    "#rr-analytics-panel p{margin:0 0 10px;font:400 12px/1.45 system-ui,sans-serif;color:#d0dbe5}",
    "#rr-analytics-panel a{color:#a7e1ca;text-decoration:underline}",
    "#rr-analytics-panel .rr-actions{display:flex;gap:7px;flex-wrap:wrap}",
    "#rr-analytics-panel button[data-choice='granted']{background:#79c5a1;color:#122218;border-color:#79c5a1}",
    "#rr-analytics-control [hidden]{display:none!important}",
    "html[data-theme='light'] #rr-analytics-panel{background:#fff;color:#18242e;border-color:#b6c4d2}",
    "html[data-theme='light'] #rr-analytics-panel p{color:#435361}",
    "html[data-theme='light'] #rr-analytics-panel a{color:#215e4c}"
  ].join("\n");
  document.head.appendChild(style);
  const control = document.createElement("aside"); control.id = "rr-analytics-control";
  const panel = document.createElement("div"); panel.id = "rr-analytics-panel";
  panel.setAttribute("role","region");
  const description = document.createElement("p");
  const policy = document.createElement("a");
  policy.href = "https://yandex.ru/legal/confidential/"; policy.target="_blank"; policy.rel="noopener noreferrer";
  const actions = document.createElement("div"); actions.className="rr-actions";
  const allow = document.createElement("button"), deny = document.createElement("button"), settings = document.createElement("button");
  for (const el of [allow,deny,settings]) el.type="button";
  allow.dataset.choice="granted"; deny.dataset.choice="denied";
  settings.setAttribute("aria-controls",panel.id);
  description.appendChild(policy); actions.append(allow,deny); panel.append(description,actions); control.append(panel,settings);
  document.body.appendChild(control);
  function language() {
    let lang = document.documentElement.lang;
    try { if (localStorage.getItem("rr-lang")==="en") lang="en"; } catch {}
    return lang.toLowerCase().startsWith("en") ? "en" : "ru";
  }
  function translate() {
    const en = language()==="en";
    description.replaceChildren(document.createTextNode(en ?
      "Optional Yandex Metrica analytics helps me understand which projects are viewed. It uses cookies and records visits and selected clicks; session recordings are disabled. " :
      "Необязательная Яндекс Метрика помогает понять, какие проекты смотрят. Использует cookies и учитывает визиты и отдельные клики; запись сеансов отключена. "),policy);
    policy.textContent=en?"Privacy policy":"Политика конфиденциальности";
    allow.textContent=en?"Allow analytics":"Разрешить аналитику";
    deny.textContent=en?"Decline":"Отказаться";
    settings.textContent=en?"Analytics settings":"Настройки аналитики";
    panel.setAttribute("aria-label",en?"Analytics choice":"Выбор аналитики");
  }
  function display(open) {panel.hidden=!open;settings.hidden=open;settings.setAttribute("aria-expanded",String(open));}
  function choose(value) {
    save(value);
    display(false);
    if(value==="granted") start();
    else if(active) {
      active=false;
      try { window.ym(ID,"destroy"); } catch {}
      location.reload();
    }
  }
  allow.addEventListener("click",()=>choose("granted"));
  deny.addEventListener("click",()=>choose("denied"));
  settings.addEventListener("click",()=>display(true));
  addEventListener("storage",event=> {
    if(event.key!==KEY) return;
    if(event.newValue==="denied" && active) {
      active=false; try {window.ym(ID,"destroy");} catch {} location.reload();
    } else if(event.newValue==="granted") {display(false);start();}
  });
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  translate();
  const choice=preference();
  display(choice!=="granted" && choice!=="denied");
  if(choice==="granted") start();
})();