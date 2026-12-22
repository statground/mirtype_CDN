(function () {
  'use strict';
  const root = document.querySelector('[data-admin-sitemap-watch]');
  if (!root) return;

  const panelSelector = '[data-admin-sitemap-status]';
  const pendingSelector = '[data-admin-sitemap-pending]';
  const indexSelector = '[data-admin-sitemap-index]';
  const delays = [750, 1500, 3000, 6000];
  let retries = 0, timer, active, stopped = false;
  const observer = new MutationObserver(schedule);

  function cancelTimer() {
    clearTimeout(timer);
    timer = undefined;
  }

  function stop() {
    stopped = true;
    cancelTimer();
    if (active) active.abort();
    observer.disconnect();
    root.replaceChildren();
  }

  function schedule() {
    if (stopped || document.hidden || !root.isConnected || active || timer !== undefined ||
        retries === delays.length || !root.querySelector(pendingSelector)) return;
    timer = setTimeout(() => {
      timer = undefined;
      if (document.hidden || stopped || !root.isConnected) return;
      retries++;
      refresh();
    }, delays[retries]);
  }

  async function refresh() {
    const panel = root.querySelector(panelSelector + pendingSelector);
    if (!panel) return;
    const request = new AbortController();
    active = request;
    const deadline = setTimeout(() => request.abort(), 8000);
    try {
      const response = await fetch('/admin/api/sitemaps/?view=status', {
        credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal: request.signal
      });
      if (stopped || request.signal.aborted || !root.isConnected) return;
      if (response.status === 401 || response.status === 403) {
        stop();
        const message = document.createElement('p');
        message.setAttribute('role', 'status');
        message.textContent = '관리자 권한을 다시 확인해 주세요.';
        root.appendChild(message);
        return;
      }
      if (response.status !== 200 || !response.headers.get('Content-Type')?.startsWith('text/html')) return;
      const html = await response.text();
      if (stopped || request.signal.aborted || document.hidden || !root.contains(panel) || html.length > 1024 * 1024) return;
      const parsed = new DOMParser().parseFromString(html, 'text/html');
      const incoming = parsed.body.firstElementChild;
      if (!incoming?.matches(panelSelector + ':not(' + pendingSelector + ')') || parsed.querySelector('script')) return;

      const expanded = new Set(Array.from(panel.querySelectorAll(indexSelector + '[open]'), item => item.dataset.adminSitemapIndex));
      const focused = document.activeElement?.closest('summary');
      const focusedName = panel.contains(focused) ? focused.parentElement.dataset.adminSitemapIndex : undefined;
      const scroll = panel.scrollLeft;
      let nextFocus;
      for (const item of incoming.querySelectorAll(indexSelector)) {
        item.open = expanded.has(item.dataset.adminSitemapIndex);
        if (item.dataset.adminSitemapIndex === focusedName) nextFocus = item.querySelector('summary');
      }
      panel.replaceWith(incoming);
      incoming.scrollLeft = scroll;
      nextFocus?.focus({preventScroll: true});
    } catch (_) {
      // The original partial panel and its refresh link remain visible.
    } finally {
      clearTimeout(deadline);
      active = undefined;
      schedule();
    }
  }

  observer.observe(root, {childList: true, subtree: true});
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelTimer();
      if (active) active.abort();
    } else {
      schedule();
    }
  });
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  schedule();
})();
