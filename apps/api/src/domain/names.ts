// Identifiers that become file names. Rejecting here keeps paths inside their directories.

const UPLOAD_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,255}$/;
const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/;

export function isSafeUploadId(value: unknown): value is string {
  return typeof value === 'string' && UPLOAD_ID.test(value);
}

/** A bare file name: no separators, no leading dot. */
export function isSafeFileName(value: unknown): value is string {
  return typeof value === 'string' && FILE_NAME.test(value);
}
