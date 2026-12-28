/**
 * Tells components/effects/nav-progress.tsx that a page has been asked for.
 *
 * On the next task, because this runs inside the router's own transition: a state
 * change made here would wait with it, and only show once the page had arrived.
 */
export function onRouterTransitionStart(url: string) {
  window.setTimeout(() => window.dispatchEvent(new CustomEvent("page-asked-for", { detail: url })));
}
