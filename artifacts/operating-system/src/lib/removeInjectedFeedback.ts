/**
 * Publishing can append an independent legacy control after the app HTML.
 * Remove that isolated surface defensively; the permanent switch is disabled
 * in Publishing > Engagement tools. Never touch the OpsFix auth provider.
 */
export function removeInjectedFeedback(): void {
  const selector = [
    "#replit-agent-inbox-widget",
    "#replit-agent-inbox-i18n-mirror",
    '[id^="replit-agent-inbox-widget-"]',
    'script[src^="https://replit-cdn.com/feedback-widget/"]',
  ].join(",");
  const remove = () => document.querySelectorAll(selector).forEach((element) => element.remove());
  remove();
  new MutationObserver(remove).observe(document.documentElement, { childList: true, subtree: true });
}
