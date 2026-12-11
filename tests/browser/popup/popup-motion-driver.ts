// Records callbacks at the two motion nodes and reads stable visibility after each owner change.
import type { Page } from '@playwright/test';
import type { TooltipProps } from '@woodger/antd';

export const popupMotionReferenceProfiles = [
  'tooltip', 'popover', 'popconfirm', 'slider', 'typography', 'shared', 'clear', 'skip-appear',
  'remove-on-leave', 'destroy-on-hidden', 'force-render', 'override-force-render', 'motion-force',
  'immediate-leave', 'shared-prepare-only'
] as const;
export const popupMotionProfiles = [
  ...popupMotionReferenceProfiles, 'end-veto', 'shared-tail'
] as const;

export type PopupMotionReferenceProfile = typeof popupMotionReferenceProfiles[number];
export type PopupMotionProfile = typeof popupMotionProfiles[number];
type Phase = 'appear' | 'enter' | 'leave';
type Hooks = NonNullable<TooltipProps['popupMotion']>;
type EndEvent = Parameters<NonNullable<Hooks['onAppearEnd']>>[1];
export type MotionEntry = {
  part: 'panel' | 'background' | 'override' | 'owner';
  step: string;
  open?: boolean;
  deadline?: boolean;
  style?: Readonly<Record<string, string>>;
};

/** A supported source panel is either controlled or opened by the shared trigger's hover. */
export function isSharedMotion(profile: PopupMotionProfile) {
  return profile === 'shared' || profile === 'shared-prepare-only' || profile === 'shared-tail';
}

/** Distinguishes a preliminary hidden render from a visible first mount. */
export function startsPopupMotionOpen(profile: PopupMotionProfile) {
  return !profile.includes('force') && profile !== 'immediate-leave' && !isSharedMotion(profile);
}

/** Each hook runs on its real DOM node, even when alignment has two separate surfaces. */
export function createPopupMotionHooks(profile: PopupMotionProfile, emit: (entry: MotionEntry) => void): Hooks {
  /** Identifies the source sibling and the native background by their common class. */
  function part(node: HTMLElement) {
    return [...node.classList].some(name => name.endsWith('-unique-container'))
      ? 'background' : 'panel';
  }

  /** Captures only phase classes and inline values that can be compared in both implementations. */
  function readStyle(node: HTMLElement) {
    return {
      phase: [...node.classList].filter(name => name.startsWith('direct-motion-')).join(' '),
      opacity: node.style.opacity,
      paddingLeft: node.style.paddingLeft,
      width: node.style.width,
      transition: node.style.transition,
      zIndex: node.style.zIndex
    };
  }

  /** Reports whether the owner's preparation is reached for this node. */
  function prepare(phase: Phase) {
    return (node: HTMLElement) => {
      emit({ part: part(node), step: `${phase}-prepare` });
    };
  }

  /** Records start and installs styles below the author's popup dimensions. */
  function start(phase: Phase) {
    return (node: HTMLElement) => {
      emit({ part: part(node), step: `${phase}-start` });
      return { opacity: 0.2, width: 128, paddingLeft: 9, zIndex: 900 };
    };
  }

  /** Reads the start frame before returning the styles for the active phase. */
  function active(phase: Phase) {
    return (node: HTMLElement) => {
      emit({ part: part(node), step: `${phase}-active`, style: readStyle(node) });
      return { opacity: 0.75, width: 130, paddingLeft: 10, zIndex: 901 };
    };
  }

  /** Uses the deadline unless the native test explicitly waits for a root DOM event. */
  function end(phase: Phase) {
    return (node: HTMLElement, event: EndEvent) => {
      const surface = part(node);
      const deadline = 'deadline' in event;
      emit({ part: surface, step: `${phase}-end`, deadline, style: readStyle(node) });
      if (profile === 'end-veto' && deadline) {
        return false;
      }
      if (profile === 'shared-tail' && phase === 'leave' && surface === 'background' && deadline) {
        return false;
      }
    };
  }

  const motion: Hooks = {
    motionName: profile === 'shared-prepare-only' ? '' : {
      appear: 'direct-motion-appear', appearStart: 'direct-motion-appear-start',
      appearActive: 'direct-motion-appear-active', enter: 'direct-motion-enter',
      enterStart: 'direct-motion-enter-start', enterActive: 'direct-motion-enter-active',
      leave: 'direct-motion-leave', leaveStart: 'direct-motion-leave-start',
      leaveActive: 'direct-motion-leave-active'
    },
    motionDeadline: 70,
    onAppearPrepare: prepare('appear'),
    onEnterPrepare: prepare('enter'),
    onLeavePrepare: prepare('leave'),
    onAppearStart: start('appear'),
    onEnterStart: start('enter'),
    onLeaveStart: start('leave'),
    onAppearActive: active('appear'),
    onEnterActive: active('enter'),
    onLeaveActive: active('leave'),
    onAppearEnd: end('appear'),
    onEnterEnd: end('enter'),
    onLeaveEnd: end('leave'),
    // The background has its own internal visibility callback.
    onVisibleChanged: open => emit({ part: 'override', step: 'settled', open })
  };
  if (profile === 'skip-appear') {
    motion.motionAppear = false;
    motion.motionEnter = false;
    motion.motionLeave = false;
  }
  if (profile === 'remove-on-leave') {
    motion.removeOnLeave = true;
  }
  if (profile === 'motion-force') {
    motion.forceRender = true;
  }
  if (profile === 'override-force-render') {
    motion.forceRender = false;
  }
  if (profile === 'immediate-leave') {
    motion.motionLeaveImmediately = true;
  }
  if (profile === 'force-render') {
    motion.leavedClassName = 'motion-probe-hidden';
  }

  return motion;
}

/** Reads the actual attached popup, including when only its hidden native shell is present. */
export async function readPopupMotion(page: Page, profile: PopupMotionProfile) {
  const content = profile === 'slider' ? '42' : 'Motion payload';
  return page.evaluate(expected => {
    const node = document.querySelector<HTMLElement>('.motion-surface-probe');
    const events = document.querySelector('#motion-events')?.textContent ?? '[]';
    const trace: MotionEntry[] = JSON.parse(events);
    return {
      shown: Boolean(node && getComputedStyle(node).display !== 'none'),
      payload: Boolean(node?.textContent?.includes(expected)),
      leftClass: node ? [...node.classList].find(name => name.endsWith('-hidden')) ?? null : null,
      events: trace.filter(entry => entry.part !== 'background'),
      background: trace.filter(entry => entry.part === 'background')
    };
  }, content);
}

/** Switches the prop without sending a pointer or focus event to the current surface. */
export async function togglePopupMotion(page: Page) {
  await page.locator('#motion-switch').evaluate((button: HTMLButtonElement) => button.click());
}

/** Waits for the selected motion channels before sampling styles or retained content. */
async function waitForSettlement(page: Page, channel: string, count: number, open: boolean) {
  await page.waitForFunction(({ channel, count, open }) => {
    const value = document.querySelector('#motion-events')?.textContent;
    if (!value) {
      return false;
    }
    const events: MotionEntry[] = JSON.parse(value);
    const callback = events.filter(({ part, step }) => part === channel && step === 'settled');
    return callback.length === count && callback.at(-1)?.open === open;
  }, { channel, count, open });
}

/** The shared panel and its background may settle on different frames. */
async function waitForBackground(page: Page, step: string) {
  await page.waitForFunction(step => {
    const events: MotionEntry[] = JSON.parse(
      document.querySelector('#motion-events')?.textContent ?? '[]'
    );
    return events.some(entry => entry.part === 'background' && entry.step === step);
  }, step);
}

/** Lets React and Svelte flush the frame that released their closed content. */
async function nextMotionFrame(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

/** Keeps the state and records only the callbacks since the preceding observation. */
function changesSince(
  current: Awaited<ReturnType<typeof readPopupMotion>>,
  previous: Awaited<ReturnType<typeof readPopupMotion>>
) {
  return {
    ...current,
    events: current.events.slice(previous.events.length),
    background: current.background.slice(previous.background.length)
  };
}

/** Captures a closed or visible starting state, followed by two visibility changes. */
export async function observePopupMotion(page: Page, profile: PopupMotionReferenceProfile) {
  const shared = isSharedMotion(profile);
  const startsOpen = startsPopupMotionOpen(profile);
  const channel = shared ? 'override' : 'owner';
  await page.locator('#motion-events').waitFor({ state: 'attached' });

  if (profile === 'typography') {
    await page.locator('#motion-trigger').hover();
  }
  if (startsOpen) {
    await waitForSettlement(page, channel, 1, true);
  }
  if (profile === 'immediate-leave') {
    await page.waitForFunction(() => document.querySelector('#motion-events')
      ?.textContent?.includes('leave-end'));
  }
  await nextMotionFrame(page);
  const initial = await readPopupMotion(page, profile);

  if (shared) {
    await page.locator('#motion-trigger').hover();
  }
  else {
    await togglePopupMotion(page);
  }
  await waitForSettlement(page, channel, startsOpen ? 2 : 1, !startsOpen);
  if (shared) {
    await waitForBackground(page, profile === 'shared-prepare-only' ? 'appear-prepare' : 'appear-end');
  }
  await nextMotionFrame(page);
  const changed = await readPopupMotion(page, profile);

  if (shared) {
    await page.mouse.move(0, 0);
  }
  else {
    await togglePopupMotion(page);
  }
  await waitForSettlement(page, channel, startsOpen ? 3 : 2, startsOpen);
  if (shared) {
    await waitForBackground(page, profile === 'shared-prepare-only' ? 'leave-prepare' : 'leave-end');
  }
  await nextMotionFrame(page);
  const final = await readPopupMotion(page, profile);
  return { initial, changed: changesSince(changed, initial), final: changesSince(final, changed) };
}
