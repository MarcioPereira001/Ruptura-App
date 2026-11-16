import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyDevicePlatform } from './pwaInstallStore';

test('classifyDevicePlatform detects Apple iOS (iPhone Safari, Chrome iOS, iPadOS) accurately', () => {
  const iphoneSafari = classifyDevicePlatform(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
    'iPhone',
    5
  );
  assert.equal(iphoneSafari.isIOS, true);
  assert.equal(iphoneSafari.isApple, true);
  assert.equal(iphoneSafari.platform, 'ios-safari');
  assert.equal(iphoneSafari.osLabel, 'Apple iOS (iPhone)');

  const iphoneChrome = classifyDevicePlatform(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/122.0.6261.89 Mobile/15E148 Safari/604.1',
    'iPhone',
    5
  );
  assert.equal(iphoneChrome.isIOS, true);
  assert.equal(iphoneChrome.platform, 'ios-chrome');

  const ipadOS = classifyDevicePlatform(
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
    'MacIntel',
    5
  );
  assert.equal(ipadOS.isIOS, true);
  assert.equal(ipadOS.isApple, true);
  assert.equal(ipadOS.osLabel, 'Apple iPadOS');
});

test('classifyDevicePlatform detects Android, Apple macOS Safari, and Windows PC accurately', () => {
  const android = classifyDevicePlatform(
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36',
    'Linux armv8l',
    5
  );
  assert.equal(android.isAndroid, true);
  assert.equal(android.isIOS, false);
  assert.equal(android.platform, 'android');

  const macSafari = classifyDevicePlatform(
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
    'MacIntel',
    0
  );
  assert.equal(macSafari.isIOS, false);
  assert.equal(macSafari.isApple, true);
  assert.equal(macSafari.isMacDesktop, true);
  assert.equal(macSafari.platform, 'mac-safari');

  const windowsChrome = classifyDevicePlatform(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    'Win32',
    0
  );
  assert.equal(windowsChrome.isDesktop, true);
  assert.equal(windowsChrome.isApple, false);
  assert.equal(windowsChrome.platform, 'desktop');
  assert.equal(windowsChrome.osLabel, 'Windows (PC)');
});
