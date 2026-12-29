(() => {
  "use strict";
  if (!document.body.hasAttribute("data-study-shell")) return;
  const locales = ["ko","en","ru"];
  const strings = {
    resume:["이어서 학습","Continue learning","Продолжить занятие"],
    retry:["표현을 다시 확인해 보세요. 복습 목록에도 담았습니다.","Look at the expression and try again. It is in your review list.","Проверьте выражение и попробуйте ещё раз. Оно добавлено для повторения."],
    choose:["먼저 상황에 맞는 답을 골라 주세요.","Choose the answer that fits the scene first.","Сначала выберите подходящий ответ."],
    correct:["맞았습니다. 표현을 직접 입력해 보세요.","Correct. Now type the expression.","Верно. Теперь напечатайте выражение."],
    wrong:["해설을 읽고 다시 골라 보세요.","Read the hint and try again.","Прочитайте подсказку и выберите ещё раз."],
    complete:["연습을 마쳤습니다.","Practice complete.","Упражнение пройдено."],
    saved:["복습 목록에 저장했습니다.","Saved for review.","Сохранено для повторения."],
    remove:["목록에서 삭제","Remove","Убрать"],
    unsaved:["이 브라우저에서는 진행 기록을 저장할 수 없습니다.","This browser cannot save your progress.","Этот браузер не может сохранить результат."]
  };
  function language() {
    const ui = document.documentElement.lang.split("-")[0];
    return locales.includes(ui) ? ui : "ko";
  }
  function label(key) { return strings[key][locales.indexOf(language())]; }
  function validPath(raw) {
    if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return false;
    try {
      const url = new URL(raw, location.origin);
      return url.origin === location.origin && /^\/(?:contents|study|culture\/(?:literature|activities)|travel\/dialogues\/[^/]+)\//.test(url.pathname);
    } catch (_) {return false;}
  }
  const storageKey = "mirtype.study.journal.v1";
  function journal() {
    try {
      const raw = JSON.parse(localStorage.getItem(storageKey) || "{}");
      const entries = key => (Array.isArray(raw[key]) ? raw[key] : []).filter(i => i && validPath(i.path) && typeof i.title === "string");
      return { recent:entries("recent"), review:entries("review"), books:entries("books") };
    } catch (_) { return {recent:[], review:[], books:[]}; }
  }
  function save(record) {
    try {localStorage.setItem(storageKey, JSON.stringify(record));return true;} catch (_) {return false;}
  }
  function remember(key, item) {
    const record = journal();
    const sameItem = entry => entry.key === item.key && (key !== "recent" || entry.language === item.language);
    const previous = record[key].find(sameItem);
    record[key] = [{...previous,...item},...record[key].filter(entry => !sameItem(entry))].slice(0, key === "recent" ? 30 : 150);
    return save(record);
  }
  function textOf(item) {return item.names?.[language()] || item.title;}
  function render() {
    const data = journal();
    const resume = document.querySelector("[data-study-resume]");
    const activity = document.documentElement.dataset.activityLanguage || "ko";
    if (resume) {
      const path = new RegExp(resume.dataset.studyResume);
      const latest = data.recent.find(item => item.language === activity && path.test(item.path));
      resume.hidden = !latest;
      if (latest) {
        resume.href = latest.path;
        resume.querySelector("span").textContent = label("resume")+" · "+textOf(latest);
      }
    }
    document.querySelectorAll("[data-home-update-list] [data-content-ko]").forEach(node => {
      node.textContent = node.getAttribute("data-content-"+language());
    });
    document.querySelectorAll("[data-study-list]").forEach(list => {
      const kind=list.dataset.studyList;
      list.replaceChildren();
      document.querySelector('[data-study-empty="'+kind+'"]').hidden=!!data[kind].length;
      data[kind].forEach(item => {
        const li=document.createElement("li"), link=document.createElement("a");
        link.href=item.path;
        link.textContent=textOf(item);
        li.append(link);
        if (kind==="review" || kind==="books") {
          const button=document.createElement("button");
          button.type="button";button.textContent=label("remove");
          button.addEventListener("click",() => {
            const current=journal();current[kind]=current[kind].filter(v=>v.key!==item.key);
            save(current);render();
          });
          li.append(button);
        }
        list.append(li);
      });
    });
  }
  function namesOf(node) {
    const entry=node?.querySelector("[data-content-ko]");
    return entry ? Object.fromEntries(locales.map(lang=>[lang,entry.getAttribute("data-content-"+lang)])) : undefined;
  }
  const dialoguePage = document.querySelector("[data-travel-dialogues]");
  const dialogue = dialoguePage?.querySelector("[data-dialogue-id]");
  if (dialogue) dialoguePage.addEventListener("mirtype:dialogueplaying", ({detail}) => {
    const {language, anchor} = detail;
    const version = dialogue.getAttribute("data-dialogue-version-" + language);
    if (!locales.includes(language) || !version || !dialogue.contains(document.getElementById(anchor))) return;
    const title = dialoguePage.querySelector('.dialogue-heading h1 [lang="' + language + '"]')?.textContent.trim();
    if (!title) return;
    const url = new URL(location.href);
    url.searchParams.set("lang", language);
    url.hash = anchor;
    remember("recent", {language, key:url.pathname+"?lang="+language, title, dialogueVersion:version,
      path:url.pathname+url.search+url.hash});
  });

  const exercise=document.querySelector("[data-study-item]");
  const reading=document.querySelector("#library-title, #comic-episode-title");
  const here=location.pathname+location.search;
  if (exercise) {
    const heading=exercise.querySelector("h1");
    const phrase=exercise.querySelector("[data-study-target]").textContent.trim();
    const item={language:exercise.dataset.studyLang,key:exercise.dataset.studyItem,path:here,title:heading.textContent,names:namesOf(heading)};
    const reviewItem={...item,title:phrase,names:undefined};
    remember("recent",item);
    const status=exercise.querySelector("[data-study-status]");
    let message="";
    function say(key) {message=key;status.textContent=label(key);}
    const options=[...exercise.querySelectorAll("[data-choice]")];
    let understood=!options.length;
    options.forEach(button=>button.addEventListener("click",()=>{
      understood=button.dataset.choice==="correct";
      options.forEach(v=>v.setAttribute("aria-pressed",String(v===button)));
      exercise.querySelector("[data-study-hint]").hidden=false;
      if (!understood) remember("review",reviewItem);
      say(understood ? "correct" : "wrong");
    }));
    exercise.querySelector("[data-study-save]").addEventListener("click",()=>say(remember("review",reviewItem) ? "saved" : "unsaved"));
    const normalize=s=>s.normalize("NFC").trim().replace(/\s+/gu," ").replace(/[’‘]/g,"'").replace(/[“”]/g,'"');
    exercise.querySelector("form").addEventListener("submit",event=>{
      event.preventDefault();
      if (!understood) {say("choose");options[0]?.focus();return;}
      const input=exercise.querySelector("textarea");
      if (normalize(input.value)!==normalize(phrase)) {
        say(remember("review",reviewItem) ? "retry" : "unsaved");input.focus();return;
      }
      const ok=remember("recent",{...item,completedAt:new Date().toISOString()});
      say(ok ? "complete" : "unsaved");
    });
    exercise.querySelectorAll("[data-study-control]").forEach(control=>{control.disabled=false;});
    window.addEventListener("mirtype:languagechange",()=>{if(message)say(message);});
  } else if (reading && validPath(here) && (document.querySelector(".library-step") || reading.id==="comic-episode-title")) {
    const edition = document.querySelector(".reading-edition");
    const comic = document.querySelector(".comic-reader[lang]");
    function readingItem(hash = location.hash) {
      const contentLanguage = comic?.lang || edition?.lang || edition?.dataset.original ||
        location.pathname.match(/^\/contents\/(ko|en|ru)\//)?.[1] || location.pathname.match(/\/(ko|en|ru)\/$/)?.[1];
      // Preference-following comic pages can switch the visible edition
      // without navigating. The reader already links to that exact edition.
      const pathname = comic?.querySelector('.comic-options a[aria-current="page"]')?.pathname || location.pathname;
      let path = pathname + location.search;
      try {
        if (hash && document.getElementById(decodeURIComponent(hash.slice(1)))) path += hash;
      } catch (_) {}
      return {language:contentLanguage,key:pathname,title:reading.textContent.trim(),names:namesOf(reading),path};
    }
    let recorded;
    const recordReading = () => {
      const item = readingItem();
      if (recorded !== item.path && remember("recent",item)) recorded = item.path;
    };
    recordReading();
    window.addEventListener("hashchange",recordReading);
    if (comic) new MutationObserver(recordReading).observe(comic, {attributes:true, attributeFilter:["lang"]});
    const bookmark=document.querySelector("[data-study-bookmark]");
    const note=document.querySelector("[data-study-bookmark-status]");
    if (bookmark) bookmark.addEventListener("click",()=>{
      const ok=remember("books",readingItem());
      if (note) note.textContent=ok ? ({ko:"저장한 자료에 담았습니다.",en:"Added to saved reading.",ru:"Добавлено в сохранённые материалы."})[language()] : label("unsaved");
    });
    if (bookmark) bookmark.disabled=false;
    document.querySelectorAll(".study-passage-link").forEach(link=>link.addEventListener("click",()=>{
      const anchor=link.closest(".reading-pair")?.id;
      if (anchor) remember("recent",readingItem("#"+anchor));
    }));
  }
  const passageLinks = document.querySelectorAll("[data-passage-languages]");
  function updatePassages() {
    const activity = document.documentElement.dataset.activityLanguage || "ko";
    const names = {ko:["한국어", "Korean", "корейском"],en:["영어","English","английском"],ru:["러시아어","Russian","русском"]};
    for (const link of passageLinks) {
      const url = new URL(link.href);
      const available = link.dataset.passageLanguages.split(" ").includes(activity);
      const span = link.querySelector("span");
      if (available) {
        url.searchParams.set("practice", activity);
        const name = names[activity];
        Object.assign(span.dataset, {contentKo:name[0]+"로 이 구절 입력", contentEn:"Type this passage in "+name[1], contentRu:"Напечатать отрывок на "+name[2]});
      } else {
        url.searchParams.delete("practice");
        Object.assign(span.dataset, {contentKo:"원문 구절 입력", contentEn:"Type the original passage", contentRu:"Напечатать отрывок в оригинале"});
      }
      link.href = url.pathname + url.search;
      span.textContent = span.getAttribute("data-content-"+language());
    }
  }
  const root = document.documentElement;
  new MutationObserver(() => {render();updatePassages();}).observe(root, {attributes:true, attributeFilter:["data-activity-language","lang"]});
  updatePassages();
  render();
  const updates = document.querySelector("[data-home-updates]");
  const updateError = document.querySelector("[data-home-updates-error]");
  let updating = false;
  async function loadUpdates() {
    if (!updates || updating) return;
    updating = true;
    try {
      const response = await fetch("/learning-updates/", {signal:AbortSignal.timeout(3000), cache:"no-store"});
      if (!response.ok) throw new Error("Learning updates unavailable");
      const doc = new DOMParser().parseFromString(await response.text(), "text/html");
      const list = doc.querySelector("[data-home-update-list]");
      if (!list) throw new Error("Learning updates unavailable");
      for (const menu of list.querySelectorAll("details")) {
        const card = menu.parentElement;
        card.onpointerenter = event => {
          if (event.pointerType === "mouse") menu.open = true;
        };
        card.onpointerleave = event => {
          if (event.pointerType === "mouse" && !menu.contains(document.activeElement)) menu.open = false;
        };
        menu.onkeydown = event => {
          if (event.key !== "Escape" || !menu.open) return;
          menu.querySelector("summary").focus();
          menu.open = false;
        };
      }
      updates.replaceChildren(list);
      updateError.hidden = true;
      render();
    } catch (_) {
      updates.replaceChildren();
      updateError.hidden = false;
    } finally {
      updating = false;
    }
  }
  window.addEventListener("pageshow",event=>{
    render();
    if (event.persisted) {
      updates?.replaceChildren();
      void loadUpdates();
    }
  });
  if (updates) requestAnimationFrame(() => requestAnimationFrame(loadUpdates));
  window.addEventListener("storage",event=>{if(event.key===storageKey)render();});
  window.addEventListener("mirtype:languagechange",render);
})();
