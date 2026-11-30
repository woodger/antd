import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import ChoiceTransitionFixtures from '../../browser/fixtures/ChoiceTransitionFixtures.svelte';
import reference from '../../browser/fixtures/ant-design-choice-transition-reference.json';
import registry from '../../porting-registry';

it.each(reference.cases)('keeps choiceTransitionName in $name semantic props through SSR',
  ({ name }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256
    });
    const { body } = render(ChoiceTransitionFixtures, { props: { family: name } });

    expect(body).toContain('choice-seen-first');
    expect(body).toContain('aria-label="Choice transition"');
    expect(body).toContain('Alpha');
    expect(body).toContain('id="choice-transition-changes">[]</output>');
    expect(body).not.toMatch(/\bchoicetransitionname\s*=/i);
    expect(body).not.toContain('audit-choice-first');
  });
