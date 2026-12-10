import { expect, test } from '@playwright/test';
import { detectPwaPlatform } from '../src/services/pwaPlatform';

test('recognizes iPhone and iPad user agents', () => {
  expect(detectPwaPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 'iPhone', 5))
    .toEqual({ isIOS: true, isAndroid: false });
  expect(detectPwaPlatform('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)', 'iPad', 5))
    .toEqual({ isIOS: true, isAndroid: false });
});

test('recognizes iPadOS when Safari reports a Mac desktop user agent', () => {
  expect(detectPwaPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', 'MacIntel', 5))
    .toEqual({ isIOS: true, isAndroid: false });
});

test('distinguishes Android phones from desktop browsers', () => {
  expect(detectPwaPlatform('Mozilla/5.0 (Linux; Android 15)', 'Linux armv8l', 5))
    .toEqual({ isIOS: false, isAndroid: true });
  expect(detectPwaPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32', 0))
    .toEqual({ isIOS: false, isAndroid: false });
});
