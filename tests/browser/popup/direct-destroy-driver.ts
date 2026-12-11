// Observes the lifetime of a real draft editor inside the popup while the owner changes props.
import type { Page } from '@playwright/test';
import type { TooltipProps } from '@woodger/antd';

export const directDestroyProfiles = [
  'tooltip-baseline', 'tooltip-direct-true', 'tooltip-direct-false', 'tooltip-direct-undefined',
  'tooltip-forced', 'tooltip-shared', 'tooltip-motion-destroy', 'tooltip-motion-retain',
  'tooltip-named-destroy', 'tooltip-named-forced',
  'popover-direct-true', 'popover-direct-false', 'popover-direct-undefined',
  'popover-forced', 'popover-shared', 'popover-dynamic',
  'popconfirm-direct-true', 'popconfirm-direct-false', 'popconfirm-direct-undefined',
  'popconfirm-forced', 'popconfirm-shared', 'slider-direct-true', 'slider-direct-false',
  'typography-direct-true', 'typography-direct-false', 'avatar-direct-false'
] as const;

export type DirectDestroyProfile = typeof directDestroyProfiles[number];
type DestroyOptions = Pick<TooltipProps, 'autoDestroy' | 'destroyOnHidden' | 'forceRender'>;
type PopupMotion = NonNullable<TooltipProps['popupMotion']>;
const panelSelector = '.direct-destroy-panel';
const editorSelector = '#direct-destroy-editor';
export const directDestroyNamedCss = `
  .direct-destroy-named-appear-active {
    animation: direct-destroy-named-appear 90ms;
  }
  .direct-destroy-named-enter-active {
    animation: direct-destroy-named-enter 90ms;
  }
  .direct-destroy-named-leave-active {
    animation: direct-destroy-named-leave 90ms;
  }
  @keyframes direct-destroy-named-appear {
    from { opacity: .98; }
    to { opacity: 1; }
  }
  @keyframes direct-destroy-named-enter {
    from { opacity: .98; }
    to { opacity: 1; }
  }
  @keyframes direct-destroy-named-leave {
    from { opacity: 1; }
    to { opacity: .98; }
  }
`;

/** Identifies how the fixture supplies the override and which component delegates it. */
export function describeDirectDestroy(profile: DirectDestroyProfile) {
  const [family, ...parts] = profile.split('-');
  const mode = parts.join('-');
  const named = mode.startsWith('named-');
  return {
    family,
    mode,
    named,
    motion: mode.startsWith('motion-') || named,
    forced: mode === 'forced' || mode === 'named-forced',
    shared: mode === 'shared'
  };
}

/** Supplies the modern lifetime setting separately from the raw Trigger option. */
export function directDestroyOptions(
  profile: DirectDestroyProfile,
  forceRender: boolean,
  switched: boolean
): DestroyOptions {
  const { family, mode } = describeDirectDestroy(profile);
  const destroyOnHidden = ['baseline', 'direct-false', 'direct-undefined', 'motion-retain', 'dynamic']
    .includes(mode);
  const owner = family === 'avatar' ? { forceRender } : { forceRender, destroyOnHidden };
  if (mode === 'baseline') {
    return owner;
  }
  if (mode === 'direct-undefined') {
    return { ...owner, autoDestroy: undefined };
  }
  return {
    ...owner,
    autoDestroy: mode === 'dynamic' ? switched : mode !== 'direct-false' && mode !== 'motion-retain'
  };
}

/** Records whether a reopened surface starts a new appear phase or enters after retention. */
export function directDestroyMotion(report: (entry: string) => void): PopupMotion {
  return {
    motionName: 'direct-destroy-motion',
    motionDeadline: 65,
    onAppearActive: () => { report('appear'); },
    onEnterActive: () => { report('enter'); },
    onLeaveActive: () => { report('leave'); },
    onVisibleChanged: open => report(`trigger-${open}`)
  };
}

/** Tests both the component's motion name and the Trigger's full phase configuration. */
export function directDestroyMotionOptions(
  profile: DirectDestroyProfile,
  report: (entry: string) => void
): Pick<TooltipProps, 'motion' | 'popupMotion' | 'afterOpenChange'> {
  const { motion, named } = describeDirectDestroy(profile);
  if (!motion) {
    return {};
  }

  const afterOpenChange = (open: boolean) => report(`owner-${open}`);
  return named ? { motion: { motionName: 'direct-destroy-named' }, afterOpenChange }
    : { popupMotion: directDestroyMotion(report), afterOpenChange };
}

/** Reads the phase from animation events emitted by the authored popup CSS. */
export function reportNamedDestroyMotion(event: AnimationEvent, report: (entry: string) => void) {
  const phase = event.animationName.match(/^direct-destroy-named-(appear|enter|leave)$/)?.[1];
  const target = event.target;
  if (phase && target instanceof HTMLElement && target.classList.contains('direct-destroy-panel')) {
    report(phase);
  }
}

/** Advances committed DOM updates before sampling hidden or open content. */
async function frame(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

/** Changes owner state without moving focus or firing an outside-press handler. */
async function action(page: Page, command: 'toggle' | 'dispose' | 'force') {
  await page.locator(`#direct-destroy-${command}`).evaluate((button: HTMLButtonElement) => button.click());
  await frame(page);
}

/** Reads the current draft and the payload label from the actual retained DOM. */
async function readDraft(page: Page) {
  return page.evaluate(({ panelSelector, editorSelector }) => {
    const panel = document.querySelector(panelSelector);
    const editor = panel?.querySelector<HTMLInputElement>(editorSelector);
    if (!editor) {
      return null;
    }
    const updated = Boolean(panel?.textContent?.includes('Updated payload'));
    return { value: editor.value, updated };
  }, { panelSelector, editorSelector });
}

/** Waits for a CSSMotion settle event before reading the corresponding closed DOM. */
async function settleMotion(page: Page, count: number) {
  await page.waitForFunction(expected => {
    const json = document.querySelector('#direct-destroy-motion')?.textContent;
    const events: string[] = JSON.parse(json ?? '[]');
    return events.filter(value => value.startsWith('owner-')).length === expected;
  }, count);
  await frame(page);
}

/** Tracks removal, retention and a second mount through live option changes. */
export async function observeDirectDestroy(page: Page, profile: DirectDestroyProfile) {
  const { family, mode, motion } = describeDirectDestroy(profile);
  if (family === 'typography') {
    // React measures ellipsis for its tooltip on the first pointer entry.
    await page.locator('#direct-destroy-ellipsis').hover();
  }
  const editor = page.locator(`${panelSelector} ${editorSelector}`);
  const panel = page.locator(panelSelector);
  await editor.waitFor();
  if (motion) await settleMotion(page, 1);
  const initial = await readDraft(page);
  const original = await editor.elementHandle();
  try {
    // A pointer action would hit the trigger beneath some compact popup layouts.
    await editor.fill('Edited');
    await action(page, 'toggle');
    await panel.waitFor({ state: 'hidden' });
    if (motion) await settleMotion(page, 2);
    else await frame(page);
    const closed = await readDraft(page);

    let switched;
    if (mode === 'dynamic') {
      await action(page, 'dispose');
      switched = await readDraft(page);
    }

    await action(page, 'toggle');
    await editor.waitFor();
    if (motion) await settleMotion(page, 3);
    const reopened = await readDraft(page);
    const sameEditor = await editor.evaluate((node, first) => node === first, original);

    let released;
    let forced;
    if (mode === 'forced') {
      await action(page, 'toggle');
      await panel.waitFor({ state: 'hidden' });
      await action(page, 'dispose');
      released = await readDraft(page);
      await action(page, 'force');
      await editor.waitFor({ state: 'attached' });
      forced = await readDraft(page);
    }
    const motionLog = motion ? JSON.parse(
      await page.locator('#direct-destroy-motion').textContent() ?? '[]'
    ) as string[] : undefined;
    return { initial, closed, reopened, sameEditor, switched, released, forced, motion: motionLog };
  }
  finally {
    await original.dispose();
  }
}
