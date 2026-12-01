import { describe, expect, it } from 'vitest';
import { pageWindow } from '@shared/presentation/components/pagination/pagination';

describe('pageWindow', () => {
  it('shows every page of a short list', () => {
    expect(pageWindow(2, 3)).toEqual([1, 2, 3]);
  });

  it('keeps the first, last and neighbouring pages with gaps between them', () => {
    expect(pageWindow(50, 300)).toEqual([1, null, 49, 50, 51, null, 300]);
    expect(pageWindow(1, 300)).toEqual([1, 2, null, 300]);
    expect(pageWindow(300, 300)).toEqual([1, null, 299, 300]);
  });

  it('does not add a gap between consecutive pages', () => {
    expect(pageWindow(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });
});
