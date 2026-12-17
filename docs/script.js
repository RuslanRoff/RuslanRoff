(() => {
  const html = document.documentElement;
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const storage = {get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
  let lang = storage.get("rr-lang")==="en" ? "en" : "ru";
  let filter = "all";
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const langBtn = $("#lang"), themeBtn = $("#theme");
  const format = (n, digits=2) => new Intl.NumberFormat(lang==="ru"?"ru-RU":"en-US",{maximumFractionDigits:digits}).format(n);
  function paintChart(chart){
    const rows = $$(".chart-row",chart);
    const baseline = Number(rows[0]?.dataset.value);
    const indexed = chart.dataset.mode==="index";
    const vals=rows.map(row=>Number(row.dataset.value)).map(n=>indexed?n/baseline*100:n);
    const max = indexed?Math.ceil(Math.max(...vals)/25)*25:Number(chart.dataset.max);
    const unit = indexed?"":lang==="en"?(chart.dataset.unitEn||chart.dataset.unit):chart.dataset.unit;
    rows.forEach((row,i)=>{
      $(".bar-fill",row).style.width=Math.min(100,vals[i]/max*100)+"%";
      $(".chart-number",row).textContent=format(vals[i],indexed?1:2)+(unit?unit:"");
    });
    $("[data-axis]",chart).textContent="0 — "+format(max,0)+unit+(indexed?(lang==="ru"?" (база = 100)":" (baseline = 100)"):"");
    $$("[data-mode]",chart).forEach(btn=>{
      const on=(indexed?"index":"actual")===btn.dataset.mode;
      btn.classList.toggle("selected",on);btn.setAttribute("aria-pressed",String(on));
    });
  }
  function showFilter(){
    const cards=$$(".project[data-skills]");
    if(!cards.length)return;
    let visible=0;
    cards.forEach(card=>{const show=filter==="all"||card.dataset.skills.split(/\s+/).includes(filter);card.hidden=!show;visible+=Number(show);});
    $$("[data-filter]").forEach(btn=>{const on=btn.dataset.filter===filter;btn.classList.toggle("selected",on);btn.setAttribute("aria-pressed",String(on));});
    $("#filter-count").textContent=lang==="ru"?visible+" из "+cards.length:visible+" of "+cards.length;
  }
  function paintTheme(){
    const light=html.dataset.theme==="light";
    themeBtn.textContent=light?"☾":"☀";
    themeBtn.setAttribute("aria-label",light?(lang==="ru"?"Тёмная тема":"Dark theme"):(lang==="ru"?"Светлая тема":"Light theme"));
  }
  function applyLanguage(){
    html.lang=lang;
    $$("[data-ru][data-en]").forEach(el=>{el.textContent=el.dataset[lang];});
    langBtn.textContent=lang==="ru"?"EN":"RU";
    langBtn.setAttribute("aria-label",lang==="ru"?"English":"Русский");
    $("#back-top").setAttribute("aria-label",lang==="ru"?"Наверх":"Back to top");
    $("#back-top").title=lang==="ru"?"Наверх":"Back to top";
    $$("[data-chart]").forEach(paintChart);showFilter();paintTheme();
    $$("[data-count]").forEach(el=>el.textContent=format(Number(el.dataset.count),0));
    // Keep unit localization correct for the headline metrics.
    $$(".metrics strong").forEach(el=>{if(el.textContent==="+6 п. п."||el.textContent==="+6 pp")el.textContent=lang==="ru"?"+6 п. п.":"+6 pp";if(el.textContent==="2,5+"||el.textContent==="2.5+")el.textContent=lang==="ru"?"2,5+":"2.5+";});
  }
  langBtn.addEventListener("click",()=>{lang=lang==="ru"?"en":"ru";storage.set("rr-lang",lang);applyLanguage();});
  themeBtn.addEventListener("click",()=>{html.dataset.theme=html.dataset.theme==="light"?"dark":"light";storage.set("rr-theme",html.dataset.theme);paintTheme();});
  $$("[data-filter]").forEach(btn=>btn.addEventListener("click",()=>{filter=btn.dataset.filter;showFilter();}));
  $$("[data-chart]").forEach(chart=>$$("[data-mode]",chart).forEach(btn=>btn.addEventListener("click",()=>{chart.dataset.mode=btn.dataset.mode;paintChart(chart);})));
  const progress=$(".scroll-progress"), topBtn=$("#back-top");
  function scrollUpdate(){const total=document.documentElement.scrollHeight-innerHeight;progress.style.width=(total>0?Math.min(100,scrollY/total*100):0)+"%";topBtn.hidden=scrollY<430;}
  addEventListener("scroll",scrollUpdate,{passive:true});addEventListener("resize",scrollUpdate);topBtn.addEventListener("click",()=>scrollTo({top:0,behavior:motion.matches?"instant":"smooth"}));
  applyLanguage();scrollUpdate();
  if(!motion.matches && "IntersectionObserver" in window){
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(!entry.isIntersecting)return;
      const el=entry.target;observer.unobserve(el);el.classList.add("reveal");
      $$("[data-count]",el).forEach(n=>{
        const target=Number(n.dataset.count), start=performance.now();
        function frame(now){const frac=Math.min(1,(now-start)/650);n.textContent=format(Math.round(target*(1-Math.pow(1-frac,3))),0);if(frac<1)requestAnimationFrame(frame);}
        requestAnimationFrame(frame);
      });
    }),{threshold:.12});
    $$("main>section, .case-page>.metrics").forEach(el=>observer.observe(el));
  }
})();