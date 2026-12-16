import { describe, expect, it } from 'vitest';
import { appTooOld, compareVersions } from './app-version';

describe('app versions', () => {
  it('compares part by part, as numbers', () => {
    expect(compareVersions('1.10.0', '1.9.9')).toBe(1);
    expect(compareVersions('1.2', '1.2.0')).toBe(0);
    expect(compareVersions('0.0.1', '0.1.0')).toBe(-1);
  });
  it('says an app is too old only below the minimum', () => {
    expect(appTooOld('0.0.1', '0.1.0')).toBe(true);
    expect(appTooOld('0.1.0', '0.1.0')).toBe(false);
    expect(appTooOld('1.0.0', null)).toBe(false);
    // An app that sends no version is older than any minimum.
    expect(appTooOld(undefined, '0.0.1')).toBe(true);
  });
});
