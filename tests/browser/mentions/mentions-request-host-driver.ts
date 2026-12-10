// Снимает состояние редактора и списка упоминаний до и после изменения хоста.
import type { ElementHandle, Page } from '@playwright/test';
import { settleDismissal } from '../popup/overlay-dismiss-host-driver.ts';

type MentionRequestAction = 'a' | 'Shift' | 'ArrowDown' | 'input' | 'pointer' | 'scroll';

interface MentionRequestProfile {
  id: string;
  action: MentionRequestAction;
  host: 'same' | 'passive' | 'mount' | 'replace';
  single?: true;
  sync?: true;
  ownerEvent?: 'keyup' | 'scroll';
  controlled?: true;
  prime?: true;
}

export const mentionRequestProfiles: readonly MentionRequestProfile[] = [
  {
    id: 'query-passive',
    action: 'a',
    host: 'passive'
  },
  {
    id: 'repeat-passive',
    action: 'Shift',
    host: 'passive'
  },
  {
    id: 'repeat-same',
    action: 'Shift',
    host: 'same'
  },
  {
    id: 'repeat-mount',
    action: 'Shift',
    host: 'mount'
  },
  {
    id: 'repeat-replace',
    action: 'Shift',
    host: 'replace',
    sync: true
  },
  {
    id: 'navigate-passive',
    action: 'ArrowDown',
    host: 'passive'
  },
  {
    id: 'navigate-mount',
    action: 'ArrowDown',
    host: 'mount'
  },
  {
    id: 'navigate-stay-passive',
    action: 'ArrowDown',
    host: 'passive',
    single: true
  },
  {
    id: 'pointer-passive',
    action: 'pointer',
    host: 'passive'
  },
  {
    id: 'input-passive',
    action: 'input',
    host: 'passive'
  },
  {
    id: 'input-mount',
    action: 'input',
    host: 'mount'
  },
  {
    id: 'keyup-mount',
    action: 'Shift',
    host: 'mount',
    ownerEvent: 'keyup'
  },
  {
    id: 'keyup-replace',
    action: 'Shift',
    host: 'replace',
    ownerEvent: 'keyup',
    sync: true
  },
  {
    id: 'navigate-stay-mount',
    action: 'ArrowDown',
    host: 'mount',
    single: true
  },
  {
    id: 'navigate-stay-replace',
    action: 'ArrowDown',
    host: 'replace',
    single: true,
    sync: true
  },
  {
    id: 'pointer-stay-passive',
    action: 'pointer',
    host: 'passive',
    single: true
  },
  {
    id: 'scroll-same',
    action: 'scroll',
    host: 'same',
    ownerEvent: 'scroll'
  },
  {
    id: 'scroll-passive',
    action: 'scroll',
    host: 'passive',
    ownerEvent: 'scroll'
  },
  {
    id: 'scroll-mount',
    action: 'scroll',
    host: 'mount',
    ownerEvent: 'scroll'
  },
  {
    id: 'scroll-replace',
    action: 'scroll',
    host: 'replace',
    ownerEvent: 'scroll',
    sync: true
  },
  {
    id: 'controlled-input-passive',
    action: 'input',
    host: 'passive',
    controlled: true
  },
  {
    id: 'controlled-repeat-passive',
    action: 'input',
    host: 'passive',
    controlled: true,
    prime: true
  },
  {
    id: 'controlled-repeat-replace',
    action: 'input',
    host: 'replace',
    controlled: true,
    prime: true,
    sync: true
  }
];

interface MentionRequestNodes {
  popup: ElementHandle;
  editor: ElementHandle;
}

interface MentionRequestFrame {
  host: string | null;
  same: boolean;
  draft: string | null;
  focus: boolean;
  sameEditor: boolean;
  scroll: number | null;
  value: string;
  caret: [number, number];
  active: string | null;
  events: string[][];
}

const popupSelector = '.ant-mentions-dropdown';
const editorSelector = 'textarea[aria-label="Mentions field"]';
const draftSelector = 'input[aria-label="Popup draft"]';

/** Открывает список реальным вводом и оставляет фокус в основном редакторе. */
export async function prepareMentionRequest(page: Page): Promise<MentionRequestNodes> {
  const editor = page.locator(editorSelector);
  await editor.focus();
  await editor.pressSequentially('@');

  const popup = page.locator(popupSelector + ':visible');
  const draft = popup.locator(draftSelector);
  await popup.waitFor();
  await settleDismissal(page);
  await draft.evaluate(input => {
    if (!(input instanceof HTMLInputElement)) throw new Error('Missing Mentions popup input');
    input.value = 'edited draft';
  });

  return { popup: await popup.elementHandle(), editor: await editor.elementHandle() };
}

/** Включает обработчик выбранного действия и при необходимости переносит пассивную DOM-метку. */
export async function armMentionRequest(page: Page, profile: MentionRequestProfile) {
  await page.evaluate(host => {
    const log = document.getElementById('mention-log');
    if (!log) throw new Error('Missing Mentions request log');
    log.dataset.armed = 'yes';

    if (host === 'passive') {
      document.getElementById('mention-first')?.removeAttribute('data-mention-target');
      document.getElementById('mention-second')?.setAttribute('data-mention-target', '');
    }
  }, profile.host);
  await settleDismissal(page);
}

/** Отправляет физическое действие, включая input без keyup и наведение на строку. */
export async function performMentionRequest(page: Page, profile: MentionRequestProfile) {
  const editor = page.locator(editorSelector);
  if (profile.action === 'pointer') {
    const option = profile.single ? 'Alice' : 'Beta';
    await page.locator(popupSelector + ':visible').getByText(option, { exact: true }).hover();
  }
  else if (profile.action === 'scroll') {
    await page.locator(popupSelector + ':visible .ant-mentions-dropdown-menu')
      .evaluate(node => { node.scrollTop = 96; });
  }
  else if (profile.action === 'input') {
    await editor.fill('@a');
  }
  else {
    await editor.press(profile.action);
  }
  await settleDismissal(page);
}

/** Измеряет связанный с хостом черновик отдельно от основного редактора и его каретки. */
export function readMentionRequest(
  page: Page,
  nodes: MentionRequestNodes
): Promise<MentionRequestFrame> {
  return page.evaluate(({ selectors, nodes }) => {
    const popup = document.querySelector(selectors.popup);
    const draft = popup?.querySelector<HTMLInputElement>(selectors.draft);
    const editor = document.querySelector<HTMLTextAreaElement>(selectors.editor);
    if (!editor) throw new Error('Missing Mentions field');

    const log = document.getElementById('mention-log')?.textContent ?? '[]';
    return {
      host: popup?.closest('[data-mention-host]')?.id ?? null,
      same: popup === nodes.popup,
      draft: draft?.value ?? null,
      focus: document.activeElement === editor,
      sameEditor: editor === nodes.editor,
      scroll: popup?.querySelector('.ant-mentions-dropdown-menu')?.scrollTop ?? null,
      value: editor.value,
      caret: [editor.selectionStart, editor.selectionEnd],
      active: popup?.querySelector('.ant-mentions-dropdown-menu-item-active')?.textContent ?? null,
      events: JSON.parse(log) as string[][]
    };
  }, { nodes, selectors: { editor: editorSelector, popup: popupSelector, draft: draftSelector } });
}

/** Освобождает ссылки на первоначальные узлы после проверки их идентичности. */
export async function releaseMentionRequest(nodes: MentionRequestNodes) {
  await nodes.popup.dispose();
  await nodes.editor.dispose();
}
