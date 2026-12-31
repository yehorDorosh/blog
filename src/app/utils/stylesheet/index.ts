/** Adds a <link> once; resolved against <base href> so it works for every locale. */
export function loadStylesheet(path: string) {
  const href = new URL(path, document.baseURI).href;
  const existing = document.querySelector<HTMLLinkElement>(
    `link[href="${href}"]`
  );
  if (existing) return Promise.resolve();

  return new Promise<void>((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    // A missing stylesheet must not block the feature; it just renders unstyled
    link.onload = link.onerror = () => resolve();
    document.head.appendChild(link);
  });
}
