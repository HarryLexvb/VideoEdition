import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { loadConfig } from './config';

const token = 'x'.repeat(32);

describe('configuration', () => {
  it('defaults to loopback and explicit local origins', () => {
    const config = loadConfig({});
    assert.equal(config.host, '127.0.0.1');
    assert.ok(config.corsOrigins.includes('http://localhost:5173'));
    assert.ok(!config.corsOrigins.includes('*'));
  });

  it('refuses a wildcard origin', () => {
    assert.throws(() => loadConfig({ CORS_ORIGIN: '*' }), /explicit origins/);
  });

  it('fails closed when exposed without authentication', () => {
    assert.throws(() => loadConfig({ HOST: '0.0.0.0' }), /API_AUTH_TOKEN/);
    assert.throws(() => loadConfig({ HOST: '0.0.0.0', ALLOW_UNAUTHENTICATED: 'yes' }), /API_AUTH_TOKEN/);
    assert.throws(() => loadConfig({ HOST: '0.0.0.0', API_AUTH_TOKEN: 'short' }), /at least 32/);
    assert.equal(loadConfig({ HOST: '0.0.0.0', API_AUTH_TOKEN: token }).authToken, token);
    assert.equal(loadConfig({ HOST: '0.0.0.0', ALLOW_UNAUTHENTICATED: 'true' }).authToken, '');
  });

  it('refuses limits that are not positive integers', () => {
    for (const value of ['0', '-1', '1.5', 'abc']) {
      assert.throws(() => loadConfig({ MAX_CONCURRENT_JOBS: value }), /MAX_CONCURRENT_JOBS/);
    }
  });
});
