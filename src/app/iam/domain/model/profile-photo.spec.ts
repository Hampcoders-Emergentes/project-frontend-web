import { describe, expect, it } from 'vitest';
import { PROFILE_PHOTO_MAX_BYTES, profilePhotoProblem } from '@iam/domain/model/profile-photo';

describe('profilePhotoProblem', () => {
  it('accepts a supported image up to the size limit', () => {
    expect(profilePhotoProblem({ type: 'image/webp', size: PROFILE_PHOTO_MAX_BYTES })).toBeNull();
  });

  it('rejects empty, unsupported and oversized files', () => {
    expect(profilePhotoProblem({ type: 'image/png', size: 0 })).toBe('empty');
    expect(profilePhotoProblem({ type: 'image/gif', size: 10 })).toBe('format');
    expect(profilePhotoProblem({ type: 'image/jpeg', size: PROFILE_PHOTO_MAX_BYTES + 1 })).toBe('size');
  });
});
