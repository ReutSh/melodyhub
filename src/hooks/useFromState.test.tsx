import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';
import { BackLabelProvider } from '../components/BackLabelProvider';
import type { FromState } from '../types';
import { useFromState } from './useFromState';

function wrapperAt(url: string, label?: string) {
  return function Wrapper({ children }: { children: ReactNode }) {
    const element = label ? <BackLabelProvider label={label}>{children}</BackLabelProvider> : children;
    const router = createMemoryRouter([{ path: '*', element }], { initialEntries: [url] });
    return <RouterProvider router={router} />;
  };
}

describe('useFromState', () => {
  it('describes the current page with the screen’s label', () => {
    const { result } = renderHook(() => useFromState(), { wrapper: wrapperAt('/users/u5?tab=media', 'Aiko Tanaka’s profile') });
    expect(result.current).toEqual<FromState>({ from: { pathname: '/users/u5', search: '?tab=media', label: 'Aiko Tanaka’s profile' } });
  });

  it('is undefined outside a label provider', () => {
    const { result } = renderHook(() => useFromState(), { wrapper: wrapperAt('/somewhere') });
    expect(result.current).toBeUndefined();
  });
});
