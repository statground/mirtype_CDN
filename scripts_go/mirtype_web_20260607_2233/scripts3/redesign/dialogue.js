(() => {
  const page = document.querySelector("[data-travel-dialogues]");
  const controls = page?.querySelector("[data-dialogue-controls]");
  if (!controls || controls.dataset.ready) return;

  const root = document.documentElement;
  const rows = Array.from(page.querySelectorAll(".dialogue-lines > div"));
  const listen = controls.querySelector("[data-listen-all]");
  const repeat = rows.map(row => row.querySelector("[data-listen-line]"));
  const speed = controls.querySelector("select");
  const error = controls.querySelector('[role="status"]');
  const audio = new Audio();
  const language = () => page.dataset.dialogueLanguage || root.dataset.activityLanguage || "ko";
  let playbackLanguage = language();
  let active, sequence = 0, deadline;

  function stop() {
    ++sequence;
    clearTimeout(deadline);
    audio.onended = audio.onerror = audio.onplaying = null;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    rows.forEach(row => row.classList.remove("speaking"));
    if (active) active.setAttribute("aria-pressed", "false");
    active = null;
    error.hidden = true;
  }

  function playLine(index, lang, backup = false) {
    const id = ++sequence;
    const source = repeat[index].getAttribute("data-audio-" + lang);
    const fail = () => {
      if (id !== sequence) return;
      if (!backup && source) {
        playLine(index, lang, true);
        return;
      }
      stop();
      error.hidden = false;
    };

    clearTimeout(deadline);
    if (!source) return fail();
    rows.forEach((row, i) => row.classList.toggle("speaking", i === index));
    audio.onended = () => {
      if (id !== sequence) return;
      if (active === listen && index + 1 < rows.length && lang === language()) {
        playLine(index + 1, lang);
      } else {
        stop();
      }
    };
    audio.onerror = fail;
    audio.onplaying = () => {
      if (id !== sequence) return;
      clearTimeout(deadline);
      page.dispatchEvent(new CustomEvent("mirtype:dialogueplaying", {detail:{
        language: lang, anchor: repeat[index].getAttribute("aria-describedby")
      }}));
    };
    deadline = setTimeout(fail, 12000);
    audio.src = backup ? source.replace("https://cdn.jsdelivr.net/gh/statground/mirtype_CDN@",
      "https://raw.githubusercontent.com/statground/mirtype_CDN/") : source;
    audio.playbackRate = Number(speed.value);
    audio.play().catch(fail);
  }

  function toggle(button, index) {
    const wasPlaying = active === button;
    stop();
    if (wasPlaying) return;
    active = button;
    button.setAttribute("aria-pressed", "true");
    playbackLanguage = language();
    playLine(index, playbackLanguage);
  }

  listen.addEventListener("click", () => toggle(listen, 0));
  repeat.forEach((button, i) => {
    button.addEventListener("click", () => toggle(button, i));
    button.hidden = false;
  });
  speed.addEventListener("change", () => { audio.playbackRate = Number(speed.value); });
  // Navigation can reapply the preference while the first clip is loading.
  const observer = new MutationObserver(() => {
    const next = language();
    if (next === playbackLanguage) return;
    playbackLanguage = next;
    stop();
  });
  observer.observe(page, {attributes: true, attributeFilter: ["data-dialogue-language"]});
  observer.observe(root, {attributes: true, attributeFilter: ["data-activity-language"]});
  window.addEventListener("pagehide", stop);
  page.addEventListener("keydown", event => { if (event.key === "Escape" && active) stop(); });
  controls.dataset.ready = "true";
  controls.hidden = false;
})();
