import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRoot, isPublicDemo } from './demo';

afterEach(() => vi.unstubAllEnvs());

describe('public demo gating', () => {
  it('is off by default', () => {
    vi.stubEnv('VITE_PUBLIC_DEMO', '');
    expect(isPublicDemo()).toBe(false);
    expect(apiRoot()).toBe('/api');
  });
  it('disables the backend root when on', () => {
    vi.stubEnv('VITE_PUBLIC_DEMO', 'true');
    expect(isPublicDemo()).toBe(true);
    expect(apiRoot()).toBeNull();
  });
});
