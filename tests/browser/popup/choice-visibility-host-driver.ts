// Воспроизводит одинаковые смены видимости и контейнера в React и Svelte.
import type { Page } from '@playwright/test';
import { settleDismissal } from './overlay-dismiss-host-driver.ts';

export type ChoiceFamily = 'Select' | 'AutoComplete' | 'TreeSelect' | 'Cascader';
type Phase = 'initial' | 'opened' | 'retained' | 'lazy';
type Mode = 'passive' | 'mount' | 'replace' | 'accept' | 'unmount';
type Action = 'escape' | 'outside' | 'blur' | 'trigger' | 'arrow-down';

interface Scenario {
  name: string;
  phase: Phase;
  mode: Mode;
  action: Action;
  provider?: true;
  custom?: true;
}

interface ChoiceProfile extends Scenario {
  family: ChoiceFamily;
  id: string;
}

const families: readonly ChoiceFamily[] = ['Select', 'AutoComplete', 'TreeSelect', 'Cascader'];
const scenarios: readonly Scenario[] = [
  { name: 'escape-initial-passive', phase: 'initial', mode: 'passive', action: 'escape' },
  { name: 'escape-initial-mount', phase: 'initial', mode: 'mount', action: 'escape' },
  { name: 'escape-opened-passive', phase: 'opened', mode: 'passive', action: 'escape' },
  { name: 'escape-opened-mount', phase: 'opened', mode: 'mount', action: 'escape' },
  { name: 'escape-replace-provider', phase: 'initial', mode: 'replace', action: 'escape', provider: true },
  { name: 'outside-mount', phase: 'initial', mode: 'mount', action: 'outside' },
  { name: 'outside-passive', phase: 'opened', mode: 'passive', action: 'outside' },
  { name: 'blur-mount', phase: 'initial', mode: 'mount', action: 'blur' },
  { name: 'trigger-mount', phase: 'initial', mode: 'mount', action: 'trigger' },
  { name: 'accept-close', phase: 'initial', mode: 'accept', action: 'escape' },
  { name: 'unmount', phase: 'initial', mode: 'unmount', action: 'escape' },
  { name: 'retained-passive', phase: 'retained', mode: 'passive', action: 'arrow-down' },
  { name: 'retained-mount', phase: 'retained', mode: 'mount', action: 'arrow-down' },
  { name: 'lazy-passive', phase: 'lazy', mode: 'passive', action: 'arrow-down' },
  { name: 'lazy-mount', phase: 'lazy', mode: 'mount', action: 'arrow-down' }
];

export const choiceVisibilityProfiles: readonly ChoiceProfile[] = [
  ...families.flatMap(family => scenarios.map(scenario => ({
    ...scenario, family, id: `${family.toLowerCase()}-${scenario.name}`
  }))),
  {
    id: 'select-retained-custom-mount', name: 'retained-custom-mount', family: 'Select',
    phase: 'retained', mode: 'mount', action: 'arrow-down', custom: true
  }
];

export const choiceVisibilityIds = {
  first: 'choice-visibility-one',
  second: 'choice-visibility-two',
  open: 'choice-visibility-open',
  close: 'choice-visibility-close',
  outside: 'choice-visibility-outside',
  events: 'choice-visibility-events',
  lookup: 'choice-visibility-lookup'
};
export const choiceVisibilityPanelClass = 'choice-visibility-panel';

/** Создаёт нужную историю открытия до пользовательского действия. */
export async function initializeChoiceVisibility(page: Page, profile: ChoiceProfile) {
  const editor = page.getByRole('combobox');
  const panel = page.locator('.' + choiceVisibilityPanelClass);
  await editor.waitFor();

  if (profile.phase === 'opened') {
    await page.locator('#' + choiceVisibilityIds.open).evaluate((button: HTMLButtonElement) => button.click());
  }
  if (profile.phase !== 'lazy') await panel.waitFor();
  if (profile.phase === 'retained') {
    await page.locator('#' + choiceVisibilityIds.close).evaluate((button: HTMLButtonElement) => button.click());
    await panel.waitFor({ state: 'hidden' });
  }
  await settleDismissal(page);
}

/** Меняет DOM-метку и фокус перед запросом, не меняя состояние самого компонента. */
export async function armChoiceVisibility(page: Page, profile: ChoiceProfile, index: number) {
  await page.getByRole('combobox').focus();
  await settleDismissal(page);
  await page.evaluate(({ ids, passive, second }) => {
    if (passive) {
      document.getElementById(ids.first)?.toggleAttribute('data-choice-visibility-target', !second);
      document.getElementById(ids.second)?.toggleAttribute('data-choice-visibility-target', second);
    }
    document.getElementById(ids.lookup)?.replaceChildren();
  }, { ids: choiceVisibilityIds, passive: profile.mode === 'passive', second: index === 0 });
  await settleDismissal(page);
}

/** Выполняет реальное действие на редакторе или соседней кнопке. */
export async function performChoiceVisibilityRequest(page: Page, action: Action) {
  const editor = page.getByRole('combobox');
  const outside = page.locator('#' + choiceVisibilityIds.outside);
  if (action === 'outside') await outside.click();
  else if (action === 'blur') await outside.focus();
  else if (action === 'trigger') await editor.click();
  else await editor.press(action === 'escape' ? 'Escape' : 'ArrowDown');
  await settleDismissal(page);
}

/** Считывает отрисованный список, редактор и журнал вызовов из текущего документа. */
export function readChoiceVisibility(page: Page) {
  return page.evaluate(({ ids, panelClass }) => {
    const editor = document.querySelector<HTMLInputElement>('input[role=combobox]');
    const panel = document.querySelector('.' + panelClass);
    const events = document.getElementById(ids.events)?.textContent ?? '[]';
    const lookup = document.getElementById(ids.lookup)?.textContent;
    const focus = document.activeElement;
    return {
      expanded: editor?.getAttribute('aria-expanded') ?? null,
      value: editor?.value ?? null,
      focused: editor !== null && focus === editor,
      popupVisible: Boolean(panel?.getClientRects().length),
      host: panel?.parentElement?.id || null,
      resolvedHosts: lookup ? lookup.split(' ') : [],
      requests: JSON.parse(events) as boolean[]
    };
  }, { ids: choiceVisibilityIds, panelClass: choiceVisibilityPanelClass });
}
