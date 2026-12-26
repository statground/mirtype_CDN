(() => {
  const copy = {
    menu: ["콘텐츠", "Content", "Материалы"],
    latest: ["최신 {n}화 보기", "Read episode {n}", "Читать выпуск {n}"],
    latestBadge: ["최신화 · {n}화", "Latest · Episode {n}", "Новый выпуск · {n}"],
    first: ["첫 화 보기", "Read from the start", "Читать с начала"],
    episode: ["{n}화", "Episode {n}", "Выпуск {n}"],
    episodes: ["회차", "Episodes", "Выпуски"],
    categories: ["카테고리", "Categories", "Категории"],
    subcategories: ["하위 카테고리", "Subcategories", "Подкатегории"],
    order: ["정렬", "Sort", "Сортировка"],
    page: ["회차 목록 페이지", "Episode list pages", "Страницы списка выпусков"],
    location: ["현재 위치", "Current location", "Текущий раздел"],
    language: ["만화 언어", "Comic language", "Язык комикса"],
    image: ["이미지 크게 보기", "Open full-size image", "Открыть изображение целиком"],
    move: ["회차 이동", "Episode navigation", "Навигация по выпускам"],
    prev: ["이전 화", "Previous episode", "Предыдущий выпуск"],
    next: ["다음 화", "Next episode", "Следующий выпуск"],
    list: ["회차 목록", "All episodes", "Все выпуски"],
    empty: ["이 카테고리에 공개된 회차가 없습니다.", "No episodes in this category yet.", "В этой категории пока нет выпусков."]
  };

  const root = document.documentElement;
  const readingLanguageKey = "mirtype.comics.readingLanguage";

  function translate() {
    const mode = root.lang.split("-")[0].toLowerCase();
    const locale = ["ko", "en", "ru"].includes(mode) ? mode : "ko";
    const localeIndex = node => {
      const language = node.closest(".comic-reader")?.lang || locale;
      return ["ko", "en", "ru"].indexOf(language);
    };

    document.querySelectorAll("[data-content-copy]").forEach(node => {
      const label = copy[node.dataset.contentCopy];
      if (label) node.textContent = label[localeIndex(node)].replace("{n}", node.dataset.episode || "");
    });
    document.querySelectorAll("[data-content-aria]").forEach(node => {
      const label = copy[node.dataset.contentAria];
      if (label) node.setAttribute("aria-label", label[localeIndex(node)]);
    });
    document.querySelectorAll("[data-content-ko]").forEach(node => {
      const text = node.getAttribute("data-content-" + (node.closest(".comic-reader")?.lang || locale)) || node.dataset.contentKo;
      if (node.tagName === "TITLE") {
        document.title = text + " | MirType";
      } else {
        node.textContent = text;
      }
    });
    document.querySelectorAll("[data-content-alternate]").forEach(node => {
      node.hidden = locale === "ru";
    });
  }

  function showPreferredArtwork() {
    let language;
    try {
      language = localStorage.getItem(readingLanguageKey);
    } catch {
      // Artwork still follows the practice settings when storage is disabled.
    }
    if (!["ko", "en", "ru"].includes(language)) {
      const preferences = window.MirtypeLearningStore?.currentPreferenceState();
      if (!preferences) return;
      language = preferences.practiceLanguage;
      if (!["ko", "en", "ru"].includes(language)) {
        language = ["en", "ru"].includes(preferences.uiLanguage) ? preferences.uiLanguage : "ko";
      }
    }

    // Preserve the displayed language even if preferences are still syncing on navigation.
    document.querySelectorAll("[data-comic-read-link]").forEach(link => {
      const edition = language === "en" && !link.hasAttribute("data-comic-english") ? "ru" : language;
      link.setAttribute("href", link.dataset.comicReadLink + edition + "/" + link.search);
    });

    document.querySelectorAll("img[data-comic-ru]").forEach(image => {
      const edition = image.hasAttribute("data-comic-" + language) ? language : "ru";
      const [src, width, height] = image.getAttribute("data-comic-" + edition).split(" ");
      if (image.getAttribute("src") !== src) {
        image.width = width;
        image.height = height;
        image.src = src;
      }

      const reader = image.closest(".comic-reader");
      if (!reader) return;

      image.lang = edition;
      image.alt = image.getAttribute("data-comic-" + edition + "-alt");
      const changedLanguage = reader.lang !== edition;
      reader.lang = edition;
      const title = reader.querySelector("[data-comic-title-ko]");
      title.textContent = title.getAttribute("data-comic-title-" + edition);
      const summary = reader.querySelector("[data-comic-summary-ko]");
      if (summary) {
        summary.textContent = summary.getAttribute("data-comic-summary-" + edition);
        summary.hidden = summary.textContent === "";
      }
      reader.querySelector(".comic-open-image").href = src;
      if (changedLanguage) translate();
      reader.querySelectorAll(".comic-options a").forEach(choice => {
        if (choice.pathname.endsWith("/" + edition + "/")) {
          choice.setAttribute("aria-current", "page");
        } else {
          choice.removeAttribute("aria-current");
        }
      });
    });
  }

  function initComicPageviews() {
    const badges = [...document.querySelectorAll("[data-comic-pageviews]")];
    const accountMenu = document.querySelector("[data-account-menu]");
    if (!badges.length || !accountMenu) return;

    let request = null;
    let pageviews = null;

    function showCounts() {
      if (!pageviews) return;
      const language = root.lang.split("-")[0].toLowerCase();
      const locale = {ko: "ko-KR", en: "en-US", ru: "ru-RU"}[language] || "ko-KR";
      const label = {ko: "누적 조회", en: "Total views", ru: "Всего просмотров"}[language] || "누적 조회";
      const format = new Intl.NumberFormat(locale);
      for (const badge of badges) {
        const count = pageviews[badge.dataset.comicPageviews];
        if (typeof count !== "string" || !/^\d+$/.test(count)) continue;
        const text = format.format(BigInt(count));
        badge.textContent = language === "en" ? text + " views" : language === "ru" ? "Просмотры " + text : "조회 " + text;
        badge.title = label + " " + text;
        badge.hidden = false;
      }
    }

    function clearCounts() {
      request?.abort();
      request = null;
      pageviews = null;
      for (const badge of badges) {
        badge.hidden = true;
        badge.textContent = "";
        badge.removeAttribute("title");
      }
    }

    async function load() {
      // The account menu is a request hint. The private endpoint rechecks the active role.
      if (document.hidden || !accountMenu.querySelector('a[href="/admin/"]')) {
        clearCounts();
        return;
      }
      if (request || pageviews) return;
      const pending = new AbortController();
      request = pending;
      try {
        const response = await fetch("/admin/api/comics/pageviews/", {
          credentials: "same-origin", cache: "no-store", signal: pending.signal
        });
        if (!response.ok) return;
        const data = await response.json();
        if (request === pending && data.pageviews && typeof data.pageviews === "object") {
          pageviews = data.pageviews;
          showCounts();
        }
      } catch {
        // A missing publication leaves the card counts hidden.
      } finally {
        if (request === pending) request = null;
      }
    }

    new MutationObserver(load).observe(accountMenu, {childList: true});
    new MutationObserver(showCounts).observe(root, {attributes: true, attributeFilter: ["lang"]});
    document.addEventListener("visibilitychange", load);
    window.addEventListener("pagehide", clearCounts);
    window.addEventListener("pageshow", load);
    load();
  }

  document.querySelectorAll(".comic-reader-tools .comic-options a").forEach(choice => {
    choice.addEventListener("click", () => {
      const language = choice.pathname.split("/").at(-2);
      if (!["ko", "en", "ru"].includes(language)) return;
      try {
        localStorage.setItem(readingLanguageKey, language);
      } catch {
        // The edition link still works when storage is disabled.
      }
    });
  });

  translate();
  showPreferredArtwork();
  initComicPageviews();
  document.addEventListener("DOMContentLoaded", showPreferredArtwork, {once: true});
  window.addEventListener("mirtype:languagechange", showPreferredArtwork);
  window.addEventListener("pageshow", showPreferredArtwork);
  window.addEventListener("storage", event => {
    if (event.key === readingLanguageKey) showPreferredArtwork();
  });
  // The shared shell applies the locale again when account preferences arrive.
  new MutationObserver(() => {
    translate();
    showPreferredArtwork();
  }).observe(root, {attributes: true, attributeFilter: ["lang"]});
})();
