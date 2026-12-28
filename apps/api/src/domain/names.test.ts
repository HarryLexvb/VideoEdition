import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { isSafeFileName, isSafeUploadId } from './names';

const HOSTILE = ['', '.', '..', '../x', '..\\x', '/etc/passwd', 'a/b', 'a\\b', '.env', 'a b', 'a"b', 'a\nb', 'a\0b'];

describe('identifiers that become file names', () => {
  it('rejects traversal, separators and control characters', () => {
    for (const value of HOSTILE) {
      assert.equal(isSafeUploadId(value), false, JSON.stringify(value));
      assert.equal(isSafeFileName(value), false, JSON.stringify(value));
    }
  });

  it('accepts tusd ids and generated result names', () => {
    assert.ok(isSafeUploadId('24e533e02ec3bc40c387f1a0e460e216'));
    assert.ok(isSafeFileName('audio_01_segundo_12_a_segundo_18_1a2b3c4d.mp3'));
    assert.ok(isSafeFileName('export_0b9f6c1e-3f0a-4a57-9a53-1f6f0f6f6b10.mp4'));
  });
});
