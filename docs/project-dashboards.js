/* Dashboard figures from anonymous, reproducible aggregate tables. */
(() => {
  "use strict";
  const root = document.querySelector("[data-rrdash]");
  if (!root) return;
  const game = root.dataset.rrdash === "gamedev";
  let data, expanded=false, oldOverflow="", charts=[], heatSelection=null;
  const initial = game ? {month:"all",group:"all",reach:"percent",segment:"conversion",trend:"conversion",interval:"3"} :
    {cohort:"all",region:"all",channel:"all",metric:"roi",dimension:"channel",trend:"revenue",heat:"percent"};
  let state={...initial};
  const en=()=>document.documentElement.lang==="en";
  const tr=(r,e)=>en()?e:r;
  const e=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const fmt=(v,d=0)=>v==null||!Number.isFinite(v)?"—":new Intl.NumberFormat(en()?"en-US":"ru-RU",{maximumFractionDigits:d}).format(v);
  const pct=(n,d)=>d?100*n/d:null;
  const div=(n,d)=>d?n/d:null;
  const f=(v,unit="count")=>v==null||!Number.isFinite(v)?"—":unit==="percent"?fmt(v,2)+"%":unit==="currency"?fmt(v,2)+" ₽":unit==="hours"?fmt(v,2)+tr(" ч"," h"):unit==="decimal"?fmt(v,2):fmt(v);
  const sum=(arr,key)=>arr.reduce((s,r)=>s+(typeof key==="function"?key(r):r[key]),0);
  const unique=(arr)=>[...new Set(arr)].sort();
  const groupLabels={never:["Не начинали","Never started"],unfinished:["Начали, не завершили","Started, not completed"],completed:["Завершили","Completed"]};
  const regionLabels={ekb:["Екатеринбург","Yekaterinburg"],moscow:["Москва","Moscow"],orel:["Орёл","Oryol"],spb:["Санкт-Петербург","St Petersburg"],vladimir:["Владимир","Vladimir"],volgograd:["Волгоград","Volgograd"]};
  const channelLabels={seo:["SEO","SEO"],smm:["SMM","SMM"],cpc_adwords:["CPC AdWords","CPC AdWords"],cpc_direct:["CPC Директ","CPC Direct"]};
  const stageLabels={registration:["Регистрация","Registration"],tutorial_start:["Старт обучения","Tutorial start"],tutorial_finish:["Конец обучения","Tutorial finish"],level_choice:["Выбор уровня","Level choice"],pack_choice:["Выбор пакета","Pack choice"],purchase:["Покупка","Purchase"]};
  const intervalLabels=[["Регистрация → уровень","Registration → level"],["Уровень → пакет","Level → pack"],["Пакет → покупка","Pack → purchase"],["Регистрация → покупка","Registration → purchase"]];
  const label=(map,k)=>map[k]?tr(...map[k]):k;
  const monthLabel=d=>new Intl.DateTimeFormat(en()?"en":"ru",{month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(d+"-01T00:00:00Z"));
  const dateLabel=d=>new Intl.DateTimeFormat(en()?"en-GB":"ru",{day:"2-digit",month:"2-digit",year:"numeric",timeZone:"UTC"}).format(new Date(d+"T00:00:00Z"));
  const weekDiff=(a,b)=>Math.round((Date.parse(a+"T00:00Z")-Date.parse(b+"T00:00Z"))/604800000);
  function opt(id,title,options){
    return '<label>'+e(title)+'<select data-db-field="'+id+'" aria-label="'+e(title)+'">'+options.map(([v,l])=>'<option value="'+e(v)+'"'+(String(state[id])===String(v)?" selected":"")+'>'+e(l)+'</option>').join("")+'</select></label>';
  }
  const all=()=>["all",tr("Все","All")];
  const kpi=(title,val,sub="")=>'<div class="db-kpi"><span class="db-kpi-label">'+e(title)+'</span><strong>'+e(val)+'</strong>'+ (sub?'<small>'+e(sub)+'</small>':"")+'</div>';
  function bars(title,rows,unit,options="",note="",wide=false){
    const id=charts.length;
    charts.push({type:"bars",title,rows,unit,note});
    const nums=rows.map(r=>r.v).filter(Number.isFinite);
    const min=Math.min(0,...nums),max=Math.max(0,...nums),range=max-min||1,zero=100*(-min)/range;
    let html='<article class="db-chart'+(wide?' db-wide':'')+'"><div class="db-chart-header"><h4>'+e(title)+'</h4><button type="button" data-db-export="'+id+'" title="'+e(tr("Скачать график в PNG","Download chart as PNG"))+'">PNG ↓</button></div>'+ (options?'<div class="db-chart-options">'+options+'</div>':'');
    if(!rows.length||!nums.length)html+='<p class="db-empty">'+e(tr("Для этого среза нет данных.","No data for this selection."))+'</p>';
    else{
      html+='<div class="db-bars">'+rows.map(r=>{
        let val=r.v,valid=Number.isFinite(val),w=valid?100*Math.abs(val)/range:0,l=valid&&val<0?zero-w:zero,tooltip=r.label+": "+f(val,unit)+(r.info?" · "+r.info:"");
        return '<div class="db-bar-row" tabindex="0" title="'+e(tooltip)+'" aria-label="'+e(tooltip)+'"><span class="db-bar-label">'+e(r.label)+'</span><div class="db-bar-track" aria-hidden="true"><span class="db-bar-zero" style="left:'+zero+'%"></span><span class="db-bar-fill'+(val<0?' neg':'')+'" style="left:'+l+'%;width:'+w+'%"></span></div><span class="db-val">'+e(f(val,unit))+'</span></div>';
      }).join("")+'</div><div class="db-axis"><span>'+e(f(min,unit))+'</span><span>'+e(f(max,unit))+'</span></div>';
    }
    return html+(note?'<p class="db-note">'+e(note)+'</p>':'')+'</article>';
  }
  function gameContent(){
    const groups=["never","unfinished","completed"],months=unique(data.rows.map(r=>r.month));
    const selected=data.rows.filter(r=>(state.month==="all"||r.month===state.month)&&(state.group==="all"||r.group===state.group));
    const n=sum(selected,"users"),p=sum(selected,"payers"),eligible=sum(selected,"eligible"),ret=sum(selected,"returned");
    const ctrl=opt("month",tr("Месяц регистрации","Registration month"),[all(),...months.map(m=>[m,monthLabel(m)])])+opt("group",tr("Сегмент обучения","Tutorial segment"),[all(),...groups.map(g=>[g,label(groupLabels,g)])]);
    const kpis=kpi(tr("Игроки","Players"),fmt(n))+kpi(tr("Покупатели","Purchasers"),fmt(p))+kpi(tr("Конверсия","Conversion"),f(pct(p,n),"percent"),tr("покупатели / игроки","purchasers / players"))+kpi(tr("Возврат к обучению","Return to tutorial"),f(pct(ret,eligible),"percent"),fmt(ret)+" / "+fmt(eligible)+" "+tr("игроков после выбора уровня","players after level choice"));
    const reachRows=data.stages.map((s,i)=>{const count=sum(selected,r=>r.reach[i]),records=sum(selected,r=>r.records[i]);return {label:label(stageLabels,s),v:state.reach==="percent"?pct(count,n):state.reach==="records"?records:count,info:fmt(count)+" "+tr("игроков","players")+" · "+fmt(records)+" "+tr("событий","events")};});
    const reach=bars(tr("Охват этапов игрового пути","Game journey stage reach"),reachRows,state.reach==="percent"?"percent":"count",opt("reach",tr("Отображение","Display"),[["percent",tr("Доля игроков, %","Players, %")],["users",tr("Уникальные игроки","Unique players")],["records",tr("Записи событий","Event records")]]),tr("Охват событий среди выбранных игроков; это не строгая последовательная воронка.","Event reach among selected players; not a strictly ordered funnel."));
    const groupRows=groups.filter(g=>state.group==="all"||g===state.group).map(g=>{const rows=selected.filter(r=>r.group===g),users=sum(rows,"users"),payers=sum(rows,"payers");return {label:label(groupLabels,g),v:state.segment==="conversion"?pct(payers,users):state.segment==="payers"?payers:users,info:fmt(payers)+" / "+fmt(users)+" "+tr("покупателей / игроков","purchasers / players")};});
    const segment=bars(tr("Сравнение сегментов","Segment comparison"),groupRows,state.segment==="conversion"?"percent":"count",opt("segment",tr("Показатель","Metric"),[["conversion",tr("Конверсия, %","Conversion, %")],["payers",tr("Покупатели","Purchasers")],["players",tr("Игроки","Players")]]),tr("Группы взаимоисключающие, причинная связь не установлена.","Groups are mutually exclusive; no causal effect is established."));
    const trendRows=months.filter(m=>state.month==="all"||m===state.month).map(m=>{const rows=selected.filter(r=>r.month===m),users=sum(rows,"users"),payers=sum(rows,"payers");return{label:monthLabel(m),v:state.trend==="conversion"?pct(payers,users):state.trend==="payers"?payers:users,info:fmt(payers)+" / "+fmt(users)};});
    const trend=bars(tr("Динамика по месяцу регистрации","Registration cohort trends"),trendRows,state.trend==="conversion"?"percent":"count",opt("trend",tr("Показатель","Metric"),[["conversion",tr("Конверсия, %","Conversion, %")],["players",tr("Игроки","Players")],["payers",tr("Покупатели","Purchasers")]]),tr("Игрок относится к месяцу регистрации; дальнейшие события учитываются до конца наблюдения.","Each player is assigned to their registration month; later events are included through the observation period."));
    const intervalRows=groups.filter(g=>g!=="never"&&(state.group==="all"||state.group===g)).map(g=>{const rows=selected.filter(r=>r.group===g),i=Number(state.interval),n=sum(rows,r=>r.intervals[i][1]);return{label:label(groupLabels,g),v:div(sum(rows,r=>r.intervals[i][0]),n),info:fmt(n)+" "+tr("наблюдений","observations")};});
    const time=bars(tr("Среднее время между этапами","Mean time between stages"),intervalRows,"hours",opt("interval",tr("Интервал","Interval"),intervalLabels.map((s,i)=>[String(i),tr(...s)])),tr("Только игроки, начавшие обучение, у которых наблюдались оба события. Среднее взвешено по числу наблюдений.","Only tutorial starters with both events observed. Means are weighted by observation counts."));
    return {ctrl,kpis,body:reach+segment+trend+time,status:tr("Когорта регистраций 2018 года · ","2018 registration cohort · ")+fmt(n)+" "+tr("игроков в срезе","selected players"),source:tr("Два исходных CSV · повторный расчёт по месяцам и сегментам","Two source CSVs · recomputed by month and segment"),foot:tr("Результаты рассчитаны по исходным логам. Данные игроков не выгружаются в этот дашборд.","Calculated from original logs. No player-level records are exported into this dashboard.")};
  }
  const ecoMetrics={
    revenue:{label:["Выручка","Revenue"],unit:"currency",calc:r=>r[3]/100},
    orders:{label:["Заказы","Orders"],unit:"count",calc:r=>r[2]},
    users:{label:["Пользователи","Users"],unit:"count",calc:r=>r[0]},
    conversion:{label:["Конверсия","Conversion"],unit:"percent",calc:r=>pct(r[1],r[0])},
    roi:{label:["ROI","ROI"],unit:"percent",calc:r=>pct(r[3]-r[4]-r[5],r[4]+r[5])},
    romi:{label:["ROMI","ROMI"],unit:"percent",calc:r=>pct(r[3]-r[5],r[5])},
    aov:{label:["Средний чек (AOV)","Average order value"],unit:"currency",calc:r=>div(r[3]/100,r[2])},
    cpo:{label:["Стоимость заказа (CPO)","Cost per order"],unit:"currency",calc:r=>div(r[5]/100,r[2])},
    profit:{label:["Остаток после затрат","Revenue less costs"],unit:"currency",calc:r=>(r[3]-r[4]-r[5])/100}
  };
  function ecoSum(rows){return Array.from({length:6},(_,i)=>sum(rows,r=>r[i+3]));}
  function heatmap(rows,selectedVisit){
    const dates=unique(rows.map(r=>r[3])),unit=state.heat==="percent"?"percent":"count";
    const heat=dates.map(d=>{const subset=rows.filter(r=>r[3]===d),counts=Array.from({length:9},(_,i)=>i<=weekDiff(data.last_week,d)?sum(subset,r=>r[4+i]):null);return {label:dateLabel(d),counts,base:counts[0],date:d,values:counts.map(v=>v==null?null:unit==="percent"?pct(v,counts[0]):v)};}).filter(r=>r.base>0);
    const title=tr("Когортный Retention покупателей","Purchaser cohort retention");const note=tr("Когорты по первой покупке. Неделя 0 = 100%; далее — доля уникальных покупателей когорты, совершивших покупку в эту неделю. «—» — период ещё не наблюдался.","Cohorts by first purchase. Week 0 = 100%; later weeks show the share of unique cohort purchasers who purchased in that week. “—” means not yet observed.");
    let id=charts.length;charts.push({type:"heat",title,heat,unit,note});
    const max=Math.max(1,...heat.flatMap(r=>r.values.filter(v=>v!=null)));
    let out='<article class="db-chart db-wide"><div class="db-chart-header"><h4>'+e(title)+'</h4><button type="button" data-db-export="'+id+'">PNG ↓</button></div><div class="db-chart-options">'+opt("heat",tr("Отображение","Display"),[["percent",tr("Доля покупателей, %","Share of purchasers, %")],["count",tr("Покупатели, чел.","Purchaser count")]])+'</div>';
    if(!heat.length)return out+'<p class="db-empty">'+e(tr("Нет покупателей в выбранном срезе.","No purchasers in this selection."))+'</p></article>';
    if(!heat.some(r=>r.date===heatSelection?.date&&r.values[heatSelection.week]!=null))heatSelection={date:heat[0].date,week:0};
    out+='<div class="db-heat-wrap"><table class="db-heat"><thead><tr><th scope="col">'+e(tr("Первая покупка","First purchase"))+'</th>'+Array.from({length:9},(_,i)=>'<th scope="col">'+e(tr("Нед. ","Wk ")+i)+'</th>').join("")+'</tr></thead><tbody>';
    for(const row of heat){
      out+='<tr><th scope="row">'+e(row.label)+'</th>'+row.values.map((v,i)=>{
        if(v==null)return '<td class="db-na" title="'+e(tr("Нет наблюдения","Not observed"))+'">—</td>';
        const strength=Math.round(85*v/(unit==="percent"?100:max));
        const active=heatSelection.date===row.date&&heatSelection.week===i,info=row.label+" · "+tr("Нед. ","Wk ")+i+": "+fmt(row.counts[i])+" / "+fmt(row.base)+" ("+f(pct(row.counts[i],row.base),"percent")+")";
        return '<td><button type="button" class="'+(strength>67?'db-heat-strong':'')+'" style="--db-heat-strength:'+strength+'%" data-db-heat="'+row.date+'" data-week="'+i+'" aria-pressed="'+active+'" title="'+e(info)+'" aria-label="'+e(info)+'">'+e(f(v,unit))+'</button></td>';
      }).join("")+'</tr>';
    }
    const row=heat.find(r=>r.date===heatSelection.date),w=heatSelection.week;
    return out+'</tbody></table></div><p class="db-heat-insight" aria-live="polite">'+e(row.label+" · "+tr("Неделя ","Week ")+w+" — "+fmt(row.counts[w])+" / "+fmt(row.base)+" "+tr("покупателей","purchasers")+" ("+f(pct(row.counts[w],row.base),"percent")+")")+'</p><p class="db-note">'+e(note)+'</p></article>';
  }
  function ecoContent(){
    const cohorts=unique(data.rows.map(r=>r[0])),channels=unique(data.rows.map(r=>r[1])),regions=unique(data.rows.map(r=>r[2]));
    const predicate=r=>(state.cohort==="all"||r[0]===state.cohort)&&(state.channel==="all"||r[1]===state.channel)&&(state.region==="all"||r[2]===state.region);
    const rows=data.rows.filter(predicate),t=ecoSum(rows);
    const [users,buyers,orders,rev,ops,acq]=t;
    const ctrl=opt("cohort",tr("Когорта первого визита","First-visit cohort"),[all(),...cohorts.map(d=>[d,dateLabel(d)])])+opt("region",tr("Регион","Region"),[all(),...regions.map(g=>[g,label(regionLabels,g)])])+opt("channel",tr("Канал привлечения","Acquisition channel"),[all(),...channels.map(g=>[g,label(channelLabels,g)])]);
    const kpis=kpi(tr("Выручка","Revenue"),f(rev/100,"currency"))+kpi(tr("Заказы","Orders"),fmt(orders),fmt(buyers)+" "+tr("покупателей","purchasers"))+kpi(tr("Конверсия","Conversion"),f(pct(buyers,users),"percent"),fmt(buyers)+" / "+fmt(users))+kpi("ROI",f(ecoMetrics.roi.calc(t),"percent"),tr("с учётом себестоимости и привлечения","including cost of goods and acquisition"))+kpi("ROMI",f(ecoMetrics.romi.calc(t),"percent"),tr("по формуле исходной таблицы","workbook definition"))+kpi("AOV",f(ecoMetrics.aov.calc(t),"currency"))+kpi("CPO",f(ecoMetrics.cpo.calc(t),"currency"))+kpi(tr("Выручка минус затраты","Revenue less costs"),f(ecoMetrics.profit.calc(t),"currency"),tr("не чистая прибыль","not net profit"));
    const metric=ecoMetrics[state.metric],metricOpts=Object.entries(ecoMetrics).map(([k,v])=>[k,tr(...v.label)]);
    const dim=state.dimension==="channel"?1:2,dimLabels=dim===1?channelLabels:regionLabels,dimValues=unique(rows.map(r=>r[dim]));
    const compareRows=dimValues.map(k=>{const vals=ecoSum(rows.filter(r=>r[dim]===k));return{label:label(dimLabels,k),v:metric.calc(vals),info:fmt(vals[0])+" "+tr("пользователей","users")+" · "+fmt(vals[2])+" "+tr("заказов","orders")};}).sort((a,b)=>(b.v??-Infinity)-(a.v??-Infinity));
    const compare=bars(tr("Сравнение каналов и регионов","Channel and region comparison"),compareRows,metric.unit,opt("dimension",tr("Группировка","Group by"),[["channel",tr("Канал","Channel")],["region",tr("Регион","Region")]])+opt("metric",tr("Метрика","Metric"),metricOpts),tr(...metric.label));
    const tm=ecoMetrics[state.trend],trendRows=cohorts.filter(k=>state.cohort==="all"||k===state.cohort).map(k=>{const vals=ecoSum(rows.filter(r=>r[0]===k));return{label:dateLabel(k),v:vals[0]?tm.calc(vals):null,info:fmt(vals[0])+" "+tr("пользователей","users")};});
    const trend=bars(tr("Динамика по когортам","Cohort comparison"),trendRows,tm.unit,opt("trend",tr("Метрика","Metric"),metricOpts),tr("Весь наблюдаемый срок жизни каждой когорты; поздние когорты имеют меньший горизонт наблюдения.","Whole observed lifetime of each cohort; recent cohorts have shorter observation windows."));
    const heat=heatmap(data.heat.filter(predicate));
    return {ctrl,kpis,body:compare+trend+heat,status:fmt(users)+" "+tr("пользователей · ","users · ")+fmt(orders)+" "+tr("заказов в выбранном срезе","orders in selection"),source:tr("Google Sheets · сохранённые вычисленные записи от 17.12.2026","Google Sheets · saved calculated records, 17 Dec 2026"),foot:tr("ROI = (выручка − себестоимость − привлечение) / (себестоимость + привлечение); ROMI = (выручка − привлечение) / привлечение, как в исходной таблице. Это не ROMI на основе маржинальной прибыли. Суммы агрегированы из событий, без идентификаторов пользователей.","ROI = (revenue − cost of goods − acquisition) / (cost of goods + acquisition); ROMI = (revenue − acquisition) / acquisition, as in the original workbook. This is not a contribution-profit-based ROMI. Totals are aggregated from events, without user IDs.")};
  }
  function render(focus){
    if(!data)return;
    charts=[];
    const d=game?gameContent():ecoContent();
    root.innerHTML='<div class="db-head"><div><h3>'+e(game?tr("Дашборд продуктовой аналитики","Product analytics dashboard"):tr("Дашборд маркетинговой аналитики","Marketing analytics dashboard"))+'</h3><p class="db-source">'+e(d.source)+'</p></div><div class="db-toolbar"><button type="button" data-db-expand aria-pressed="'+expanded+'">'+e(expanded?tr("Закрыть ⛶","Exit full screen ⛶"):tr("На весь экран ⛶","Full screen ⛶"))+'</button></div></div><div class="db-controls">'+d.ctrl+'<button type="button" data-db-reset>'+e(tr("Сбросить фильтры","Reset filters"))+'</button></div><p class="db-status" role="status">'+e(d.status)+'</p><div class="db-kpis">'+d.kpis+'</div><div class="db-grid">'+d.body+'</div><div class="db-footer"><span>'+e(d.foot)+'</span><div><a href="../data/'+(game?"gamedev":"ecommerce")+'-dashboard.json" download>'+e(tr("Агрегаты JSON ↓","Aggregates JSON ↓"))+'</a><a href="../data/build-dashboards.py" download>'+e(tr("Код расчёта ↓","Reproduction code ↓"))+'</a></div></div><p class="db-sr-status" role="status" id="db-export-status"></p>';
    if(focus)root.querySelector(focus)?.focus({preventScroll:true});
  }
  function toggleExpand(){
    expanded=!expanded;root.classList.toggle("db-expanded",expanded);
    if(expanded){oldOverflow=document.body.style.overflow;document.body.style.overflow="hidden";root.setAttribute("role","region");}
    else{document.body.style.overflow=oldOverflow;root.removeAttribute("role");}
    render("[data-db-expand]");
  }
  function exportPNG(id){
    const chart=charts[id];if(!chart)return;
    const c=document.createElement("canvas"),w=1400,h=chart.type==="bars"?Math.max(410,180+chart.rows.length*46):250+chart.heat.length*48;
    c.width=w;c.height=h;const ctx=c.getContext("2d");if(!ctx)return;
    ctx.fillStyle="#111b25";ctx.fillRect(0,0,w,h);ctx.fillStyle="#f2f5f8";ctx.font="bold 32px system-ui";ctx.fillText(chart.title,42,52);
    ctx.font="20px system-ui";ctx.fillStyle="#a9bac9";
    const filterText=[...root.querySelectorAll(".db-controls select")].map(s=>s.selectedOptions[0].textContent).join(" · ");
    ctx.fillText(filterText,42,88,1316);ctx.font="19px system-ui";ctx.fillText(game?"GameDev Product Analytics":"E-commerce Unit Economics",42,120);
    const accent=game?"#70a9e8":"#79c5a1";
    if(chart.type==="bars"){
      const nums=chart.rows.map(r=>r.v).filter(Number.isFinite),min=Math.min(0,...nums),max=Math.max(0,...nums),range=max-min||1,span=770,offset=350,zero=offset+(-min)/range*span;
      chart.rows.forEach((r,i)=>{
        const y=151+i*46;ctx.fillStyle="#e9eef5";ctx.font="21px system-ui";ctx.fillText(r.label,42,y+24,290);ctx.fillStyle="#283947";ctx.fillRect(offset,y+7,span,23);ctx.fillStyle="#657888";ctx.fillRect(zero,y+6,1,25);
        if(Number.isFinite(r.v)){ctx.fillStyle=r.v<0?"#db8d8d":accent;let l=r.v<0?zero+r.v/range*span:zero;ctx.fillRect(l,y+7,Math.abs(r.v)/range*span,23);}
        ctx.fillStyle="#f2f5f8";ctx.textAlign="right";ctx.fillText(f(r.v,chart.unit),1358,y+24);ctx.textAlign="left";
      });
    }else{
      const width=124,start=225,max=Math.max(1,...chart.heat.flatMap(r=>r.values.filter(v=>v!=null)));
      ctx.font="19px system-ui";ctx.fillStyle="#a9bac9";for(let i=0;i<9;i++)ctx.fillText(tr("Нед. ","Wk ")+i,start+i*width+6,160);
      chart.heat.forEach((row,i)=>{let y=175+i*48;ctx.fillStyle="#f2f5f8";ctx.fillText(row.label,42,y+30);row.values.forEach((val,j)=>{let x=start+j*width;const severity=val==null?0:Math.min(.9,.85*val/(chart.unit==="percent"?100:max));ctx.fillStyle="#263847";ctx.fillRect(x,y,width-5,43);ctx.globalAlpha=severity;ctx.fillStyle=accent;ctx.fillRect(x,y,width-5,43);ctx.globalAlpha=1;ctx.fillStyle=severity>.65?"#102018":"#f2f5f8";ctx.textAlign="center";ctx.fillText(f(val,chart.unit),x+(width-5)/2,y+28);ctx.textAlign="left";});});
    }
    ctx.fillStyle="#a9bac9";ctx.font="17px system-ui";ctx.fillText("Ruslan Razudalov · Data Analytics",42,h-20);
    const a=document.createElement("a");a.href=c.toDataURL("image/png");a.download=(game?"gamedev":"ecommerce")+"-chart-"+(id+1)+".png";a.click();
    root.querySelector("#db-export-status").textContent=tr("PNG подготовлен.","PNG prepared.");
  }
  root.addEventListener("change",ev=>{const field=ev.target.dataset.dbField;if(!field)return;state[field]=ev.target.value;if(ev.target.closest(".db-controls"))heatSelection=null;render('[data-db-field="'+field+'"]');});
  root.addEventListener("click",ev=>{
    const b=ev.target.closest("button");if(!b)return;
    if(b.hasAttribute("data-db-reset")){state={...initial};heatSelection=null;render("[data-db-reset]");}
    else if(b.hasAttribute("data-db-expand"))toggleExpand();
    else if(b.hasAttribute("data-db-export"))exportPNG(Number(b.dataset.dbExport));
    else if(b.hasAttribute("data-db-heat")){heatSelection={date:b.dataset.dbHeat,week:Number(b.dataset.week)};render('[data-db-heat="'+heatSelection.date+'"][data-week="'+heatSelection.week+'"]');}
  });
  document.addEventListener("keydown",ev=>{if(expanded&&ev.key==="Escape")toggleExpand();});
  new MutationObserver(()=>{render();}).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  fetch("../data/"+(game?"gamedev":"ecommerce")+"-dashboard.json").then(res=>{if(!res.ok)throw Error(res.status);return res.json()}).then(obj=>{data=obj;render()}).catch(()=>{root.innerHTML='<p class="db-warning">'+e(tr("Не удалось загрузить агрегаты. Обновите страницу или откройте исходные материалы ниже.","Could not load aggregates. Refresh or open the source materials below."))+'</p>';});
})();
