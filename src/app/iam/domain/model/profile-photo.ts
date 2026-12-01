/** Formats and size the API accepts for a profile photo. */
export const PROFILE_PHOTO_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
export const PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

export type ProfilePhotoProblem = 'empty' | 'format' | 'size';

/**
 * Checks a chosen file before uploading it. The server checks the content again.
 * @param file - The declared type and size of the file.
 */
export function profilePhotoProblem(file: { readonly type: string; readonly size: number }): ProfilePhotoProblem | null {
  if (file.size === 0) return 'empty';
  if (!PROFILE_PHOTO_TYPES.includes(file.type)) return 'format';
  return file.size > PROFILE_PHOTO_MAX_BYTES ? 'size' : null;
}
