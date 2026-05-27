(function(){
  'use strict';
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const safeCall=(fn,fallback)=>{try{return fn()}catch(e){return fallback}};
  let toastTimer=null;

  function toast(msg){
    let el=$('#upgrade-toast');
    if(!el){el=document.createElement('div');el.id='upgrade-toast';el.className='toast-upgrade';document.body.appendChild(el)}
    el.textContent=msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>el.classList.remove('show'),1800);
  }
  window.ecoToast=toast;

  function percent(n,d){return d?Math.round(n*100/d):0}
  function refreshDashboard(){
    const start=$('#start-screen');
    if(!start)return;
    let dash=$('#upgrade-dashboard');
    const total=safeCall(()=>database.length,0)||0;
    const solved=safeCall(()=>getSolved().filter(id=>database.some(q=>getQuestionId(q)===id)).length,0)||0;
    const mistakes=safeCall(()=>getMistakes().filter(id=>database.some(q=>getQuestionId(q)===id)).length,0)||0;
    const fav=safeCall(()=>getFavorites().length,0)||0;
    const hist=safeCall(()=>getHistory().length,0)||0;
    if(!dash){
      dash=document.createElement('div');
      dash.id='upgrade-dashboard';
      dash.className='upgrade-dashboard';
      const resume=$('#resume-card');
      const progress=$('.progress-card',start);
      if(progress) progress.insertAdjacentElement('afterend',dash);
      else if(resume) resume.insertAdjacentElement('afterend',dash);
      else start.prepend(dash);
    }
    dash.innerHTML=`
      <div class="upgrade-stat"><b>${solved}/${total}</b><span>прогресс</span></div>
      <div class="upgrade-stat"><b>${percent(solved,total)}%</b><span>изучено</span></div>
      <div class="upgrade-stat"><b>${mistakes}</b><span>ошибок</span></div>
      <div class="upgrade-stat"><b>${fav}</b><span>избранных</span></div>`;

    let coach=$('#upgrade-coach');
    if(!coach){coach=document.createElement('div');coach.id='upgrade-coach';coach.className='upgrade-coach';dash.insertAdjacentElement('afterend',coach)}
    const best=safeCall(()=>getHistory().reduce((m,h)=>Math.max(m,Number(h.percent)||0),0),0)||0;
    coach.textContent= mistakes>0
      ? `Совет: сначала повтори ${mistakes} ошибочных вопрос(ов), потом запускай обычный тест. Лучший результат: ${best}%.`
      : hist>0 ? `Ошибок сейчас нет. Можно проходить новый раунд или повторить избранные. Лучший результат: ${best}%.` : 'Начни первый тест — после него здесь появятся ошибки, история и рекомендации.';

    let quick=$('#upgrade-quick');
    if(!quick){quick=document.createElement('div');quick.id='upgrade-quick';quick.className='upgrade-quick';coach.insertAdjacentElement('afterend',quick)}
    quick.innerHTML=`
      <button class="btn btn-purple" onclick="ecoQuickStart('mistakes')">❗ Тренировать ошибки</button>
      <button class="btn btn-cyan" onclick="ecoQuickStart('favorites')">⭐ Тест по избранным</button>`;
  }

  window.ecoQuickStart=function(type){
    const select=$('#count-select');
    if(!select)return;
    select.value=type;
    const custom=$('#count-custom'); if(custom) custom.value='';
    const rangeFrom=$('#range-from'), rangeTo=$('#range-to');
    if(rangeFrom)rangeFrom.value=''; if(rangeTo)rangeTo.value='';
    setRunMode('normal');
    setOrderMode('random');
    guardedStart();
  };

  function addDrawerExtras(){
    const list=$('.drawer-list');
    if(!list || $('#upgrade-drawer-extra'))return;
    const wrap=document.createElement('div');
    wrap.id='upgrade-drawer-extra';
    wrap.style.display='grid';
    wrap.style.gap='9px';
    wrap.innerHTML=`
      <button class="drawer-item" onclick="closeDrawer();ecoQuickStart('mistakes')">🎯 Быстрый тест по ошибкам</button>
      <button class="drawer-item" onclick="closeDrawer();ecoResetFilters()">🧹 Сбросить настройки теста</button>`;
    list.appendChild(wrap);
  }

  window.ecoResetFilters=function(){
    safeCall(()=>setRunMode('normal'));
    safeCall(()=>setOrderMode('random'));
    const ids=['time-custom','count-custom','range-from','range-to'];
    ids.forEach(id=>{const el=$('#'+id); if(el)el.value=''});
    const ts=$('#time-select'), cs=$('#count-select');
    if(ts)ts.value='30';
    if(cs)cs.value='all';
    safeCall(()=>onTimeSelectChange());
    toast('Настройки теста сброшены');
  };

  function renderQuestionMap(){
    const qIndex=$('#q-index');
    if(!qIndex || !safeCall(()=>sessionQuestions.length,0))return;
    let map=$('#q-map');
    if(!map){map=document.createElement('div');map.id='q-map';map.className='q-map';qIndex.insertAdjacentElement('afterend',map)}
    const total=safeCall(()=>sessionQuestions.length,0)||0;
    map.innerHTML='';
    for(let i=0;i<total;i++){
      const b=document.createElement('button');
      b.type='button';
      b.className='q-dot'+(i===currentIdx?' current':'')+(confirmed[i]?' done':'')+(!confirmed[i]&&userAnswers[i]!==null?' wrongish':'');
      b.textContent=i+1;
      b.title='Перейти к вопросу '+(i+1);
      b.onclick=()=>{currentIdx=i;saveActiveSession();renderQuestion();};
      map.appendChild(b);
    }
  }

  function enhanceSearchHead(){
    const head=$('.sticky-list-head');
    if(!head || $('#search-tools'))return;
    const tools=document.createElement('div');
    tools.id='search-tools';tools.className='search-tools';
    tools.innerHTML='<div id="search-counter" class="search-counter">Готово</div><button type="button" class="clear-search" onclick="ecoClearSearch()">Очистить</button>';
    const toggle=$('#study-options-row');
    if(toggle)toggle.insertAdjacentElement('afterend',tools); else head.appendChild(tools);
  }
  window.ecoClearSearch=function(){const s=$('#search-box'); if(s){s.value=''; filterList(); s.focus();}};
  function updateSearchCounter(n){const c=$('#search-counter'); if(c)c.textContent=typeof n==='number'?`Найдено: ${n}`:'Готово';}

  function addScrollTop(){
    if($('#scroll-top-upgrade'))return;
    const b=document.createElement('button');
    b.id='scroll-top-upgrade';b.className='scroll-top-upgrade';b.type='button';b.textContent='↑';
    b.onclick=()=>window.scrollTo({top:0,behavior:'smooth'});
    document.body.appendChild(b);
    window.addEventListener('scroll',()=>b.classList.toggle('show',window.scrollY>450),{passive:true});
  }

  function bindHotkeys(){
    if(window.__ecoHotkeys)return; window.__ecoHotkeys=true;
    document.addEventListener('keydown',e=>{
      const tag=(e.target&&e.target.tagName||'').toLowerCase();
      if(['input','textarea','select'].includes(tag))return;
      if(!$('#test-screen') || $('#test-screen').classList.contains('hidden'))return;
      if(e.key>='1'&&e.key<='9'){
        const idx=Number(e.key)-1;
        const opts=$$('#options .option');
        if(opts[idx]){opts[idx].click();toast('Выбран вариант '+e.key)}
      }else if(e.key==='Enter'){
        const btn=$('#accept-btn'); if(btn && !btn.classList.contains('hidden'))btn.click();
      }else if(e.key==='ArrowRight'){
        const btn=$('#next-btn'); if(btn && !btn.classList.contains('hidden'))btn.click();
      }else if(e.key==='ArrowLeft'){
        const btn=$('#prev-btn'); if(btn && !btn.classList.contains('hidden'))btn.click();
      }
    });
  }

  function monkeyPatch(){
    if(window.__ecoPatched)return; window.__ecoPatched=true;
    const oldRender=renderQuestion;
    renderQuestion=function(){oldRender.apply(this,arguments);renderQuestionMap();};
    const oldUpdate=updateProgressUI;
    updateProgressUI=function(){oldUpdate.apply(this,arguments);refreshDashboard();};
    const oldShowList=showListScreen;
    showListScreen=function(title,data,withSearch){oldShowList.apply(this,arguments);enhanceSearchHead();updateSearchCounter(Array.isArray(data)?data.length:0);};
    const oldRenderList=renderDataList;
    renderDataList=function(data){oldRenderList.apply(this,arguments);enhanceSearchHead();updateSearchCounter(Array.isArray(data)?data.length:0);};
    const oldCopyCard=copyCard;
    copyCard=function(){oldCopyCard.apply(this,arguments);toast('Номер карты скопирован');};
    const oldCopyUser=copyUserId;
    copyUserId=function(){oldCopyUser.apply(this,arguments);toast('Telegram ID скопирован');};
  }

  function boot(){
    safeCall(monkeyPatch);
    addDrawerExtras();
    addScrollTop();
    bindHotkeys();
    refreshDashboard();
    setTimeout(refreshDashboard,800);
    setTimeout(refreshDashboard,1800);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot); else boot();
})();
