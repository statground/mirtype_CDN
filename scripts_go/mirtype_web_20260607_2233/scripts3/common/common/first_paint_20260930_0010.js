(function () {
  "use strict";
  function load(mount) {
    var status = mount.previousElementSibling;
    var submit = mount.closest("form");
    submit = submit && submit.querySelector("[data-account-submit]");
    function message(text) { if (status) status.textContent = text; }
    fetch(mount.getAttribute("data-private-fragment"), {credentials: "same-origin", cache: "no-store"}).then(function (response) {
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) { mount.innerHTML = ""; mount.disabled = true; if (submit) submit.disabled = true; }
        throw new Error("정보를 불러오지 못했습니다. 다시 시도해 주세요.");
      }
      return response.text();
    }).then(function (html) {
      mount.innerHTML = html;
      mount.disabled = false;
      if (submit) submit.disabled = false;
      message("");
      if (window.MirtypeShellLocale) window.MirtypeShellLocale.apply();
    }).catch(function (error) {
      message(error.message);
      if (status) {
        var retry = document.createElement("button");
        retry.type = "button"; retry.className = "site-menu-action"; retry.textContent = "다시 시도";
        retry.addEventListener("click", function () { message("불러오는 중입니다."); load(mount); });
        status.appendChild(retry);
      }
    });
  }
  document.querySelectorAll("[data-private-fragment]").forEach(load);
  const menus = Array.from(document.querySelectorAll("[data-session-shell]"), menu => ({
    menu, guest: Array.from(menu.childNodes)
  }));
  if (!menus.length) return;
  let showingMember = false;
  let needsSession = true;
  let sessionRequest = null;

  function refreshLocale() {
    if (window.MirtypeShellLocale) window.MirtypeShellLocale.apply();
  }

  function showGuest() {
    if (!showingMember) return;
    showingMember = false;
    for (const {menu, guest} of menus) menu.replaceChildren(...guest);
    refreshLocale();
  }

  function accountLink(href, text, key) {
    const link = document.createElement("a");
    link.href = href;
    link.textContent = text;
    link.className = "site-menu-action";
    if (key) link.setAttribute("data-shell-i18n", key);
    return link;
  }

  async function refreshSession() {
    if (!needsSession || sessionRequest || document.hidden) return;
    needsSession = false;
    const request = new AbortController();
    sessionRequest = request;
    const deadline = setTimeout(() => request.abort(), 4000);
    try {
      const response = await fetch("/account/ajax_get_userinfo/", {
        credentials: "same-origin", cache: "no-store", signal: request.signal
      });
      if (!response.ok) return;
      const user = await response.json();
      if (sessionRequest !== request || request.signal.aborted || !user || !user.uuid) return;
      for (const {menu} of menus) {
        const links = [accountLink("/myinfo/", user.name || "내 정보")];
        if (user.is_admin === true) links.push(accountLink("/admin/", "Admin"));
        links.push(accountLink("/account/logout/", "로그아웃", "account.logout"));
        menu.replaceChildren(...links);
      }
      showingMember = true;
      refreshLocale();
    } catch (_) {
      // Leave the public navigation usable while session authority is unavailable.
    } finally {
      clearTimeout(deadline);
      if (sessionRequest === request) sessionRequest = null;
    }
  }

  function retireSession() {
    const previous = sessionRequest;
    sessionRequest = null;
    needsSession = true;
    if (previous) previous.abort();
    showGuest();
  }

  function afterPaint() {
    requestAnimationFrame(() => requestAnimationFrame(refreshSession));
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) retireSession();
    else afterPaint();
  });
  window.addEventListener("pagehide", retireSession);
  window.addEventListener("pageshow", event => {
    if (event.persisted) afterPaint();
  });
  afterPaint();
})();
