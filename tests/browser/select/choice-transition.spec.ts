import { expect, test } from '../test';
import reference from '../fixtures/ant-design-choice-transition-reference.json' with { type: 'json' };

test.use({ viewport: reference.reference.viewport });

const motionCss = `
@keyframes audit-choice-tags {
  from { opacity: 0.5; }
  to { opacity: 1; }
}
[class*="audit-choice-first"], [class*="audit-choice-next"] {
  animation: audit-choice-tags 20s both;
}
`;

const actions: Record<string, string> = {
  renamed: 'Rename choice motion',
  edited: 'Edit choices',
  restored: 'Restore choices'
};

for (const entry of reference.cases) {
  test(`${entry.name} consumes choiceTransitionName like the Source`, async ({ page }) => {
    const search = new URLSearchParams({ fixture: 'choice-transition', family: entry.name });
    await page.goto(`/?${search}`);
    await page.addStyleTag({ content: motionCss });

    const root = page.locator('#choice-transition-fixture');
    const editor = root.getByRole('combobox', { name: 'Choice transition', exact: true });
    await editor.focus();

    const input = await editor.elementHandle();
    const tagSelector = '.ant-select-selection-item[title]';
    const firstTag = root.locator(tagSelector).first();
    const first = entry.name === 'auto-complete' ? null : await firstTag.elementHandle();

    for (const { frame, ...expected } of entry.frames) {
      const action = actions[frame];
      if (action) {
        const button = root.getByRole('button', { name: action, exact: true });
        await button.evaluate((node: HTMLButtonElement) => node.click());
      }

      await expect.poll(() => root.evaluate((node, { first, input, tagSelector }) => {
        const tags = [...node.querySelectorAll<HTMLElement>(tagSelector)];
        const editor = node.querySelector<HTMLInputElement>('[role="combobox"]');
        const attributeNode = node.querySelector('[choicetransitionname]');
        const changes = node.querySelector('#choice-transition-changes')?.textContent ?? '[]';
        const animations = node.getAnimations({ subtree: true }).flatMap(animation =>
          animation instanceof CSSAnimation && animation.animationName === 'audit-choice-tags'
            ? [animation.animationName] : []
        );

        return {
          labels: tags.map(tag => tag.title),
          firstRetained: first ? tags[0] === first : null,
          input: editor?.value,
          inputRetained: editor === input,
          focused: editor === document.activeElement,
          attribute: attributeNode?.getAttribute('choicetransitionname') ?? null,
          classes: [...node.querySelectorAll('[class*="audit-choice-"]')].map(part => part.className),
          semantic: node.querySelector('.choice-seen-first') ? 'first'
            : node.querySelector('.choice-seen-next') ? 'next' : null,
          animations,
          changes: JSON.parse(changes)
        };
      }, { first, input, tagSelector })).toEqual(expected);
    }
  });
}
