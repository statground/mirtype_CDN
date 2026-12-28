(function () {
  "use strict";

  var shell = document.querySelector("[data-books-shell]");
  if (!shell) return;
  var languagesSlot = shell.querySelector("[data-books-languages]");
  var criteriaSlot = shell.querySelector("[data-books-criteria]");
  var defaultTitle = shell.querySelector("[data-books-intro-default]");
  var listTitle = shell.querySelector("[data-books-list-title]");
  var nativeLanguages = shell.querySelector("[data-books-native-languages]");
  var flagData = shell.querySelector("[data-books-language-flags]");
  var flagURLs = flagData ? JSON.parse(flagData.textContent) : {};
  var mobile = matchMedia("(max-width: 760px)");
  var expanded = { language: false, purpose: false };
  var root = document.querySelector("[data-books-root]");
  var status = document.querySelector("[data-books-status]");
  var form = document.querySelector("[data-books-search-form]");
  var searchInput = document.querySelector("[data-books-search-input]");
  var hiddenLanguage = document.querySelector("[data-books-search-language]");
  var hiddenPurpose = document.querySelector("[data-books-search-purpose]");
  var hiddenYear = document.querySelector("[data-books-search-year]");
  var hiddenSort = document.querySelector("[data-books-search-sort]");
  var pathKeys = { search: true, purpose: true, year: true, sort: true, page: true };
  var state = parsePath(window.location.pathname);
  var requestTimeoutMs = 10000;
  var loadingNoticeMs = 4200;
  var loadSequence = 0;
  var preferenceKey = "mirtype.preferences.v1";
  var languageChangeEvent = "mirtype:languagechange";
  var lastPayload = null;
  var lastRenderer = null;
  var listState = "loading";
  var lastError = null;
  var returnPath = "";
  var pendingRequest = null;
  var purposeCodes = ["exam", "conversation", "grammar", "vocabulary", "listening", "reading", "writing",
    "pronunciation", "beginner", "business", "teaching", "culture", "general"];
  var languageCodes = ["all", "en", "ko", "ja", "zh", "ru", "es", "fr", "de", "it", "pt", "vi", "th", "ar", "hi", "id", "la", "multi", "other"];
  var nativeLabels = {
    en: "English", ko: "한국어", ja: "日本語", zh: "中文",
    ru: "Русский", es: "Español", fr: "Français", de: "Deutsch",
    it: "Italiano", pt: "Português", vi: "Tiếng Việt", th: "ไทย",
    ar: "العربية", hi: "हिन्दी", id: "Bahasa Indonesia", la: "Latina"
  };

  var locales = {
    ko: {
      locale: "ko-KR",
      loading: "교재를 불러오는 중입니다.",
      slowLoading: "교재를 불러오는 데 시간이 조금 걸리고 있습니다.",
      requestError: "요청을 처리하지 못했습니다.",
      timeoutError: "교재 목록을 불러오는 데 시간이 오래 걸리고 있습니다. 잠시 후 다시 시도해 주세요.",
      networkError: "교재 목록을 불러오지 못했습니다. 네트워크 상태를 확인해 주세요.",
      fallbackError: "일시적으로 교재 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
      languages: "Languages",
      majorLanguages: "주요 언어",
      highlights: "Highlights",
      representative: "언어별 대표 교재",
      language: "Language",
      bookUnit: "권",
      listKicker: "Language Books",
      listTitle: "{language} 교재",
      genericLanguage: "언어",
      empty: "조건에 맞는 교재를 아직 찾지 못했습니다.",
      textbookLanguage: "교재 언어 필터", languageTotal: "언어 전체", resultCount: "결과", filteredCount: "선택 조건",
      calculating: "조회 중", unknownCount: "집계 미확인", unknownYear: "연도 미상",
      languageToggle: ["언어 더보기", "언어 접기"], purposeToggle: ["목적 더보기", "목적 접기"],
      yearFrom: "시작 연도", yearTo: "끝 연도", applyYear: "적용", invalidYearRange: "시작 연도와 끝 연도를 올바른 순서로 입력해 주세요.",
      applied: "적용 조건", remove: "해제",
      stale: "이전 확인", retry: "다시 시도", blockedChip: "선택 불가", unsupported: "지원하지 않는 교재 언어입니다.",
      reset: "필터 초기화", resultHeading: "교재 목록", filtersAria: "교재 필터",
      purpose: "목적",
      year: "출간연도",
      sort: "정렬",
      all: "전체",
      paginationAria: "교재 목록 페이지",
      previous: "이전",
      next: "다음",
      back: "교재 목록으로",
      coverFallback: "Book",
      sourceFallback: "도서 정보",
      detailFallback: "언어 학습 교재",
      isbn: "ISBN",
      isbnArea: "ISBN 등록 지역",
      isbnAreaHelp: "ISBN 등록그룹의 국가 또는 언어권입니다. 책의 출판국이나 본문 언어를 뜻하지 않습니다.",
      pubdate: "출판일",
      publisher: "출판사",
      author: "저자",
      marketplacesAria: "교재 구매처",
      bookstore: "서점",
      openStore: "서점에서 보기",
      affiliateAlt: "이 글의 홍보링크로 구매하시면 수수료를 제공받습니다.",
      more: "더 보기"
    },
    en: {
      locale: "en-US",
      loading: "Loading books.",
      slowLoading: "Loading books is taking a little longer.",
      requestError: "We couldn't process the request.",
      timeoutError: "Loading books is taking too long. Please try again shortly.",
      networkError: "We couldn't load books. Please check your network connection.",
      fallbackError: "We couldn't load the book list for a moment. Please try again shortly.",
      languages: "Languages",
      majorLanguages: "Major Languages",
      highlights: "Highlights",
      representative: "Representative Books by Language",
      language: "Language",
      bookUnit: "books",
      listKicker: "Language Books",
      listTitle: "{language} textbooks",
      genericLanguage: "Language",
      empty: "No books match these filters yet.",
      textbookLanguage: "Textbook language", languageTotal: "Language total", resultCount: "Results", filteredCount: "Filtered results",
      calculating: "Loading", unknownCount: "Count unavailable", unknownYear: "Unknown year",
      languageToggle: ["More languages", "Fewer languages"], purposeToggle: ["More purposes", "Fewer purposes"],
      yearFrom: "Start year", yearTo: "End year", applyYear: "Apply", invalidYearRange: "Enter a valid start and end year in order.",
      applied: "Applied filters", remove: "Remove",
      stale: "Previously verified", retry: "Try again", blockedChip: "Unavailable", unsupported: "This textbook language is unsupported.",
      reset: "Clear filters", resultHeading: "Textbook results", filtersAria: "Book filters",
      purpose: "Purpose",
      year: "Publication Year",
      sort: "Sort",
      all: "All",
      paginationAria: "Book list pages",
      previous: "Previous",
      next: "Next",
      back: "Back to textbooks",
      coverFallback: "Book",
      sourceFallback: "Book information",
      detailFallback: "Language Learning Book",
      isbn: "ISBN",
      isbnArea: "ISBN registration area",
      isbnAreaHelp: "The ISBN registration group identifies a country or language area, not the book's publication country or language.",
      pubdate: "Published",
      publisher: "Publisher",
      author: "Author",
      marketplacesAria: "Bookstores",
      bookstore: "Bookstore",
      openStore: "View at bookstore",
      affiliateAlt: "If you purchase through this promotional link, we may receive a commission.",
      more: "View More"
    },
    ru: {
      locale: "ru-RU",
      loading: "Загружаем книги.",
      slowLoading: "Загрузка книг занимает чуть больше времени.",
      requestError: "Не удалось обработать запрос.",
      timeoutError: "Загрузка книг занимает слишком много времени. Повторите попытку позже.",
      networkError: "Не удалось загрузить книги. Проверьте подключение к сети.",
      fallbackError: "Временно не удалось загрузить список книг. Повторите попытку позже.",
      languages: "Языки",
      majorLanguages: "Основные языки",
      highlights: "Подборка",
      representative: "Книги по языкам",
      language: "Язык",
      bookUnit: "книг",
      listKicker: "Учебные книги",
      listTitle: "{language} · учебники",
      genericLanguage: "Язык",
      empty: "Пока нет книг под выбранные фильтры.",
      textbookLanguage: "Язык учебников", languageTotal: "Всего на языке", resultCount: "Результаты", filteredCount: "По условиям",
      calculating: "Загрузка", unknownCount: "Количество неизвестно", unknownYear: "Год неизвестен",
      languageToggle: ["Ещё языки", "Свернуть языки"], purposeToggle: ["Ещё цели", "Свернуть цели"],
      yearFrom: "Начальный год", yearTo: "Конечный год", applyYear: "Применить", invalidYearRange: "Введите начальный и конечный год по порядку.",
      applied: "Выбранные условия", remove: "Снять",
      stale: "Проверено ранее", retry: "Повторить", blockedChip: "Недоступно", unsupported: "Этот язык учебников не поддерживается.",
      reset: "Сбросить фильтры", resultHeading: "Список учебников", filtersAria: "Фильтры книг",
      purpose: "Цель",
      year: "Год издания",
      sort: "Сортировка",
      all: "Все",
      paginationAria: "Страницы списка книг",
      previous: "Назад",
      next: "Далее",
      back: "К списку учебников",
      coverFallback: "Book",
      sourceFallback: "Информация о книге",
      detailFallback: "Книга для изучения языка",
      isbn: "ISBN",
      isbnArea: "Регион регистрации ISBN",
      isbnAreaHelp: "Группа регистрации ISBN обозначает страну или языковой регион, а не страну издания или язык книги.",
      pubdate: "Дата издания",
      publisher: "Издательство",
      author: "Автор",
      marketplacesAria: "Книжные магазины",
      bookstore: "Магазин",
      openStore: "Открыть в магазине",
      affiliateAlt: "Если вы купите по этой рекламной ссылке, мы можем получить комиссию.",
      more: "Показать еще"
    }
  };

  var languageNames = {
    en: { ko: "영어", en: "English", ru: "Английский" },
    ko: { ko: "한국어", en: "Korean", ru: "Корейский" },
    ja: { ko: "일본어", en: "Japanese", ru: "Японский" },
    zh: { ko: "중국어", en: "Chinese", ru: "Китайский" },
    ru: { ko: "러시아어", en: "Russian", ru: "Русский" },
    es: { ko: "스페인어", en: "Spanish", ru: "Испанский" },
    fr: { ko: "프랑스어", en: "French", ru: "Французский" },
    de: { ko: "독일어", en: "German", ru: "Немецкий" },
    it: { ko: "이탈리아어", en: "Italian", ru: "Итальянский" },
    pt: { ko: "포르투갈어", en: "Portuguese", ru: "Португальский" },
    vi: { ko: "베트남어", en: "Vietnamese", ru: "Вьетнамский" },
    th: { ko: "태국어", en: "Thai", ru: "Тайский" },
    ar: { ko: "아랍어", en: "Arabic", ru: "Арабский" },
    hi: { ko: "힌디어", en: "Hindi", ru: "Хинди" },
    id: { ko: "인도네시아어", en: "Indonesian", ru: "Индонезийский" },
    la: { ko: "라틴어", en: "Latin", ru: "Латинский" },
    multi: { ko: "다국어", en: "Multilingual", ru: "Несколько языков" },
    other: { ko: "기타 언어", en: "Other languages", ru: "Другие языки" },
    all: { ko: "전체 언어", en: "All Languages", ru: "Все языки" }
  };

  var purposeNames = {
    exam: { ko: "시험 대비", en: "Exam preparation", ru: "Подготовка к экзамену" },
    conversation: { ko: "회화", en: "Conversation", ru: "Разговор" },
    grammar: { ko: "문법", en: "Grammar", ru: "Грамматика" },
    vocabulary: { ko: "어휘", en: "Vocabulary", ru: "Лексика" },
    listening: { ko: "듣기", en: "Listening", ru: "Аудирование" },
    reading: { ko: "읽기", en: "Reading", ru: "Чтение" },
    writing: { ko: "쓰기", en: "Writing", ru: "Письмо" },
    pronunciation: { ko: "발음", en: "Pronunciation", ru: "Произношение" },
    beginner: { ko: "입문/기초", en: "Beginner", ru: "Для начинающих" },
    business: { ko: "비즈니스", en: "Business", ru: "Деловой язык" },
    teaching: { ko: "교사용/교육", en: "Teaching", ru: "Для преподавателей" },
    culture: { ko: "문화", en: "Culture", ru: "Культура" },
    general: { ko: "종합 학습", en: "General study", ru: "Общий курс" }
  };

  var sortNames = {
    featured: { ko: "기본순", en: "Default order", ru: "По умолчанию" },
    recent: { ko: "최신 출간순", en: "Newest", ru: "Новые" },
    title: { ko: "제목순", en: "Title", ru: "По названию" }
  };

  // Narrow, verified groups from the International ISBN Agency range message.
  // A registration group can be a language area rather than a publication country.
  var isbnRegistrationGroups = [
    { prefix: "97899993", names: { ko: "모리셔스", en: "Mauritius", ru: "Маврикий" } },
    { prefix: "978620", names: { ko: "모리셔스", en: "Mauritius", ru: "Маврикий" } },
    { prefix: "97889", names: { ko: "대한민국", en: "South Korea", ru: "Южная Корея" } },
    { prefix: "97893", names: { ko: "인도", en: "India", ru: "Индия" } },
    { prefix: "97911", names: { ko: "대한민국", en: "South Korea", ru: "Южная Корея" } },
    { prefix: "9780", names: { ko: "영어권", en: "English-language area", ru: "Англоязычный регион" } },
    { prefix: "9781", names: { ko: "영어권", en: "English-language area", ru: "Англоязычный регион" } },
    { prefix: "9782", names: { ko: "프랑스어권", en: "French-language area", ru: "Франкоязычный регион" } },
    { prefix: "9783", names: { ko: "독일어권", en: "German-language area", ru: "Немецкоязычный регион" } },
    { prefix: "9784", names: { ko: "일본", en: "Japan", ru: "Япония" } },
    { prefix: "9785", names: { ko: "구 소련권", en: "Former Soviet Union", ru: "Страны бывшего СССР" } },
    { prefix: "9787", names: { ko: "중국", en: "China", ru: "Китай" } },
    { prefix: "9798", names: { ko: "미국", en: "United States", ru: "США" } }
  ];

  if (!root) return;

  function normalizeUILanguage(value) {
    var key = String(value || "").trim().toLowerCase();
    if (key.indexOf("-") > 0) key = key.split("-")[0];
    if (key === "en" || key === "ru" || key === "ko") return key;
    return "ko";
  }

  function readPreferences() {
    try {
      if (!window.localStorage) return {};
      return JSON.parse(window.localStorage.getItem(preferenceKey) || "{}") || {};
    } catch (err) {
      return {};
    }
  }

  function currentUILanguage() {
    var prefs = readPreferences();
    return normalizeUILanguage(prefs.uiLanguage || prefs.nativeLanguage || (navigator.languages && navigator.languages[0]) || navigator.language || "ko");
  }

  function copy() {
    return locales[currentUILanguage()] || locales.ko;
  }

  function translatedName(map, code, fallback) {
    var key = String(code || "").trim().toLowerCase();
    var lang = currentUILanguage();
    if (map[key] && map[key][lang]) return map[key][lang];
    return fallback || key || "";
  }

  function languageName(code, fallback) {
    return translatedName(languageNames, code, fallback);
  }

  function purposeName(code, fallback) {
    return translatedName(purposeNames, code, fallback);
  }

  function sortName(code, fallback) {
    return translatedName(sortNames, code, fallback);
  }

  function localizedYear(value) {
    if (value === "unknown") return copy().unknownYear;
    value = value.replace("-", "–");
    return currentUILanguage() === "ko" ? value + "년" : value;
  }

  function localizedBookCount(value) {
    var language = currentUILanguage();
    if (language === "ko") return formatCount(value) + "권";
    if (language === "en") return formatCount(value) + (value === 1 ? " book" : " books");
    var form = new Intl.PluralRules("ru").select(value);
    return formatCount(value) + " " + ({ one: "книга", few: "книги", many: "книг", other: "книги" })[form];
  }

  function focusCatalog(id, show) {
    var target = id && document.getElementById(id);
    if (!target || target.closest("[hidden]")) return false;
    target.focus({ preventScroll: true });
    if (show) target.scrollIntoView({ block: "nearest" });
    return true;
  }

  function rerenderLocalized() {
    var id = document.activeElement.id;
    if (lastPayload && lastRenderer) lastRenderer(lastPayload);
    else if (lastError) renderError(lastError);
    else renderCatalogShell({}, false);
    focusCatalog(id);
  }

  function setStatus(message, kind) {
    if (!status) return;
    status.textContent = message || "";
    status.hidden = !message;
    status.classList.toggle("is-error", kind === "error");
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function link(className, href, text) {
    var node = el("a", className, text);
    node.href = href || "/books/";
    node.setAttribute("data-books-link", "");
    return node;
  }

  function decodeSegment(value) {
    try {
      return decodeURIComponent(String(value || ""));
    } catch (err) {
      return "";
    }
  }

  function encodeSegment(value) {
    return encodeURIComponent(String(value || "").trim()).replace(/%2F/gi, "");
  }

  function parsePath(pathname) {
    var parts = String(pathname || "/books/").split("/").filter(Boolean);
    if (parts[0] === "books") parts.shift();
    var parsed = { mode: "landing", language: "", isbn: "", purpose: "", year: "", sort: "featured", query: "", page: 1 };
    if (!parts.length) return parsed;
    parsed.language = decodeSegment(parts.shift()).toLowerCase();
    if (parts.length && !pathKeys[parts[0]]) {
      parsed.mode = "detail";
      parsed.isbn = decodeSegment(parts.shift());
      return parsed;
    }
    parsed.mode = "list";
    for (var i = 0; i < parts.length; i += 2) {
      var key = parts[i];
      var value = decodeSegment(parts[i + 1] || "");
      if (key === "search") parsed.query = value;
      if (key === "purpose") parsed.purpose = value;
      if (key === "year") parsed.year = value;
      if (key === "sort") parsed.sort = value || "featured";
      if (key === "page") parsed.page = Math.max(1, parseInt(value, 10) || 1);
    }
    return parsed;
  }

  function buildPath(next) {
    var language = String(next.language || "").trim().toLowerCase();
    if (!language) return "/books/";
    var parts = ["books", language];
    if (next.query) parts.push("search", next.query);
    if (next.purpose) parts.push("purpose", next.purpose);
    if (next.year) parts.push("year", next.year);
    if (next.sort && next.sort !== "featured") parts.push("sort", next.sort);
    if (next.page && next.page > 1) parts.push("page", String(next.page));
    return "/" + parts.map(encodeSegment).join("/") + "/";
  }

  function postJSON(url, payload, controller) {
    var timer = controller ? window.setTimeout(function () {
      controller.abort();
    }, requestTimeoutMs) : null;
    var options = {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload || {})
    };
    if (controller) options.signal = controller.signal;
    return fetch(url, options).then(function (response) {
      if (timer) window.clearTimeout(timer);
      return response.json().catch(function () {
        return { ok: false };
      }).then(function (data) {
        if (!response.ok || data.ok === false) {
          throw new Error(copy().requestError);
        }
        data.stale = response.headers.get("X-MirType-Data-Freshness") === "stale";
        return data;
      });
    }, function (error) {
      if (timer) window.clearTimeout(timer);
      if (error && error.name === "AbortError") {
        throw new Error(copy().timeoutError);
      }
      throw new Error(copy().networkError);
    });
  }

  function syncForm() {
    if (searchInput) searchInput.value = state.query || "";
    if (hiddenLanguage) hiddenLanguage.value = state.language || "";
    if (hiddenPurpose) hiddenPurpose.value = state.purpose || "";
    if (hiddenYear) hiddenYear.value = state.year || "";
    if (hiddenSort) hiddenSort.value = state.sort || "featured";
  }

  function requestForState() {
    if (state.mode === "detail") {
      return {
        url: "/books/api/detail/",
        payload: { language: state.language, isbn: state.isbn },
        render: renderDetail
      };
    }
    if (state.mode === "list") {
      return {
        url: "/books/api/list/",
        payload: {
          language: state.language,
          purpose: state.purpose,
          year: state.year,
          sort: state.sort,
          query: state.query,
          page: state.page
        },
        render: renderList
      };
    }
    return {
      url: "/books/api/landing/",
      payload: {},
      render: renderLanding
    };
  }

  function load(restore) {
    var sequence = ++loadSequence;
    if (pendingRequest) pendingRequest.abort();
    pendingRequest = typeof AbortController === "function" ? new AbortController() : null;
    state = parsePath(window.location.pathname);
    returnPath = safeReturnPath(new URLSearchParams(location.search).get("from"));
    lastPayload = lastRenderer = lastError = null;
    listState = "loading";
    syncForm();
    clear(root);
    renderCatalogShell({}, false);
    var request = requestForState();
    setStatus(copy().loading);
    var noticeTimer = window.setTimeout(function () {
      if (loadSequence === sequence) setStatus(copy().slowLoading);
    }, loadingNoticeMs);
    return postJSON(request.url, request.payload, pendingRequest).then(function (payload) {
      if (loadSequence !== sequence) return;
      listState = "ready";
      lastPayload = payload;
      lastRenderer = request.render;
      request.render(payload);
    }).catch(function (error) {
      if (loadSequence !== sequence) return;
      listState = "error";
      lastError = error;
      renderError(error);
    }).finally(function () {
      window.clearTimeout(noticeTimer);
      if (loadSequence !== sequence || !restore) return;
      if (restore.focus && !focusCatalog(restore.focus, restore.show)) {
        focusCatalog("books-result-heading", restore.show);
      }
      if (Number.isFinite(restore.scroll)) window.scrollTo(0, restore.scroll);
    });
  }

  function safeReturnPath(value) {
    if (typeof value !== "string" || value.length > 2048 || !value.startsWith("/books/") || /[?#\\]/.test(value)) return "";
    var parsed = parsePath(value);
    return parsed.mode === "list" && languageCodes.includes(parsed.language) && buildPath(parsed) === value ? value : "";
  }

  function navigate(path, focus, show) {
    if (!path || path === location.pathname + location.search) return;
    var source = location.pathname;
    var detail = parsePath(new URL(path, location.href).pathname).mode === "detail";
    var bookmark = state.mode === "list" && detail ? safeReturnPath(source) : "";
    history.replaceState({ ...history.state, booksFocus: document.activeElement.id, booksScroll: window.scrollY }, "");
    history.pushState(bookmark ? { booksFrom: bookmark } : {}, "", path);
    if (detail) window.scrollTo(0, 0);
    load({ focus: detail ? "books-detail-heading" : focus, show: show });
  }

  function renderError(error) {
    clear(root);
    renderCatalogShell({}, false);
    if (state.mode === "list") root.appendChild(renderFilters({}));
    var message = state.mode === "list" && !languageCodes.includes(state.language) ?
      copy().unsupported : error && error.message ? error.message : copy().fallbackError;
    setStatus(message, "error");
    if (state.mode !== "list" || languageCodes.includes(state.language)) {
      var retry = el("button", "site-menu-action", copy().retry);
      retry.type = "button";
      retry.addEventListener("click", function () { load({ focus: "books-result-heading", show: true }); });
      root.appendChild(retry);
    }
  }

  function renderLanding(payload) {
    setStatus("");
    clear(root);
    var books = payload.books || {};
    var languages = books.LanguageFilters || [];
    var groups = books.Groups || [];

    var languageSection = el("section", "books-featured-languages");
    var languageHead = el("header", "books-section-head");
    languageHead.appendChild(el("p", "", copy().languages));
    languageHead.appendChild(el("h2", "", copy().majorLanguages));
    languageSection.appendChild(languageHead);
    var languageGrid = el("div", "books-language-cards");
    languages.forEach(function (language) {
      var card = link("books-language-card", language.URL, "");
      if (language.FlagURL) {
        var flag = el("img", "books-language-flag");
        flag.src = language.FlagURL;
        flag.alt = "";
        flag.loading = "lazy";
        flag.decoding = "async";
        card.appendChild(flag);
      }
      var body = el("span", "books-language-card-body");
      body.appendChild(el("strong", "", languageName(language.Code, language.Name)));
      body.appendChild(el("small", "", localizedBookCount(language.Count)));
      card.appendChild(body);
      languageGrid.appendChild(card);
    });
    languageSection.appendChild(languageGrid);
    root.appendChild(languageSection);

    var representative = el("section", "books-language-stack");
    var repHead = el("header", "books-section-head");
    repHead.appendChild(el("p", "", copy().highlights));
    repHead.appendChild(el("h2", "", copy().representative));
    representative.appendChild(repHead);
    groups.forEach(function (group) {
      representative.appendChild(renderLanguagePreview(group));
    });
    root.appendChild(representative);
  }

  function renderLanguagePreview(group) {
    var section = el("section", "book-language-section");
    var head = el("header", "book-language-head");
    var title = el("div", "book-language-title");
    if (group.FlagURL) {
      var flag = el("img", "books-language-flag");
      flag.src = group.FlagURL;
      flag.alt = "";
      flag.loading = "lazy";
      flag.decoding = "async";
      title.appendChild(flag);
    }
    var titleText = el("span", "");
    titleText.appendChild(el("p", "", copy().language));
    titleText.appendChild(el("h2", "", languageName(group.Code, group.Name)));
    title.appendChild(titleText);
    head.appendChild(title);
    head.appendChild(el("span", "", localizedBookCount(group.Count)));
    section.appendChild(head);
    var grid = el("div", "books-grid books-grid--language");
    (group.Items || []).slice(0, 4).forEach(function (item) {
      grid.appendChild(renderBookCard(item));
    });
    section.appendChild(grid);
    section.appendChild(link("books-more-link", group.MoreURL || group.URL, copy().more));
    return section;
  }

  function catalogFlag(languageCode) {
    var src = flagURLs[languageCode];
    if (!src) return null;
    var flag = el("img", "collection-language-flag books-catalog-flag");
    flag.alt = "";
    flag.width = 20;
    flag.height = 15;
    flag.decoding = "async";
    flag.src = src;
    return flag;
  }

  function catalogChip(id, label, path, selected, amount, unverified, languageCode) {
    var locked = !selected && amount === 0;
    var chip = locked ? el("button", "book-filter-chip") : link("book-filter-chip", path, "");
    chip.id = "books-chip-" + id;
    if (locked) {
      chip.type = "button";
      chip.setAttribute("aria-disabled", "true");
    }
    chip.classList.toggle("is-active", selected);
    if (selected) chip.setAttribute("aria-current", "true");
    var flag = catalogFlag(languageCode);
    if (flag) chip.appendChild(flag);
    var caption = el("bdi", "books-catalog-label", label);
    if (nativeLabels[languageCode]) caption.lang = languageCode;
    chip.appendChild(caption);
    if (unverified || typeof amount === "number") {
      var count = el("small", "books-catalog-count", unverified ? "—" : formatCount(amount));
      count.setAttribute("aria-hidden", "true");
      chip.setAttribute("aria-label", label + ", " + (unverified ? copy().unknownCount : localizedBookCount(amount)) +
        (locked ? ", " + copy().blockedChip : ""));
      chip.appendChild(count);
    }
    var marker = el("span", "books-catalog-check", selected ? "✓" : "");
    marker.setAttribute("aria-hidden", "true");
    chip.appendChild(marker);
    return chip;
  }

  function disclosure(key, id, labels) {
    var button = el("button", "books-catalog-toggle", labels[Number(expanded[key])]);
    button.type = "button";
    button.id = "books-toggle-" + key;
    button.setAttribute("aria-expanded", String(expanded[key]));
    button.setAttribute("aria-controls", id);
    button.addEventListener("click", function () {
      expanded[key] = !expanded[key];
      rerenderLocalized();
      focusCatalog(button.id);
    });
    return button;
  }

  function renderLanguageChooser() {
    var panel = el("section", "books-filter-panel books-catalog-languages");
    var heading = el("h2", "books-catalog-group-title", copy().textbookLanguage);
    heading.id = "books-language-heading";
    panel.setAttribute("aria-labelledby", heading.id);
    panel.appendChild(heading);
    var grid = el("div", "books-catalog-language-grid");
    grid.id = "books-catalog-language-grid";
    var limit = mobile.matches ? 6 : 13;
    languageCodes.forEach(function (code, index) {
      var path = buildPath(copyState({ language: code, page: 1 }));
      var chip = catalogChip("language-" + code, nativeLabels[code] || languageName(code), path,
        state.mode === "list" && code === state.language, undefined, false, code);
      chip.hidden = index >= limit && !expanded.language;
      grid.appendChild(chip);
    });
    panel.appendChild(grid);
    if (!expanded.language && languageCodes.indexOf(state.language) >= limit) {
      panel.appendChild(el("p", "books-current-language", languageName(state.language) + " ✓"));
    }
    panel.appendChild(disclosure("language", grid.id, copy().languageToggle));
    return panel;
  }

  function verifiedCount(value) {
    return Number.isSafeInteger(value) && value >= 0;
  }

  function countLine(label, value, id) {
    var line = el("p", "books-catalog-count-line");
    line.id = id;
    line.appendChild(el("span", "", label));
    line.appendChild(el("strong", "", verifiedCount(value) ? localizedBookCount(value) :
      listState === "loading" ? copy().calculating : copy().unknownCount));
    return line;
  }

  function renderCriteria(books, stale) {
    var filtered = state.query || state.purpose || state.year;
    var line = countLine(filtered ? copy().filteredCount : copy().resultCount, books.ResultTotal, "books-criteria-result");
    line.tabIndex = -1;
    line.setAttribute("aria-live", "polite");
    if (stale) line.appendChild(el("span", "books-catalog-stale", copy().stale));
    criteriaSlot.appendChild(line);
    var entries = [
      ["purpose", state.purpose, purposeName(state.purpose)],
      ["year", state.year, state.year && localizedYear(state.year)],
      ["sort", state.sort !== "featured" && state.sort, sortName(state.sort)],
      ["query", state.query, state.query]
    ].filter(function (entry) { return entry[1]; });
    criteriaSlot.classList.toggle("has-criteria", entries.length > 0);
    if (!entries.length) return;
    var selection = el("div", "books-catalog-selection");
    selection.setAttribute("aria-label", copy().applied);
    entries.forEach(function ([axis, , label]) {
      var clearState = { page: 1 };
      clearState[axis] = axis === "sort" ? "featured" : "";
      var chip = link("books-catalog-remove", buildPath(copyState(clearState)), "");
      chip.appendChild(el("bdi", "", label));
      var mark = el("span", "", "×");
      mark.setAttribute("aria-hidden", "true");
      chip.appendChild(mark);
      chip.id = "books-remove-" + axis;
      chip.dataset.booksFocus = line.id;
      chip.setAttribute("aria-label", copy().remove + " " + label);
      selection.appendChild(chip);
    });
    if (entries.filter(function ([axis]) { return axis !== "query"; }).length > 1) {
      var reset = link("books-catalog-reset", buildPath(copyState({ purpose: "", year: "", sort: "featured", page: 1 })), copy().reset);
      reset.dataset.booksFocus = line.id;
      selection.appendChild(reset);
    }
    criteriaSlot.appendChild(selection);
  }

  function renderCatalogShell(books, stale) {
    var list = state.mode === "list";
    shell.classList.toggle("books-filter-design", list);
    nativeLanguages.hidden = true;
    defaultTitle.hidden = list;
    listTitle.hidden = !list;
    criteriaSlot.hidden = !list;
    if (!list) criteriaSlot.classList.remove("has-criteria");
    clear(criteriaSlot);
    clear(languagesSlot);
    if (state.mode !== "detail") languagesSlot.appendChild(renderLanguageChooser());
    if (!list) return;
    clear(listTitle);
    var flag = catalogFlag(state.language);
    if (flag) {
      var badge = el("span", "books-catalog-title-flag");
      badge.appendChild(flag);
      listTitle.appendChild(badge);
    }
    var title = el("div", "");
    title.appendChild(el("h1", "", copy().listTitle.replace("{language}", languageName(state.language, copy().genericLanguage))));
    title.appendChild(countLine(copy().languageTotal, books.LanguageTotal, "books-language-total"));
    listTitle.appendChild(title);
    renderCriteria(books, stale);
  }

  function renderList(payload) {
    setStatus("");
    clear(root);
    var books = payload.books || {};
    if (verifiedCount(books.ResultTotal) && Number.isSafeInteger(books.PageSize) && books.PageSize > 0) {
      var lastPage = Math.max(1, Math.ceil(books.ResultTotal / books.PageSize));
      if (state.page > lastPage) {
        history.replaceState(history.state, "", buildPath(copyState({ page: lastPage })));
        load();
        return;
      }
    }
    renderCatalogShell(books, payload.stale);
    root.appendChild(renderFilters(books));
    var heading = el("h2", "books-result-heading", copy().resultHeading);
    heading.id = "books-result-heading";
    heading.tabIndex = -1;
    root.appendChild(heading);
    var list = el("div", "books-list");
    var items = books.Items || [];
    if (!items.length) {
      list.appendChild(el("p", "books-empty", books.ResultTotal === 0 ? copy().empty : copy().unknownCount));
    } else {
      items.forEach(function (item) { list.appendChild(renderBookListItem(item)); });
    }
    root.appendChild(list);
    if (verifiedCount(books.ResultTotal)) root.appendChild(renderPagination(books, books.Page || state.page || 1));
  }

  function renderFilters(books) {
    var panel = el("section", "books-filter-panel books-catalog-filter");
    panel.setAttribute("aria-label", copy().filtersAria);
    panel.appendChild(renderFilterRow("purpose", copy().purpose, ["", ...purposeCodes], books.PurposeFilters, Array.isArray(books.PurposeFilters), 4));
    panel.appendChild(renderYearFilter(books));
    panel.appendChild(renderFilterRow("sort", copy().sort, ["featured", "recent", "title"]));
    return panel;
  }

  function filterRow(label) {
    var row = el("div", "books-catalog-row");
    var head = el("div", "books-catalog-row-head");
    head.appendChild(el("h3", "", label));
    var body = el("div", "books-catalog-row-body");
    row.append(head, body);
    return { row: row, head: head, body: body };
  }

  function renderFilterRow(axis, label, codes, filters, complete, limit) {
    var layout = filterRow(label);
    var grid = el("div", "books-catalog-options books-catalog-options--" + axis);
    grid.id = "books-axis-" + axis;
    if (mobile.matches && limit) {
      layout.head.appendChild(disclosure(axis, grid.id, copy().purposeToggle));
    }
    layout.body.appendChild(grid);
    var observed = new Map((filters || []).map(function (filter) { return [filter.Code, filter.Count]; }));
    codes.forEach(function (code, index) {
      var changes = { page: 1 };
      changes[axis] = code;
      var name = axis === "sort" ? sortName(code) : code ? purposeName(code) : copy().all;
      var counted = Boolean(code && axis !== "sort");
      var available = counted && (observed.has(code) || complete);
      var chip = catalogChip(axis + "-" + (code || "all"), name, buildPath(copyState(changes)),
        state[axis] === code, available ? observed.get(code) || 0 : undefined, counted && !available);
      chip.hidden = mobile.matches && limit > 0 && index >= limit && !expanded[axis];
      grid.appendChild(chip);
    });
    return layout.row;
  }

  function renderYearFilter(books) {
    var layout = filterRow(copy().year);
    layout.head.firstElementChild.id = "books-year-heading";
    var group = el("form", "books-year-filter");
    group.noValidate = true;
    group.setAttribute("aria-labelledby", "books-year-heading");

    var filters = books.YearFilters || [];
    var years = filters.map(function (filter) { return Number(filter.Code); })
      .filter(function (value) { return Number.isInteger(value) && value > 0; });
    var now = new Date().getUTCFullYear();
    var min = years.length ? Math.min(...years) : now - 11;
    var max = years.length ? Math.max(...years) : now;
    var selected = /^(\d{4})(?:-(\d{4}))?$/.exec(state.year);
    var low = selected && Number(selected[1]) || min;
    var high = selected && Number(selected[2] || selected[1]) || max;

    var timeline = el("div", "books-year-timeline");
    var slider = el("div", "books-year-slider");
    var lower = el("input", "books-year-range");
    var upper = el("input", "books-year-range");
    [lower, upper].forEach(function (input, index) {
      input.type = "range";
      input.id = index ? "books-year-to-slider" : "books-year-from-slider";
      input.setAttribute("aria-label", index ? copy().yearTo : copy().yearFrom);
    });
    slider.append(lower, upper);
    var endpoints = el("div", "books-year-endpoints");
    var left = el("span", "");
    var right = el("span", "");
    endpoints.setAttribute("aria-hidden", "true");
    endpoints.append(left, right);
    timeline.append(slider, endpoints);

    var fields = el("div", "books-year-fields");
    var numbers = [copy().yearFrom, copy().yearTo].map(function (name, index) {
      var field = el("label", "books-year-field", name);
      var number = el("input", "");
      number.type = "number";
      number.min = "1";
      number.max = "9999";
      number.step = "1";
      number.inputMode = "numeric";
      number.id = index ? "books-year-to" : "books-year-from";
      field.appendChild(number);
      fields.appendChild(field);
      return number;
    });
    var apply = el("button", "books-year-apply", copy().applyYear);
    apply.id = "books-year-apply";
    apply.type = "submit";
    fields.appendChild(apply);
    var error = el("p", "books-year-error");
    error.setAttribute("role", "status");
    error.id = "books-year-error";
    numbers.forEach(function (input) { input.setAttribute("aria-describedby", error.id); });

    function updateSlider() {
      var leftEnd = Math.min(min, low);
      var rightEnd = Math.max(max, high);
      if (leftEnd === rightEnd) {
        if (leftEnd > 1) leftEnd--;
        else rightEnd++;
      }
      [lower, upper].forEach(function (input) {
        input.min = leftEnd;
        input.max = rightEnd;
      });
      lower.value = low;
      upper.value = high;
      lower.style.zIndex = low === rightEnd ? "2" : "";
      slider.style.setProperty("--year-from", (low - leftEnd) / (rightEnd - leftEnd) * 100 + "%");
      slider.style.setProperty("--year-to", (high - leftEnd) / (rightEnd - leftEnd) * 100 + "%");
      left.textContent = leftEnd;
      right.textContent = rightEnd;
    }

    function updateNumbers() {
      numbers[0].value = low;
      numbers[1].value = high;
      numbers.forEach(function (input) { input.removeAttribute("aria-invalid"); });
      error.textContent = "";
    }

    function readNumbers() {
      var from = numbers[0].valueAsNumber;
      var to = numbers[1].valueAsNumber;
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > 9999 || from > to) return false;
      low = from;
      high = to;
      updateSlider();
      numbers.forEach(function (input) { input.removeAttribute("aria-invalid"); });
      error.textContent = "";
      return true;
    }

    lower.addEventListener("input", function () {
      low = Math.min(lower.valueAsNumber, high);
      updateSlider();
      updateNumbers();
    });
    upper.addEventListener("input", function () {
      high = Math.max(upper.valueAsNumber, low);
      updateSlider();
      updateNumbers();
    });
    numbers.forEach(function (input) { input.addEventListener("input", readNumbers); });
    group.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!readNumbers()) {
        error.textContent = copy().invalidYearRange;
        numbers.forEach(function (input) { input.setAttribute("aria-invalid", "true"); });
        return;
      }
      var year = String(low).padStart(4, "0");
      if (low !== high) year += "-" + String(high).padStart(4, "0");
      navigate(buildPath(copyState({ year: year, page: 1 })), apply.id);
    });
    updateSlider();
    updateNumbers();
    group.append(timeline, fields, error);
    layout.body.appendChild(group);

    var options = el("div", "books-catalog-options books-year-options");
    options.appendChild(catalogChip("year-all", copy().all, buildPath(copyState({ year: "", page: 1 })), !state.year));
    var unknown = filters.find(function (item) { return item.Code === "unknown"; });
    var count = books.YearCountsKnown ? (unknown ? unknown.Count : 0) : undefined;
    options.appendChild(catalogChip("year-unknown", copy().unknownYear, buildPath(copyState({ year: "unknown", page: 1 })),
      state.year === "unknown", count, !books.YearCountsKnown));
    layout.body.appendChild(options);
    return layout.row;
  }

  function renderPagination(books, page) {
    var nav = el("nav", "books-pagination");
    nav.setAttribute("aria-label", copy().paginationAria);
    if (books.PrevURL) nav.appendChild(link("site-menu-action", books.PrevURL, copy().previous));
    nav.appendChild(el("span", "", String(page || 1)));
    if (books.NextURL) nav.appendChild(link("site-menu-action", books.NextURL, copy().next));
    return nav;
  }

  function renderDetail(payload) {
    setStatus("");
    clear(root);
    var item = payload.book || {};
    var article = el("article", "book-detail");
    var back = link("books-back-link books-catalog-back", returnPath || (item.TargetLanguageCode ? "/books/" + encodeSegment(item.TargetLanguageCode) + "/" : "/books/"), "");
    var backIcon = el("span", "books-catalog-back-icon", "←");
    backIcon.setAttribute("aria-hidden", "true");
    back.append(backIcon, el("span", "", copy().back));
    back.dataset.booksBack = "";
    article.appendChild(back);
    var grid = el("div", "book-detail-grid");
    var cover = el("div", "book-cover");
    if (item.Image) {
      var img = el("img", "");
      img.src = item.Image;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      cover.appendChild(img);
    } else {
      cover.appendChild(el("span", "", copy().coverFallback));
    }
    grid.appendChild(cover);
    var body = el("div", "book-detail-body");
    body.appendChild(el("p", "book-source", [languageName(item.TargetLanguageCode, item.TargetLanguageName), purposeName(item.TargetPurposeCode, item.TargetPurposeName)].filter(Boolean).join(" · ") || copy().sourceFallback));
    var title = el("h2", "", item.Title || copy().detailFallback);
    title.id = "books-detail-heading";
    title.tabIndex = -1;
    body.appendChild(title);
    body.appendChild(el("p", "book-meta", bookAuthorDisplayText(item.AuthorPublisherLine) || copy().sourceFallback));
    if (item.Description) body.appendChild(el("p", "book-description", item.Description));
    body.appendChild(renderFacts(item));
    body.appendChild(renderMarketplaces(item));
    grid.appendChild(body);
    article.appendChild(grid);
    root.appendChild(article);
  }

  function renderFacts(item) {
    var facts = el("dl", "book-facts");
    addFact(facts, copy().isbn, item.ISBN);
    var area = isbnRegistrationArea(item.ISBN);
    if (area) addFact(facts, copy().isbnArea, area, copy().isbnAreaHelp);
    addFact(facts, copy().pubdate, item.Pubdate);
    addFact(facts, copy().publisher, item.Publisher);
    addFact(facts, copy().author, bookAuthorDisplayText(item.Author));
    return facts;
  }

  function bookAuthorDisplayText(value) {
    var text = String(value || "");
    if (text.indexOf("^") < 0) return text;
    return text.split("^").map(function (part) { return part.trim(); }).filter(Boolean).join(", ");
  }

  function isbnRegistrationArea(value) {
    var digits = String(value || "").replace(/[\s-]/g, "");
    if (!/^97[89][0-9]{10}$/.test(digits)) return "";
    var sum = 0;
    for (var i = 0; i < digits.length; i++) {
      sum += Number(digits.charAt(i)) * (i % 2 ? 3 : 1);
    }
    if (sum % 10 !== 0) return "";
    for (var j = 0; j < isbnRegistrationGroups.length; j++) {
      var group = isbnRegistrationGroups[j];
      if (digits.indexOf(group.prefix) === 0) {
        var name = group.names[currentUILanguage()];
        return name + " (" + group.prefix.slice(0, 3) + "-" + group.prefix.slice(3) + ")";
      }
    }
    return "";
  }

  function addFact(parent, label, value, help) {
    if (!value) return;
    var row = el("div", "");
    if (help) row.title = help;
    row.appendChild(el("dt", "", label));
    row.appendChild(el("dd", "", value));
    parent.appendChild(row);
  }

  function renderMarketplaces(item) {
    var wrap = el("div", "book-marketplaces");
    wrap.setAttribute("aria-label", copy().marketplacesAria);
    (item.Marketplaces || []).forEach(function (market) {
      var card = el("a", "book-marketplace-card" + (market.Affiliate ? " is-affiliate" : ""));
      card.href = market.URL || "#";
      card.target = "_blank";
      card.rel = market.Rel || "nofollow noopener";
      if (market.Logo) {
        var logo = el("img", "");
        logo.src = market.Logo;
        logo.alt = market.Name || "";
        logo.loading = "lazy";
        logo.decoding = "async";
        card.appendChild(logo);
      }
      card.appendChild(el("strong", "", market.Name || copy().bookstore));
      card.appendChild(el("span", "", copy().openStore));
      wrap.appendChild(card);
    });
    var notice = el("div", "book-marketplace-card book-marketplace-card--notice");
    var noticeImg = el("img", "");
    noticeImg.src = "https://cdn.jsdelivr.net/gh/statground/Statground_CDN@5f8f811181b3c850103b0eab7dc90719e66f0a10/images/common/affiliates/adpick.png";
    noticeImg.alt = copy().affiliateAlt;
    noticeImg.loading = "lazy";
    noticeImg.decoding = "async";
    notice.appendChild(noticeImg);
    wrap.appendChild(notice);
    return wrap;
  }

  function renderBookCard(item) {
    var card = link("book-card", item.DetailURL, "");
    card.appendChild(renderCover(item));
    card.appendChild(renderBookBody(item));
    return card;
  }

  function renderBookListItem(item) {
    var from = safeReturnPath(location.pathname);
    var target = item.DetailURL;
    if (target && from) target += "?from=" + encodeURIComponent(from);
    var card = link("book-card book-card--list", target, "");
    card.id = "books-item-" + (item.ISBN || item.UUID || "");
    card.appendChild(renderCover(item));
    card.appendChild(renderBookBody(item));
    return card;
  }

  function renderCover(item) {
    var cover = el("span", "book-card-cover");
    if (item.Image) {
      var img = el("img", "");
      img.src = item.Image;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      cover.appendChild(img);
    } else {
      cover.appendChild(el("span", "", copy().coverFallback));
    }
    return cover;
  }

  function renderBookBody(item) {
    var body = el("span", "book-card-body");
    if (item.TargetPurposeName || item.TargetPurposeCode) body.appendChild(el("em", "", purposeName(item.TargetPurposeCode, item.TargetPurposeName)));
    body.appendChild(el("strong", "", item.Title || copy().detailFallback));
    body.appendChild(el("span", "", bookAuthorDisplayText(item.AuthorPublisherLine) || copy().sourceFallback));
    if (item.Pubdate) body.appendChild(el("span", "book-card-date", item.Pubdate));
    if (item.Description) body.appendChild(el("small", "", item.Description));
    return body;
  }

  function copyState(overrides) {
    var next = {
      language: state.language,
      purpose: state.purpose,
      year: state.year,
      sort: state.sort || "featured",
      query: state.query,
      page: state.page || 1
    };
    Object.keys(overrides || {}).forEach(function (key) {
      next[key] = overrides[key];
    });
    return next;
  }

  function formatCount(value) {
    var n = Number(value || 0);
    if (!Number.isFinite(n)) return "0";
    return n.toLocaleString(copy().locale);
  }

  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var query = searchInput ? searchInput.value.trim() : "";
      var language = state.language || "all";
      var path = buildPath(copyState({ language: language, query: query, page: 1 }));
      navigate(path);
    });
  }

  document.addEventListener("click", function (event) {
    var target = event.target.closest("[data-books-link]");
    if (!target || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    var url = new URL(target.href, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith("/books/") || url.pathname.startsWith("/books/affiliate/")) return;
    event.preventDefault();
    if (target.hasAttribute("data-books-back") && returnPath && history.state?.booksFrom === returnPath) {
      history.back();
      return;
    }
    if (target.getAttribute("aria-current") === "true") return;
    navigate(url.pathname + url.search, target.dataset.booksFocus || target.id, Boolean(target.dataset.booksFocus));
  });

  history.scrollRestoration = "manual";
  window.addEventListener("popstate", function (event) {
    load({ focus: event.state?.booksFocus, scroll: event.state?.booksScroll });
  });
  window.addEventListener("pageshow", function (event) {
    if (event.persisted) load({ focus: document.activeElement.id, scroll: window.scrollY });
  });
  mobile.addEventListener("change", rerenderLocalized);
  window.addEventListener(languageChangeEvent, rerenderLocalized);
  window.addEventListener("storage", function (event) {
    if (event.key === preferenceKey) rerenderLocalized();
  });
  try {
    load();
  } catch (error) {
    renderError(error);
  }
})();
