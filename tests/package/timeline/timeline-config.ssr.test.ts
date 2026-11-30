import { type ConfigProviderProps, type TimelineConfig } from '@woodger/antd';
import registry from '../../porting-registry';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import reference from '../../browser/fixtures/ant-design-timeline-config-reference.json';
import TimelineConfigFixtures from '../../browser/fixtures/TimelineConfigFixtures.svelte';
import type { TimelineConfigSample } from '../../browser/fixtures/timeline-config-cases';

describe('Timeline component config public package', () => {
  it('pins unmodified source context/local/item priorities and reactive root identity', () => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256
    });
    expect(reference.cases).toHaveLength(24);
    expect(reference.transitions.map(({ sameRoot }) => sameRoot)).toEqual([true, true, true, true]);
  });

  it('publishes readonly context configuration with Timeline callback props', () => {
    const context: TimelineConfig = Object.freeze({
      class: 'timeline-context', styles: ({ props }) => ({ root: props.reverse ? 'color:red' : '' })
    });
    const provider: Pick<ConfigProviderProps, 'timeline'> = { timeline: context };

    expect(provider.timeline).toBe(context);
  });

  it('merges context and local classes while retaining passive ol/li SSR semantics', () => {
    const sample = reference.cases.find(({ sample }) => sample.id === 'classes-ltr')!
      .sample as TimelineConfigSample;
    const body = render(TimelineConfigFixtures, { props: { sample } }).body;

    for (const name of ['ctx-host', 'ctx-root', 'local-host', 'local-root', 'local-extra']) {
      expect(body).toContain(name);
    }
    expect(body).toContain('<ol');
    expect(body).toContain('<li');
    expect(body).not.toContain('timeline=');
    expect(body).not.toContain('classNames=');
  });

  it('resolves callback defaults with native reverse=false and transformed item count in SSR', () => {
    const sample = reference.cases.find(({ sample }) => sample.id === 'callbacks-ltr')!
      .sample as TimelineConfigSample;
    const body = render(TimelineConfigFixtures, { props: { sample } }).body;

    expect(body).toContain('ctx-state-start-vertical-false-2-root');
    expect(body).toContain('local-state-start-vertical-false-root');
  });

  it('keeps CSS object property clears and titleSpan across the Steps boundary', () => {
    const sample: TimelineConfigSample = {
      id: 'css-object-clears',
      direction: 'ltr',
      titleSpan: 36,
      context: {
        style: { borderTopWidth: 5, color: '#123456' },
        styles: { root: { '--ant-timeline-head-span': 12, paddingTop: 6 } }
      },
      local: {
        style: { borderTopWidth: null, paddingTop: 0 },
        styles: { root: { color: null } }
      }
    };
    const { body } = render(TimelineConfigFixtures, { props: { sample } });

    expect(body).toContain('padding-top:0');
    expect(body).toContain('--ant-timeline-head-span:36');
    expect(body).not.toContain('border-top-width:5px');
    expect(body).not.toContain('color:#123456');
    expect(body).not.toContain('[object Object]');
  });
});
