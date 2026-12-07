// Embeds the fixture and its separate portal surfaces in a single shadow tree.
import type { Page } from '@playwright/test';

/** Mirrors styles installed when lazy popup content renders and provides a local outside target. */
export async function prepareShadowPortal(
  page: Page,
  options: { hostId: string; containerAttribute: string; outsideLabel: string; }
) {
  await page.evaluate(({ hostId, containerAttribute, outsideLabel }) => {
    const app = document.getElementById('app');
    if (!app) {
      throw new Error('The popup fixture has no application root');
    }

    const host = document.createElement('div');
    host.id = hostId;
    const root = host.attachShadow({ mode: 'open' });
    const portal = document.createElement('div');
    portal.setAttribute(containerAttribute, '');
    const outside = document.createElement('button');
    outside.type = 'button';
    outside.textContent = outsideLabel;
    outside.style.position = 'fixed';
    outside.style.left = '1040px';
    outside.style.top = '820px';
    const styles = document.createElement('div');
    root.append(styles, app, portal, outside);
    document.body.append(host);

    /** Copies the authored fixture CSS and the component styles added on first opening. */
    function mirrorStyles() {
      const sourceStyles = document.head.querySelectorAll('style');
      const copied = Array.from(sourceStyles, style => style.cloneNode(true));
      styles.replaceChildren(...copied);
    }

    mirrorStyles();
    const observer = new MutationObserver(mirrorStyles);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    window.addEventListener('pagehide', () => observer.disconnect(), { once: true });
  }, options);
}
