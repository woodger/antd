import { describe, expect, it } from 'vitest';
import {
  getBadgeStyleValue, resolveBadgeStyleLayers, serializeBadgeStyleLayers
} from './badge-style.engine';

describe('Badge semantic CSS values', () => {
  it('uses the last declaration across semantic layers', () => {
    expect(getBadgeStyleValue(['color:red', undefined, 'opacity:.5;color:blue'], 'color'))
      .toBe('blue');
    expect(getBadgeStyleValue(['background:red'], 'color')).toBeUndefined();
  });

  it('keeps quoted and nested separators inside their CSS values', () => {
    expect(getBadgeStyleValue([
      'background:url("data:text/plain;color:red;");color:var(--tone, rgb(1, 2, 3))'
    ], 'color')).toBe('var(--tone, rgb(1, 2, 3))');
    expect(getBadgeStyleValue(['--data:{color:red;};color:green'], 'color')).toBe('green');
  });

  it('ignores comments and escaped quote separators', () => {
    expect(getBadgeStyleValue([
      'content:"escaped\\\";color:red";/*color:orange*/COLOR:/*tone*/ blue'
    ], 'color')).toBe('blue');
  });

  it('respects important priority across CSS string layers', () => {
    expect(getBadgeStyleValue(['color:red !important', 'color:blue'], 'color')).toBe('red');
    expect(getBadgeStyleValue(['color:red !important', 'color:blue !IMPORTANT'], 'color'))
      .toBe('blue');
    expect(getBadgeStyleValue(['color:red ! /*priority*/ important', 'color:blue'], 'color'))
      .toBe('red');
  });

  it('preserves raw important values and their precision across generated layers', () => {
    const matrix = 'matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,842.9375,664,0,1)';
    const layer = [['transform', matrix, 'important']] as const;

    expect(getBadgeStyleValue([layer, 'transform:none'], 'transform')).toBe(matrix);
    expect(getBadgeStyleValue([layer, 'transform:none!important'], 'transform')).toBe('none');
    expect(serializeBadgeStyleLayers([layer])).toBe(`transform:${matrix} !important`);
  });

  it('recognizes escaped CSS property names without reading longer names', () => {
    expect(getBadgeStyleValue(['\\63 olor:purple;--color:red'], 'color')).toBe('purple');
    expect(getBadgeStyleValue(['border-color:red'], 'color')).toBeUndefined();
  });

  it('keeps absent and empty declarations from erasing a previous CSS value', () => {
    expect(getBadgeStyleValue(['color:red', 'color:;invalid;color'], 'color')).toBe('red');
    expect(getBadgeStyleValue(['color:red', 'color:!important'], 'color')).toBe('red');
    expect(getBadgeStyleValue([], 'color')).toBeUndefined();
  });

  it('keeps raw offset values separate from CSS declarations and explicit empty values', () => {
    expect(getBadgeStyleValue([[['margin-top', '1px;color:red']]], 'color')).toBeUndefined();
    expect(getBadgeStyleValue(['margin-top:5px', [['margin-top', '']]], 'margin-top')).toBe('');
    expect(serializeBadgeStyleLayers([
      [['margin-top', '2em'], ['inset-inline-end', '-10px']], undefined, 'color:red'
    ])).toBe('margin-top:2em;inset-inline-end:-10px;color:red');
    expect(serializeBadgeStyleLayers([[['margin-top', '']]])).toBeUndefined();
  });

  it('clears inherited declarations while retaining offset values as individual values', () => {
    const layers = resolveBadgeStyleLayers([
      [['margin-top', '1px;color:red'], ['inset-inline-end', '-9px']],
      'outline-offset:5px !important;color:var(--text)',
      { outlineOffset: null, insetInlineEnd: '', borderRadius: 6, opacity: 0.5 }
    ]);

    expect(getBadgeStyleValue(layers, 'outline-offset')).toBeUndefined();
    expect(getBadgeStyleValue(layers, 'inset-inline-end')).toBeUndefined();
    expect(getBadgeStyleValue(layers, 'margin-top')).toBe('1px;color:red');
    expect(getBadgeStyleValue(layers, 'color')).toBe('var(--text)');
    expect(getBadgeStyleValue(layers, 'border-radius')).toBe('6px');
    expect(getBadgeStyleValue(layers, 'opacity')).toBe('0.5');
  });
});
