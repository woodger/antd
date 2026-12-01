import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import {
  Cascader, CascaderPanel, CASCADER_SHOW_CHILD, CASCADER_SHOW_PARENT,
  type CascaderProps, type CascaderPanelProps, type CascaderOption
} from '@woodger/antd';
import CascaderFixtures from '../../browser/fixtures/CascaderFixtures.svelte';
import CascaderFieldValues from '../../browser/fixtures/CascaderFieldValues.svelte';

describe('Cascader public package SSR', () => {
  it('exports typed single paths and the standalone Panel with source strategy constants', () => {
    const props: CascaderProps = {
      options: [{ value: 0, label: 'Zero' }], value: [0]
    };
    const panelProps: CascaderPanelProps = { options: props.options, value: [0] };
    const selector = render(Cascader<CascaderOption, false>, { props }).body;
    const panel = render(CascaderPanel<CascaderOption, false>, { props: panelProps }).body;

    expect(CASCADER_SHOW_PARENT).toBe('SHOW_PARENT');
    expect(CASCADER_SHOW_CHILD).toBe('SHOW_CHILD');
    expect(selector).toContain('Zero');
    expect(selector).toContain('role="combobox"');
    expect(panel).toContain('role="menuitemcheckbox"');
    expect(panel).not.toContain('popover=');
    expect(selector).not.toContain('type="hidden"');
  });

  it('keeps missing multiple paths visible and counts omitted paths after conduction', () => {
    type Option = {
      value: string; label: string; children?: { value: string; label: string; }[];
    };
    const props: CascaderProps<Option, true> = {
      options: [{ value: 'p', label: 'Parent', children: [{ value: 'a', label: 'Alpha' }] }],
      multiple: true, value: [['missing'], ['p']], maxTagCount: 1
    };
    const body = render(Cascader<Option, true>, { props }).body;

    expect(body).toContain('missing');
    expect(body).toContain('+ 1 ...');
    expect(body).toContain('ant-select-multiple');
  });

  it('renders public fixture configuration, form association and native controls without timers', () => {
    vi.useFakeTimers();
    try {
      const body = render(CascaderFixtures).body;

      expect(body).toContain('id="cascader-fixture"');
      expect(body).toContain('Choose path');
      expect(body).toContain('id="associated-path"');
      expect(body).toContain('aria-describedby="associated-path-help"');
      expect(body).toContain('ant-cascader-panel');
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('renders controlled numeric and nullable paths from the public typed template', () => {
    const numeric = render(CascaderFieldValues, { props: { profile: 'canonical' } }).body;
    const nullable = render(CascaderFieldValues, { props: { profile: 'nullable' } }).body;

    expect(numeric).toContain('aria-label="Choose number"');
    expect(numeric.replace(/<!--.*?-->/g, '')).toContain('>Zero</span>');
    expect(nullable).toContain('aria-label="Choose nullable code"');
    expect(nullable.replace(/<!--.*?-->/g, '')).toContain('>Unassigned</span>');
    expect(nullable).toContain('field-value-unassigned');
    expect(nullable).toMatch(/id="cascader-field-events"[^>]*>.*\[\]<\/output>/);
  });

  it('renders a canonical nullable default on the standalone Panel', () => {
    const body = render(CascaderFieldValues, { props: { profile: 'nullable-default' } }).body;

    expect(body).toContain('ant-cascader-panel');
    expect(body).toMatch(/<button[^>]*title="No assigned value"[^>]*aria-checked="true"/);
    expect(body).toMatch(/id="cascader-field-events"[^>]*>.*\[\]<\/output>/);
  });
});
