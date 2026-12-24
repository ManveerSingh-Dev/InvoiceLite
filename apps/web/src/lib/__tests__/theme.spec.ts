import { describe, expect, it } from 'vitest';
import { isValidFestiveOverlay } from '../festive-overlays';
import { isValidThemeMode, resolveTheme } from '../theme';

describe('theme helpers', () => {
  it('validates supported theme modes', () => {
    expect(isValidThemeMode('light')).toBe(true);
    expect(isValidThemeMode('dark')).toBe(true);
    expect(isValidThemeMode('system')).toBe(true);
    expect(isValidThemeMode('sepia')).toBe(false);
  });

  it('resolves system theme based on OS preference', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('festive overlay helpers', () => {
  it('validates registered festive overlays independently from themes', () => {
    expect(isValidFestiveOverlay('none')).toBe(true);
    expect(isValidFestiveOverlay('diwali')).toBe(true);
    expect(isValidFestiveOverlay('holi')).toBe(true);
    expect(isValidFestiveOverlay('christmas')).toBe(true);
    expect(isValidFestiveOverlay('unknown')).toBe(false);
  });
});
