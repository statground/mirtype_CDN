(() => {
  "use strict";

  const root = document.documentElement;
  const shelves = [...document.querySelectorAll("[data-learn-catalogs]")];
  if (shelves.length === 0) return;

  let active;
  let request;

  const titleLanguages = {
    ko: /한국어|한국말|한글|\b(?:korean|hangul|topik)\b/i,
    en: /영어|영문법|영단어|\b(?:english|toeic|toefl|ielts|opic)\b/i,
    ru: /러시아어|русск[а-яё]* язык|по-русски|\b(?:russian|torfl)\b/i,
    other: /일본어|중국어|스페인어|프랑스어|독일어|이탈리아어|포르투갈어|베트남어|태국어|\b(?:japanese|chinese|spanish|french|german|italian|portuguese|vietnamese|thai)\b/i
  };

  function bookTitleMatchesLearningLanguage(title, language) {
    const subject = title.replace(/\bfor [a-z]+ speakers\b|\b[a-z]+ (?:edition|version|translation)\b/gi, " ");
    const languages = Object.entries(titleLanguages).filter(([, pattern]) => pattern.test(subject));
    return languages.length === 1 && languages[0][0] === language;
  }

  function catalogCards(data, kind, language) {
    if (!Number.isFinite(data?.Total) || data.LanguageCode !== language ||
        (data.Total > 0 && !Array.isArray(data.Items))) {
      throw new Error("Catalog response is incomplete");
    }

    const candidates = [];
    const seen = new Set();
    const prefix = "/" + kind + "/" + language + "/";
    for (const item of data.Items || []) {
      if (item.TargetLanguageCode !== language || typeof item.Title !== "string" || !item.Title.trim() || !item.DetailURL) continue;
      if (kind === "books" && (!item.VisibilityKnown || !item.Discoverable || !item.DetailAccessible ||
          !bookTitleMatchesLearningLanguage(item.Title, language))) continue;
      const link = new URL(item.DetailURL, location.origin);
      if (link.origin !== location.origin || !link.pathname.startsWith(prefix) ||
          link.pathname === prefix || seen.has(link.pathname)) continue;

      let image;
      try {
        const url = new URL(kind === "books" ? item.Image : item.ThumbnailURL);
        if (url.protocol === "https:" && !url.username && !url.password) image = url.href;
      } catch {
        continue;
      }
      if (!image) continue;

      seen.add(link.pathname);
      candidates.push({
        title: item.Title,
        href: link.pathname,
        image,
        byline: kind === "books" ? item.AuthorPublisherLine : item.ProviderSummaryLine
      });
    }

    // Sample without replacement from the existing language-filtered catalog page.
    for (let index = candidates.length - 1; index > 0; index--) {
      const swap = Math.floor(Math.random() * (index + 1));
      [candidates[index], candidates[swap]] = [candidates[swap], candidates[index]];
    }
    return candidates.slice(0, 3);
  }

  function renderCard(card) {
    const li = document.createElement("li");
    const link = document.createElement("a");
    link.className = "learn-catalog-card";
    link.href = card.href;

    const media = document.createElement("div");
    media.className = "learn-catalog-media";
    const photo = document.createElement("img");
    photo.alt = "";
    photo.loading = "lazy";
    photo.decoding = "async";
    photo.addEventListener("error", () => { photo.hidden = true; }, { once: true });
    photo.src = card.image;
    media.append(photo);

    const copy = document.createElement("div");
    copy.className = "learn-catalog-copy";
    const title = document.createElement("h4");
    title.textContent = card.title;
    copy.append(title);
    if (card.byline) {
      const byline = document.createElement("p");
      byline.textContent = card.byline;
      copy.append(byline);
    }
    link.append(media, copy);
    li.append(link);
    return li;
  }

  function setState(lane, state, cards = []) {
    const list = lane.querySelector("[data-learn-catalog-list]");
    list.replaceChildren(...cards.map(renderCard));
    for (const message of lane.querySelectorAll("[data-learn-catalog-status]")) {
      message.hidden = message.dataset.learnCatalogStatus !== state;
    }
    lane.dataset.learnCatalogState = state;
    lane.setAttribute("aria-busy", String(state === "loading"));
  }

  async function loadLane(lane, language, signal) {
    const kind = lane.dataset.learnCatalog;
    setState(lane, "loading");
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal.addEventListener("abort", cancel, { once: true });
    const timeout = setTimeout(cancel, 15000);
    try {
      const response = await fetch("/" + kind + "/api/list/", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ language, sort: "featured", page: 1 }),
        signal: controller.signal
      });
      if (!response.ok) throw new Error("Catalog unavailable");
      const payload = await response.json();
      if (!payload.ok) throw new Error("Catalog unavailable");
      const data = payload[kind];
      const cards = catalogCards(data, kind, language);
      if (!signal.aborted) {
        setState(lane, cards.length ? "ready" : data.Total === 0 || kind === "books" ? "empty" : "unavailable", cards);
      }
    } catch {
      if (!signal.aborted) setState(lane, "unavailable");
    } finally {
      signal.removeEventListener("abort", cancel);
      clearTimeout(timeout);
    }
  }

  function update() {
    const language = root.dataset.activityLanguage || "ko";
    const shelf = shelves.find(entry => entry.dataset.activityLanguage === language);
    if (!shelf || active === language) return;
    request?.abort();
    request = new AbortController();
    active = language;
    for (const lane of shelf.querySelectorAll("[data-learn-catalog]")) loadLane(lane, language, request.signal);
  }

  new MutationObserver(update).observe(root, { attributes: true, attributeFilter: ["data-activity-language"] });
  update();
})();
