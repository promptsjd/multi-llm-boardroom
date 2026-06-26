import { describe, it, expect } from 'vitest';
import { interpolate, type PromptTemplate } from '../../src/core/prompts/PromptTemplate';
import { parseConcede, parseConfidence } from '../../src/core/prompts/sentinels';

const t = (text: string): PromptTemplate => ({ id: 'test', version: 1, text });

describe('interpolate', () => {
  it('replaces all variables', () => {
    const result = interpolate(t('Hello {name}, you are {role}.'), { name: 'Alice', role: 'FOR' });
    expect(result).toBe('Hello Alice, you are FOR.');
  });

  it('throws when a template variable is missing from vars', () => {
    expect(() => interpolate(t('Hello {name}'), {})).toThrow('{name}');
  });

  it('does not throw on extra vars not used in the template', () => {
    expect(() =>
      interpolate(t('Hello {name}'), { name: 'Alice', unused: 'ignored' })
    ).not.toThrow();
  });

  it('handles a template with no variables', () => {
    expect(interpolate(t('Static text'), {})).toBe('Static text');
  });

  it('replaces the same variable multiple times', () => {
    expect(interpolate(t('{x} and {x}'), { x: 'A' })).toBe('A and A');
  });
});

describe('parseConcede', () => {
  it('returns true for CONCEDE: yes', () => {
    expect(parseConcede('Some text.\nCONCEDE: yes')).toBe(true);
  });

  it('returns false for CONCEDE: no', () => {
    expect(parseConcede('Some text.\nCONCEDE: no')).toBe(false);
  });

  it('is case-insensitive', () => {
    expect(parseConcede('concede: YES')).toBe(true);
    expect(parseConcede('Concede: No')).toBe(false);
  });

  it('returns false when sentinel is absent', () => {
    expect(parseConcede('No sentinel here.')).toBe(false);
  });

  it('returns false for malformed sentinel', () => {
    expect(parseConcede('CONCEDE: maybe')).toBe(false);
    expect(parseConcede('CONCEDE:')).toBe(false);
  });

  it('finds sentinel amid prose', () => {
    expect(parseConcede('Long argument...\n\nCONCEDE: yes\n')).toBe(true);
  });
});

describe('parseConfidence', () => {
  it('parses low / medium / high', () => {
    expect(parseConfidence('CONFIDENCE: low')).toBe('low');
    expect(parseConfidence('CONFIDENCE: medium')).toBe('medium');
    expect(parseConfidence('CONFIDENCE: high')).toBe('high');
  });

  it('is case-insensitive', () => {
    expect(parseConfidence('CONFIDENCE: HIGH')).toBe('high');
  });

  it('returns undefined when absent', () => {
    expect(parseConfidence('No sentinel.')).toBeUndefined();
  });

  it('returns undefined for unknown value', () => {
    expect(parseConfidence('CONFIDENCE: extreme')).toBeUndefined();
  });

  it('finds sentinel amid prose', () => {
    expect(parseConfidence('Argument text.\nCONFIDENCE: medium\nCONCEDE: no')).toBe('medium');
  });
});
