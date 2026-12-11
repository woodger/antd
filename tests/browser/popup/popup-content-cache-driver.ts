// Observes real DOM nodes and drafts while the owner changes a closed popup.
import type { Page } from '@playwright/test';

export const popupCacheCases = [
  { id: 'dropdown-retained', widget: 'dropdown', lifecycle: 'retained', body: 'producer' },
  { id: 'dropdown-forced', widget: 'dropdown', lifecycle: 'forced', body: 'producer' },
  { id: 'dropdown-forced-destroy', widget: 'dropdown', lifecycle: 'forced-destroy', body: 'producer' },
  { id: 'dropdown-destroy', widget: 'dropdown', lifecycle: 'destroy', body: 'producer' },
  { id: 'dropdown-menu', widget: 'dropdown', lifecycle: 'retained', body: 'menu' },
  { id: 'tabs-retained', widget: 'tabs', lifecycle: 'retained', body: 'producer' },
  { id: 'tabs-forced', widget: 'tabs', lifecycle: 'forced', body: 'producer' },
  { id: 'tabs-forced-destroy', widget: 'tabs', lifecycle: 'forced-destroy', body: 'producer' },
  { id: 'tabs-destroy', widget: 'tabs', lifecycle: 'destroy', body: 'producer' },
  { id: 'tabs-menu', widget: 'tabs', lifecycle: 'retained', body: 'menu' },
  { id: 'tabs-overlay', widget: 'tabs', lifecycle: 'retained', body: 'overlay' }
] as const;

export type PopupCacheCase = typeof popupCacheCases[number];
type CacheAction =
  | 'open' | 'close' | 'close-edit' | 'edit' | 'replace' | 'fresh' | 'cached' | 'force' | 'unforce'
  | 'draft';

export interface PopupCacheFrame {
  action: CacheAction | 'initial';
  panelMounted?: boolean;
  content: { key: number; value: string; hidden: boolean; draft?: string; inPortal: boolean } | null;
}

/** Applies the same inputs to the source and to the selected native delegate. */
export function getPopupCacheOptions(profile: PopupCacheCase) {
  return {
    forceRender: profile.lifecycle === 'forced' || profile.lifecycle === 'forced-destroy',
    destroy: profile.lifecycle === 'destroy' || profile.lifecycle === 'forced-destroy'
  };
}

/** Exercises both dynamic cache switches and disposal of the retained DOM. */
function getActions(profile: PopupCacheCase): CacheAction[] {
  switch (profile.lifecycle) {
    case 'forced': return ['edit', 'fresh', 'cached', 'unforce', 'edit', 'open', 'draft', 'close', 'edit'];
    case 'forced-destroy':
      return ['edit', 'unforce', 'edit', 'force', 'open', 'draft', 'close', 'fresh', 'unforce',
        'edit', 'open', 'close'];
    case 'destroy': return ['fresh', 'edit', 'open', 'draft', 'close', 'edit', 'open'];
    default:
      if (profile.body === 'menu') return ['open', 'close-edit', 'edit', 'fresh', 'cached', 'edit', 'open'];
      return ['edit', 'open', 'draft', 'close-edit', 'edit', 'replace', 'fresh', 'cached', 'edit', 'open'];
  }
}

/** Records the popup after each command and preserves DOM identity in the report. */
export async function observePopupContentCache(page: Page, profile: PopupCacheCase) {
  const frames: PopupCacheFrame[] = [];
  const { destroy } = getPopupCacheOptions(profile);

  /** Lets browser effects and measurement complete without depending on a transition duration. */
  async function record(action: PopupCacheFrame['action']) {
    await page.evaluate(() => new Promise<void>(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    }));
    const { content, panelMounted } = await page.evaluate(() => {
      const panel = document.querySelector<HTMLElement>('.cache-probe-panel');
      const input = panel?.querySelector<HTMLInputElement>('[aria-label="Cache draft"]');
      const row = panel?.querySelector('.cache-probe-label');
      const option = row?.closest('[role="menuitem"],[role="option"]');
      const node = input ?? option ?? row;
      if (!panel || !node) return { panelMounted: Boolean(panel), content: null };

      const state = window as Window & { cacheProbeIdentities?: Map<Element, number> };
      const identities = state.cacheProbeIdentities ??= new Map();
      let key = identities.get(node);
      if (key === undefined) {
        key = identities.size + 1;
        identities.set(node, key);
      }

      const hiddenClass = Array.from(panel.classList).some(name => name.endsWith('-hidden'));
      return {
        panelMounted: true,
        content: {
          key,
          value: (input ? panel.textContent : row?.textContent)?.trim() ?? '',
          hidden: hiddenClass || !panel.checkVisibility(),
          ...(input ? { draft: input.value } : {}),
          inPortal: panel.closest('#cache-probe-portal') !== null
        }
      };
    });
    frames.push(destroy ? { action, content, panelMounted } : { action, content });
  }

  await page.locator('#cache-action-edit').waitFor({ state: 'attached' });
  await record('initial');
  for (const action of getActions(profile)) {
    if (action === 'draft') {
      await page.getByRole('textbox', { name: 'Cache draft' }).fill('Preserved draft');
    }
    else {
      // An owner update should not also click outside the panel or move keyboard focus.
      await page.locator('#cache-action-' + action).dispatchEvent('click');
    }
    await record(action);
  }
  return frames;
}
