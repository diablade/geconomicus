import { externalBrowserUrl, isInAppBrowser } from './inAppBrowser';

const ANDROID_CHROME =
	'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const ANDROID_WEBVIEW =
	'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36';
const IOS_SAFARI =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1';
const IOS_FIREFOX =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/121.0 Mobile/15E148 Safari/605.1.15';
const IOS_INSTAGRAM =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 312.0.0.0';
const IOS_GOOGLE_APP =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/300.0 Mobile/15E148 Safari/604.1';

describe('isInAppBrowser', () => {
	it('lets real browsers through', () => {
		expect(isInAppBrowser(ANDROID_CHROME, false)).toBeFalse();
		expect(isInAppBrowser(IOS_SAFARI, false)).toBeFalse();
		expect(isInAppBrowser(IOS_FIREFOX, false)).toBeFalse();
	});

	it('catches embedded browsers', () => {
		expect(isInAppBrowser(ANDROID_WEBVIEW, false)).toBeTrue();
		expect(isInAppBrowser(IOS_INSTAGRAM, false)).toBeTrue();
		expect(isInAppBrowser(IOS_GOOGLE_APP, false)).toBeTrue();
	});

	it('trusts the installed Home Screen app', () => {
		expect(isInAppBrowser(IOS_INSTAGRAM, true)).toBeFalse();
	});
});

describe('externalBrowserUrl', () => {
	const href = 'https://geco.example/join/abc?x=1';

	it('builds an Android intent that falls back to the page itself', () => {
		expect(externalBrowserUrl(ANDROID_WEBVIEW, href)).toBe(
			'intent://geco.example/join/abc?x=1#Intent;scheme=https;S.browser_fallback_url=https%3A%2F%2Fgeco.example%2Fjoin%2Fabc%3Fx%3D1;end'
		);
	});

	it('hands iOS over to Safari', () => {
		expect(externalBrowserUrl(IOS_INSTAGRAM, href)).toBe('x-safari-https://geco.example/join/abc?x=1');
	});

	it('offers nothing elsewhere', () => {
		expect(externalBrowserUrl('Mozilla/5.0 (Windows NT 10.0)', href)).toBeNull();
	});
});
