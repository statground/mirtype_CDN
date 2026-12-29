(() => {
  const home = document.getElementById("study-home");
  if (!home) return;
  const root = document.documentElement;
  const languages = ["ko", "en", "ru"];
  const journalKey = "mirtype.study.journal.v1";
  const ui = () => languages.includes(root.lang.split("-")[0]) ? root.lang.split("-")[0] : "ko";
  const activity = () => languages.includes(root.dataset.activityLanguage) ? root.dataset.activityLanguage : "ko";
  function translate(node) {
    node.textContent = node.getAttribute("data-content-" + ui()) || node.dataset.contentKo;
  }
  function localURL(raw, base = location.origin) {
    if (typeof raw !== "string" || !raw.trim()) return null;
    try {
      const url = new URL(raw, base);
      return url.origin === location.origin ? url : null;
    } catch (_) { return null; }
  }
  function assetURL(raw, base) {
    if (!raw) return "";
    const sameOrigin = localURL(raw, base);
    if (sameOrigin) return sameOrigin.href;
    return /^https:\/\/cdn\.jsdelivr\.net\/gh\/statground\/mirtype_CDN@[a-f0-9]{40}\//.test(raw) ? raw : "";
  }
  function element(tag, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }
  function topicIcon(topic) {
    const ns = "http://www.w3.org/2000/svg";
    const icon = document.createElementNS(ns, "svg");
    icon.setAttribute("viewBox", "0 0 48 48");
    icon.setAttribute("aria-hidden", "true");
    const symbol = document.createElementNS(ns, "use");
    symbol.setAttribute("href", "#home-art-" + topic);
    icon.append(symbol);
    return icon;
  }
  function putImage(picture, raw, alt, base = location.origin) {
    picture.hidden = true;
    picture.removeAttribute("src");
    picture.alt = alt || "";
    const src = assetURL(raw, base);
    if (!src) return;
    const container = picture.parentElement;
    container.removeAttribute("data-home-image-ready");
    picture.onload = () => container.setAttribute("data-home-image-ready", "");
    picture.onerror = () => { picture.hidden = true; container.removeAttribute("data-home-image-ready"); };
    picture.src = src;
    picture.hidden = false;
  }

  const nav = home.querySelector("[data-home-story-tabs]");
  const tabs = [...nav.querySelectorAll("[data-home-topic]")];
  const byTopic = new Map(tabs.map(tab => [tab.dataset.homeTopic, tab]));
  const browse = home.querySelector("[data-home-current-browse]");
  const panel = home.querySelector("[data-home-updates-panel]");
  const results = home.querySelector("[data-home-story-results]");
  const skeleton = home.querySelector("[data-home-card-skeleton]");
  const loading = home.querySelector("[data-home-story-loading]");
  const empty = home.querySelector("[data-home-story-empty]");
  const error = home.querySelector("[data-home-story-error]");
  const storyCache = new Map();
  let selected = "all", storiesRequest, storiesTimer, displayed = "";
  let initial = window.mirtypeHomeBoot?.initial;
  if (window.mirtypeHomeBoot) delete window.mirtypeHomeBoot.initial;
  const topicFromURL = () => {
    const topic = new URL(location.href).searchParams.get("topic");
    return byTopic.has(topic) ? topic : "all";
  };
  function labels() {
    nav.setAttribute("aria-label", {ko:"분야별 읽을거리", en:"Stories by topic", ru:"Истории по темам"}[ui()]);
    const tab = byTopic.get(selected);
    const label = tab.querySelector("[data-home-browse-label] [data-content-ko]");
    const text = browse.querySelector("[data-home-browse-text]");
    for (const name of languages) text.setAttribute("data-content-" + name, label.getAttribute("data-content-" + name));
    translate(text);
    const url = new URL(tab.dataset.homeBrowse, location.origin);
    if (selected === "all") url.pathname += activity() + "/";
    if (selected === "culture" || selected === "literature") url.pathname += activity() + "/";
    if (selected === "grammar") url.searchParams.set("lang", activity());
    browse.href = url.pathname + url.search;
    results?.querySelectorAll("[data-content-ko]").forEach(translate);
  }
  function storyCards(data) {
    if (!Array.isArray(data) || data.length > 6) throw new Error("invalid story list");
    const list = element("ul", "home-update-list");
    for (const card of data) {
      const url = localURL(card.URL);
      const tab = byTopic.get(card.Topic);
      if (!url || !tab || typeof card.Title !== "string" || !card.Title.trim() ||
          (selected !== "all" && card.Topic !== selected)) throw new Error("invalid story");
      const item = element("li", "home-resource-card");
      const link = element("a", "home-resource");
      link.href = url.pathname + url.search + url.hash;
      const media = element("span", "home-card-media");
      media.append(topicIcon(tab.dataset.homeIcon));
      const art = element("img");
      art.width = 300;
      art.height = 200;
      art.loading = "lazy";
      art.decoding = "async";
      media.append(art);
      putImage(art, card.Image, card.Alt);
      const category = element("small");
      category.append(tab.querySelector(":scope > [data-content-ko]").cloneNode(true));
      translate(category.firstElementChild);
      const title = element("span", "home-resource-title");
      title.lang = activity();
      title.textContent = card.Title;
      link.append(media, category, title);
      item.append(link);
      list.append(item);
    }
    return list;
  }
  const returnKey = "mirtype.home.story-return";
  let restoreScroll = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  function restoreStoryPosition() {
    if (!restoreScroll) return;
    restoreScroll = false;
    try {
      const saved = JSON.parse(sessionStorage.getItem(returnKey) || "null");
      if (saved?.url === location.pathname + location.search && saved.language === activity()) {
        window.scrollTo({top:saved.y, behavior:"instant"});
        sessionStorage.removeItem(returnKey);
      }
    } catch (_) {}
  }
  async function loadStories() {
    clearTimeout(storiesTimer);
    storiesRequest?.abort();
    const lang = activity();
    const key = selected + ":" + lang;
    const startup = initial?.key === key ? initial : null;
    if (!startup) initial?.controller.abort();
    initial = null;
    const controller = startup?.controller || new AbortController();
    storiesRequest = controller;
    if (displayed !== key) results.replaceChildren();
    const first = !results.firstElementChild;
    skeleton.hidden = !first;
    loading.hidden = !first;
    empty.hidden = true;
    error.hidden = true;
    panel.setAttribute("aria-busy", "true");
    try {
      const query = new URLSearchParams({topic:selected, lang});
      const previous = storyCache.get(key);
      const response = startup ? await startup.response : await fetch("/learning-updates/stories.json?" + query, {
        cache:previous ? "no-store" : "no-cache", redirect:"error",
        headers:previous ? {"If-None-Match":previous.tag} : {},
        signal:AbortSignal.any([controller.signal, AbortSignal.timeout(4500)])
      });
      if (!response) throw new Error("publication unavailable");
      const generation = response.headers.get("X-MirType-Content-Generation") || "";
      if (!/^[a-f0-9]{64}$/.test(generation)) throw new Error("publication unavailable");
      const cached = response.status === 304 && previous?.generation === generation;
      if (!cached && !response.ok) throw new Error("publication unavailable");
      const cards = cached ? previous.cards : await response.json();
      if (controller.signal.aborted || storiesRequest !== controller) return;
      if (cached && displayed === key) {
        empty.hidden = !!results.firstElementChild;
        return;
      }
      const list = storyCards(cards);
      const tag = response.headers.get("ETag");
      if (tag) storyCache.set(key, {generation, tag, cards});
      results.replaceChildren(...(list.childElementCount ? [list] : []));
      displayed = key;
      empty.hidden = list.childElementCount > 0;
    } catch (_) {
      if (controller.signal.aborted || storiesRequest !== controller) return;
      storyCache.delete(key);
      displayed = "";
      results.replaceChildren();
      error.hidden = false;
    } finally {
      if (storiesRequest === controller) {
        panel.setAttribute("aria-busy", "false");
        skeleton.hidden = true;
        loading.hidden = true;
        storiesRequest = null;
        if (displayed === key) restoreStoryPosition();
        if (!document.hidden) storiesTimer = setTimeout(loadStories, displayed ? 60000 : 15000);
      }
    }
  }
  function selectTopic(topic, keepURL, fetchCards = true) {
    selected = topic;
    for (const tab of tabs) {
      const current = tab.dataset.homeTopic === topic;
      tab.setAttribute("aria-selected", String(current));
      tab.tabIndex = current ? 0 : -1;
    }
    panel.setAttribute("aria-labelledby", byTopic.get(topic).id);
    if (keepURL) {
      const url = new URL(location.href);
      if (topic === "all") url.searchParams.delete("topic");
      else url.searchParams.set("topic", topic);
      history.replaceState(history.state, "", url);
    }
    labels();
    if (fetchCards) void loadStories();
  }
  if (panel) {
    nav.setAttribute("role", "tablist");
    panel.setAttribute("role", "tabpanel");
    panel.tabIndex = 0;
    for (const tab of tabs) {
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", panel.id);
      tab.removeAttribute("aria-current");
      tab.addEventListener("click", event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        selectTopic(tab.dataset.homeTopic, true);
      });
      tab.addEventListener("keydown", event => {
        const index = tabs.indexOf(tab);
        const move = {ArrowLeft:index-1, ArrowRight:index+1, ArrowUp:index-3, ArrowDown:index+3, Home:0, End:tabs.length-1, " ":index};
        if (!Object.hasOwn(move, event.key)) return;
        event.preventDefault();
        const next = tabs[(move[event.key] + tabs.length) % tabs.length];
        next.focus();
        selectTopic(next.dataset.homeTopic, true);
      });
    }
    results.addEventListener("click", event => {
      if (!event.target.closest(".home-resource")) return;
      try {
        sessionStorage.setItem(returnKey, JSON.stringify({url:location.pathname + location.search, language:activity(), y:scrollY}));
      } catch (_) {}
    });
    home.querySelector("[data-home-story-retry]").addEventListener("click", () => void loadStories());
    addEventListener("popstate", () => selectTopic(topicFromURL(), false));
    addEventListener("online", () => void loadStories());
    selectTopic(topicFromURL(), false, false);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!storiesRequest && !displayed) void loadStories();
    }));
  }

  let nearResume = false;
  function loadResumeAsset() {
    if (!nearResume) return;
    try {
      const journal = JSON.parse(localStorage.getItem(journalKey) || "{}");
      if (Array.isArray(journal.recent) && journal.recent.length) window.mirtypeHomeBoot?.loadResume();
    } catch (_) {}
  }
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(item => item.isIntersecting)) return;
      observer.disconnect();
      nearResume = true;
      loadResumeAsset();
    }, {rootMargin:"180px"});
    observer.observe(home.querySelector("[data-home-resume]"));
  } else {
    nearResume = true;
    loadResumeAsset();
  }
  addEventListener("storage", event => { if (event.key === journalKey) loadResumeAsset(); });
  let requestedLanguage = activity();
  new MutationObserver(() => {
    labels();
    if (requestedLanguage !== activity()) {
      requestedLanguage = activity();
      if (panel) selectTopic(topicFromURL(), false);
    }
  }).observe(root, {attributes:true, attributeFilter:["lang", "data-activity-language"]});
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearTimeout(storiesTimer);
    else if (panel && !storiesRequest) void loadStories();
  });
  addEventListener("pagehide", event => {
    clearTimeout(storiesTimer);
    storiesRequest?.abort();
    if (event.persisted) {
      displayed = "";
      results?.replaceChildren();
    }
  });
  addEventListener("pageshow", event => {
    if (event.persisted && panel) {
      restoreScroll = true;
      selectTopic(topicFromURL(), false);
    }
    if (event.persisted) loadResumeAsset();
  });
  labels();
})();
