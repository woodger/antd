// Drives the same document geometry measurements in the packaged pickers and the published React build.
import type { Page } from '@playwright/test';
import type { DatePickerProps } from '@woodger/antd';

export interface PickerDocumentCase {
  name: string;
  kind: 'date' | 'range' | 'time' | 'time-range';
  root?: number;
  body?: number;
  local?: number;
  popupZoom?: number;
  container?: 'body' | 'local';
  transform?: string;
  align?: DatePickerProps['popupAlign'];
  scroller?: boolean;
  update?: number;
  tall?: boolean;
}

export const pickerDocumentCases: readonly PickerDocumentCase[] = [
  { name: 'default', kind: 'date' },
  { name: 'nested-scroller', kind: 'date', scroller: true },
  { name: 'nested-scroller-zoom', kind: 'date', scroller: true, local: 1.15 },
  { name: 'nested-scale-up', kind: 'date', local: 1.25, update: .85 },
  { name: 'nested-scale-down', kind: 'range', local: .8 },
  { name: 'body-scale-up', kind: 'time', body: 1.25 },
  { name: 'body-scale-down', kind: 'time-range', body: .8 },
  { name: 'html-scale', kind: 'date', root: 1.1 },
  {
    name: 'combined-scales',
    kind: 'date',
    root: 1.1,
    body: 1.2,
    local: .85,
    align: { offset: ['5%', '10%'], targetOffset: ['3%', 8] }
  },
  { name: 'body-portal', kind: 'range', body: 1.2, local: .8, container: 'body' },
  { name: 'local-portal', kind: 'time', body: .9, local: 1.25, container: 'local' },
  { name: 'popup-scale', kind: 'date', body: 1.1, local: .8, popupZoom: 1.25 },
  { name: 'document-transform', kind: 'date', transform: 'translate(28px, 18px) rotate(4deg)' },
  { name: 'tall-nested', kind: 'date', local: 1.25, tall: true },
  { name: 'tall-nested-small', kind: 'date', local: .8, tall: true },
  { name: 'tall-body', kind: 'time', body: 1.25, tall: true },
  { name: 'tall-body-portal', kind: 'range', body: 1.25, container: 'body', tall: true }
];

export const pickerDocumentValue = '2026-05-14T10:20:30';
export const pickerDocumentViewport = { width: 1250, height: 920 };
export const pickerDocumentTallHeight = 248;
export const pickerDocumentStyle = `
html, body {
  margin: 0;
  padding: 0;
}
body {
  transform-origin: top left;
}
#picker-document-stage {
  position: relative;
  width: 235px;
  margin: 140px 0 0 188px;
}
#picker-document-stage[data-scroller] {
  box-sizing: border-box;
  height: 334px;
  padding-top: 267px;
  overflow: auto;
}
body[data-tall] #picker-document-stage {
  margin-top: 48px;
}
#picker-document-panel {
  box-sizing: border-box;
  position: relative;
  width: 212px;
  height: 128px;
  padding: 8px;
}
body[data-tall] #picker-document-panel {
  height: 420px;
}
#picker-document-action {
  position: absolute;
  bottom: 4px;
  left: 8px;
}
`;

/** Sets the coordinate planes before either renderer mounts the picker. */
export function setPickerDocumentLayout(profile: PickerDocumentCase) {
  const stage = document.querySelector<HTMLElement>('#picker-document-stage');
  if (!stage) throw new Error('Missing the picker document stage');

  document.documentElement.style.zoom = String(profile.root ?? 1);
  document.body.style.zoom = String(profile.body ?? 1);
  document.body.style.transform = profile.transform ?? '';
  document.body.toggleAttribute('data-tall', Boolean(profile.tall));
  stage.style.zoom = String(profile.local ?? 1);
  stage.toggleAttribute('data-scroller', Boolean(profile.scroller));
}

/** Reads painted bounds and the hit target rather than comparing inline positioning styles. */
export async function readPickerDocumentFrame(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 8; frame++) await new Promise(requestAnimationFrame);
    const anchor = document.querySelector('.ant-picker');
    const popup = document.querySelector('.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)');
    const panel = document.querySelector('#picker-document-panel');
    const action = document.querySelector('#picker-document-action');
    const scroll = document.scrollingElement;
    if (!anchor || !popup || !panel || !action || !scroll) {
      throw new Error('The reference, panel and document must be visible for measurement');
    }

    /** Retains precision across fractional zoom values and CSSOM rounding. */
    function box(node: Element) {
      const { x, y, width, height } = node.getBoundingClientRect();
      return [x, y, width, height].map(value => Math.round(value * 100) / 100);
    }

    const target = action.getBoundingClientRect();
    const hit = document.elementFromPoint(target.x + target.width / 2, target.y + target.height / 2);
    const placement = [...popup.classList].find(name => name.includes('-placement-')) ?? null;

    return {
      anchor: box(anchor), popup: box(popup), panel: box(panel), action: box(action), placement,
      scrollY, scrollRange: scroll.scrollHeight - scroll.clientHeight,
      hit: hit === action, focus: document.activeElement?.id ?? null
    };
  });
}

/** Opens the start field through a real pointer event and waits for the panel to paint. */
export async function openPickerDocumentPanel(page: Page) {
  await page.locator('#picker-document-start').click();
  await page.locator('#picker-document-panel').waitFor({ state: 'visible' });
}

/** Focuses and edits the authored control before its coordinate plane changes. */
export async function editPickerDocumentDraft(page: Page) {
  const draft = page.getByLabel('Panel draft');
  await draft.fill('Retain this picker draft');
  await draft.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 7));
}

/** Changes the inline zoom and triggers the source's normal viewport measurement. */
export async function updatePickerDocumentZoom(page: Page, zoom: number) {
  await page.locator('#picker-document-stage').evaluate((stage, scale) => {
    stage.style.zoom = String(scale);
  }, zoom);
  await page.setViewportSize({ width: 1260, height: 928 });
}

/** Scrolls with the pointer outside the popup and waits for its lower control to become reachable. */
export async function wheelPickerDocumentPanel(page: Page, range: number) {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('Missing the viewport used to measure the picker');

  await page.mouse.move(viewport.width - 35, viewport.height / 2);
  await page.mouse.wheel(0, range + 30);
  await page.waitForFunction(expected => scrollY >= expected - 1, range);
}

/** Uses the physical hit target without scrolling it into view before the click. */
export async function clickPickerDocumentAction(page: Page, bounds: number[]) {
  const [x, y, width, height] = bounds;
  await page.mouse.click(x + width / 2, y + height / 2);
}

/** Moves keyboard focus from the panel's upper control to the lower action. */
export async function tabToPickerDocumentAction(page: Page) {
  await page.locator('#picker-document-draft').focus();
  await page.keyboard.press('Tab');
}
