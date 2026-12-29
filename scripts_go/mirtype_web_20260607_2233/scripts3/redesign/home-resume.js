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

  const resume = home.querySelector("[data-home-resume]");
  const continueLink = resume.querySelector("[data-home-resume-link]");
  const resumeTitle = resume.querySelector("[data-home-resume-heading]");
  const recentLabel = resume.querySelector("[data-home-resume-recent]");
  const startTitle = resume.querySelector("[data-home-resume-start-title]");
  const startAction = resume.querySelector("[data-home-resume-start-action]");
  const resumeImage = resume.querySelector("[data-home-resume-image]");
  const resumeIcon = resume.querySelector("[data-home-resume-icon]");
  let resumeRequest;
  function showStart() {
    continueLink.hidden = resumeTitle.hidden = recentLabel.hidden = resumeImage.hidden = true;
    continueLink.removeAttribute("href");
    resumeImage.parentElement.removeAttribute("data-home-image-ready");
    resumeImage.removeAttribute("src");
    resumeIcon.setAttribute("href", "#home-art-typing");
    startTitle.hidden = startAction.hidden = false;
  }
  function readingPath(raw) {
    if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return null;
    const url = localURL(raw);
    return url && /^\/(?:contents|study\/(?:line|mission|typing)|culture\/(?:literature|activities)|travel|learn|practice)\//.test(url.pathname) ? url : null;
  }
  function savedStudy() {
    try {
      const data = JSON.parse(localStorage.getItem(journalKey) || "{}");
      if (!Array.isArray(data.recent)) return null;
      for (const item of data.recent) {
        const url = readingPath(item?.path);
        if (!url) continue;
        const comic = url.pathname.match(/^\/contents\/comics\/\d+\/(ko|en|ru)\/$/);
        const savedLanguage = item.language || comic?.[1];
        if (savedLanguage !== activity()) continue;
        // Older readers recorded a preference-following URL. Validate the
        // saved edition itself so its default language cannot replace it.
        if (/^\/contents\/comics\/\d+\/$/.test(url.pathname)) url.pathname += savedLanguage + "/";
        return {url, dialogueVersion:item.dialogueVersion};
      }
    } catch (_) {}
    return null;
  }
  function resumeTopic(path, document) {
    if (document.querySelector("#comic-episode-title")) return "comics";
    if (/\/literature\/|^\/study\/line\//.test(path)) return "literature";
    if (/^\/culture\//.test(path)) return "culture";
    if (/^\/travel\//.test(path) || document.querySelector(".collection-hero[data-travel-art]")) return "travel";
    if (/\/grammar\/|^\/study\/mission\//.test(path)) return "grammar";
    if (/^\/practice\/game\//.test(path)) return "games";
    if (/^\/practice\/|^\/study\/typing\//.test(path)) return "typing";
    return /^\/(?:learn|contents)\//.test(path) ? "language" : "bookmark";
  }
  async function loadResume() {
    resumeRequest?.abort();
    showStart();
    const saved = savedStudy();
    if (!saved) return;
    const {url:locationToCheck, dialogueVersion} = saved;
    const controller = new AbortController();
    resumeRequest = controller;
    const lang = activity();
    try {
      // Use the same public reader as the original visit, including its
      // current publication, language, access rules and exact passage.
      const response = await fetch(locationToCheck, {
        cache:"no-store", credentials:"same-origin", headers:{"X-Statground-Synthetic-Probe":"true"},
        signal:AbortSignal.any([controller.signal, AbortSignal.timeout(4500)])
      });
      const destination = readingPath(new URL(response.url).pathname);
      if (!response.ok || !destination || new URL(response.url).origin !== location.origin) return;
      const html = await response.text();
      if (html.length > 2 * 1024 * 1024 || controller.signal.aborted || lang !== activity()) return;
      // A detached template does not fetch any of the reader's other media.
      const parsed = document.createElement("template");
      parsed.innerHTML = html;
      const detail = parsed.content;
      const anchor = locationToCheck.hash && decodeURIComponent(locationToCheck.hash.slice(1));
      const dialoguePage = detail.querySelector("[data-travel-dialogues]");
      const dialogue = dialoguePage?.querySelector("[data-dialogue-id]");
      if (dialogue && (!anchor || !dialogueVersion || dialoguePage.dataset.dialogueLanguage !== lang ||
          dialogue.getAttribute("data-dialogue-version-" + lang) !== dialogueVersion)) return;
      const heading = dialogue
        ? dialoguePage.querySelector('.dialogue-heading h1 [lang="' + lang + '"]')
        : detail.querySelector("#comic-episode-title, #library-title, [data-study-item] h1, .collection article h1, main h1");
      if (!heading?.textContent.trim() || (anchor && !detail.getElementById(anchor))) return;
      const topic = resumeTopic(destination.pathname, detail);
      const edition = detail.querySelector(".comic-reader[lang], .reading-edition[lang], [data-study-item][data-study-lang]");
      const actual = edition?.getAttribute("lang") || edition?.dataset.studyLang || dialoguePage?.dataset.dialogueLanguage;
      if (actual && actual !== lang) return;
      const art = detail.querySelector(".library-work-illustration img, .collection-hero img");
      const comicCover = topic === "comics" && detail.querySelector('meta[property="og:image"]')?.content;
      const names = heading.querySelector("[data-content-ko]");
      if (names) {
        for (const key of languages) resumeTitle.setAttribute("data-content-" + key, names.getAttribute("data-content-" + key) || heading.textContent.trim());
        translate(resumeTitle);
      } else {
        for (const key of languages) resumeTitle.removeAttribute("data-content-" + key);
        resumeTitle.textContent = heading.textContent.trim();
      }
      if (actual) resumeTitle.lang = actual;
      else resumeTitle.removeAttribute("lang");
      continueLink.href = locationToCheck.pathname + locationToCheck.search + locationToCheck.hash;
      resumeIcon.setAttribute("href", "#home-art-" + topic);
      putImage(resumeImage, comicCover || art?.getAttribute("src"), art?.alt, response.url);
      startTitle.hidden = startAction.hidden = true;
      resumeTitle.hidden = continueLink.hidden = recentLabel.hidden = false;
    } catch (_) {
      // The native start and practice links remain usable when a saved
      // position is absent, unavailable or no longer public.
    }
  }
  let requestedLanguage = activity();
  new MutationObserver(() => {
    if (resumeTitle.hasAttribute("data-content-ko")) translate(resumeTitle);
    if (requestedLanguage !== activity()) {
      requestedLanguage = activity();
      void loadResume();
    }
  }).observe(root, {attributes:true, attributeFilter:["lang", "data-activity-language"]});
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void loadResume(); });
  addEventListener("storage", event => { if (event.key === journalKey) void loadResume(); });
  addEventListener("pagehide", event => {
    resumeRequest?.abort();
    if (event.persisted) showStart();
  });
  addEventListener("pageshow", event => { if (event.persisted) void loadResume(); });
  void loadResume();
})();
