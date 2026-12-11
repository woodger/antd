// Exercises real triggers and paused CSS phases through the public Tabs More settings.
import type { Page } from '@playwright/test';

export const tabsMoreCompletionProfiles = [
  'owner', 'internal', 'declined', 'initially-open', 'trigger-default', 'default-overridden',
  'released-request', 'default-motion', 'force-render', 'destroy', 'force-destroy',
  'motion', 'interrupted', 'unmounted', 'focus-delay', 'focus-cancelled', 'focus-open-only',
  'focus-unmounted'
] as const;
export type TabsMoreCompletionProfile = typeof tabsMoreCompletionProfiles[number];
export const tabsMoreCompletionViewport = { width: 1040, height: 720 };
export const tabsMoreCompletionCss = `
  .tabs-more-completion-enter-active,
  .tabs-more-completion-appear-active,
  .tabs-more-completion-leave-active {
    animation: tabs-more-completion-probe 60s both paused;
  }
  @keyframes tabs-more-completion-probe {
    from { opacity: 0.75; }
    to { opacity: 1; }
  }
`;

/** Supplies the same owner settings to the React and Svelte fixtures. */
export function getTabsMoreCompletionOptions(profile: TabsMoreCompletionProfile) {
  const animated = ['motion', 'interrupted', 'unmounted', 'default-motion'].includes(profile);
  const focus = profile.startsWith('focus-');
  const defaults = ['internal', 'trigger-default', 'default-overridden', 'default-motion'];
  return {
    animated,
    focus,
    destroy: animated || profile === 'destroy' || profile === 'force-destroy',
    force: profile === 'force-render' || profile === 'force-destroy',
    initiallyOpen: profile === 'initially-open',
    initialTriggerOpen: defaults.includes(profile),
    control: profile === 'internal' ? 'internal'
      : profile === 'trigger-default' ? 'trigger' : 'controlled',
    accept: profile !== 'declined' && profile !== 'released-request',
    focusDelay: focus ? 0.42 : undefined,
    blurDelay: focus ? 0.48 : undefined,
    openOnly: profile === 'focus-open-only'
  } as const;
}

type FocusStep = 'focus' | 'blur' | 'focus-cancel' | 'blur-cancel' | 'after-delay';
type CompletionStep = FocusStep | 'open' | 'close' | 'trigger' | 'replace' | 'unmount' | 'release'
  | 'default-off' | 'child-end' | 'enter-ready' | 'leave-ready' | 'end';

const steps: Record<TabsMoreCompletionProfile, readonly CompletionStep[]> = {
  owner: ['trigger', 'close', 'open', 'trigger'],
  internal: ['trigger', 'trigger'],
  declined: ['trigger', 'trigger', 'open', 'trigger', 'close'],
  'initially-open': ['trigger', 'open'],
  'trigger-default': ['default-off', 'trigger', 'trigger', 'trigger'],
  'default-overridden': ['release', 'trigger', 'trigger'],
  'released-request': ['trigger', 'release', 'trigger', 'trigger'],
  'default-motion': ['release', 'leave-ready', 'end'],
  'force-render': ['trigger', 'close'],
  'destroy': ['trigger', 'close', 'open', 'trigger'],
  'force-destroy': ['trigger', 'close'],
  motion: ['open', 'enter-ready', 'child-end', 'replace', 'end', 'close', 'leave-ready', 'end'],
  interrupted: ['open', 'enter-ready', 'close', 'leave-ready', 'open', 'enter-ready', 'end',
    'close', 'leave-ready', 'end'],
  unmounted: ['open', 'enter-ready', 'unmount'],
  'focus-delay': ['focus', 'replace', 'after-delay', 'blur', 'after-delay'],
  'focus-cancelled': ['focus-cancel', 'after-delay', 'focus', 'after-delay', 'blur-cancel',
    'after-delay', 'blur', 'after-delay'],
  'focus-open-only': ['focus-cancel', 'after-delay', 'close'],
  'focus-unmounted': ['focus', 'unmount', 'after-delay']
};

export interface TabsMoreCompletionEvent {
  event: 'request' | 'after';
  listener: 'initial' | 'replacement';
  open: boolean;
  mounted: boolean;
  painted: boolean;
}

export interface TabsMoreCompletionFrame {
  step: string;
  mounted: boolean;
  painted: boolean;
  motion: boolean;
  events: TabsMoreCompletionEvent[];
}

/** Records the content and event order without comparing framework placeholders. */
export async function observeTabsMoreCompletion(page: Page, profile: TabsMoreCompletionProfile) {
  const frames: TabsMoreCompletionFrame[] = [];
  const trigger = page.locator('.ant-tabs-nav-more');
  const popup = page.locator('.tabs-more-completion-popup');
  const body = page.locator('#tabs-more-completion-body');
  const outside = page.locator('#tabs-more-completion-outside');
  let eventCount = 0;

  /** Samples the observable state after layout or within a pending focus request. */
  async function record(step: string, count = 8) {
    const frame = await page.evaluate(async count => {
      for (let index = 0; index < count; index++) {
        await new Promise(requestAnimationFrame);
      }

      const body = document.getElementById('tabs-more-completion-body');
      const popup = body?.closest('.tabs-more-completion-popup');
      const output = document.getElementById('tabs-more-completion-events');
      return {
        mounted: Boolean(body?.isConnected),
        painted: body?.checkVisibility() ?? false,
        motion: Array.from(popup?.classList ?? []).some(name =>
          /^tabs-more-completion-(?:appear|enter|leave)-active$/.test(name)),
        events: JSON.parse(output?.textContent ?? '[]') as TabsMoreCompletionEvent[]
      };
    }, count);

    frames.push({ step, ...frame, events: frame.events.slice(eventCount) });
    eventCount = frame.events.length;
  }

  /** Uses native focus/blur and verifies both the delay and its cancellation. */
  async function focusStep(step: FocusStep) {
    if (step === 'after-delay') {
      await page.waitForTimeout(620);
      await record(step);
      return;
    }

    if (step === 'focus') await trigger.focus();
    else if (step === 'blur') await outside.focus();
    else {
      await trigger.evaluate((node, first) => {
        const button = node as HTMLButtonElement;
        const outside = document.querySelector<HTMLInputElement>('#tabs-more-completion-outside');
        if (first) {
          button.focus();
          outside?.focus();
        }
        else {
          outside?.focus();
          button.focus();
        }
      }, step === 'focus-cancel');
    }
    await record(step, 1);
  }

  /** Completes only the surface's active phase. Child events get their own sample. */
  async function finishMotion(step: 'end' | 'child-end') {
    const target = step === 'end' ? popup : body;
    await target.dispatchEvent('animationend', { animationName: 'tabs-more-completion-probe' });
  }

  await trigger.waitFor();
  await record('initial');
  const options = getTabsMoreCompletionOptions(profile);
  for (const step of steps[profile]) {
    if (step === 'focus' || step === 'blur' || step === 'focus-cancel' || step === 'blur-cancel'
      || step === 'after-delay') {
      await focusStep(step);
      continue;
    }
    if (step === 'enter-ready') {
      await page.locator('.tabs-more-completion-enter-active, .tabs-more-completion-appear-active')
        .waitFor();
    }
    else if (step === 'leave-ready') {
      await page.locator('.tabs-more-completion-leave-active').waitFor();
    }
    else if (step === 'end' || step === 'child-end') await finishMotion(step);
    else if (step === 'trigger') await trigger.dispatchEvent('click');
    else await page.locator('#tabs-more-completion-' + step).dispatchEvent('click');

    // Active-phase steps sample animation rather than the browser's prepare frames.
    if (options.animated && (step === 'open' || step === 'close' || step === 'release')) continue;

    const early = options.focus && (step === 'replace' || step === 'unmount');
    await record(step, early ? 1 : 8);
  }
  return frames;
}
