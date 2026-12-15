import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, expect } from 'vitest';
import * as axeMatchers from 'vitest-axe/matchers';

expect.extend(axeMatchers);
// Vitest runs without globals, so Testing Library cannot auto-register cleanup.
afterEach(() => cleanup());
