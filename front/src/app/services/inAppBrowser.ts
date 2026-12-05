const IN_APP_MARKERS = /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Snapchat|TikTok|musical_ly|Bytedance|Line\/|MicroMessenger|Twitter|Pinterest|GSA\/|; wv\)/;
const IOS = /iPhone|iPad|iPod/;

/** Tells whether the page runs in an app's embedded browser (social app, QR scanner app) rather than a real browser. */
export function isInAppBrowser(userAgent: string, standalone: boolean): boolean {
	if (standalone) return false;
	const iosWebView = IOS.test(userAgent) && !/Safari\//.test(userAgent);
	return iosWebView || IN_APP_MARKERS.test(userAgent);
}

/** Builds a link asking the phone to reopen `href` in a real browser, or null on platforms that offer none. */
export function externalBrowserUrl(userAgent: string, href: string): string | null {
	if (/Android/.test(userAgent)) {
		const url = new URL(href);
		const scheme = url.protocol.slice(0, -1);
		return `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${scheme};S.browser_fallback_url=${encodeURIComponent(href)};end`;
	}
	if (IOS.test(userAgent)) return `x-safari-${href}`;
	return null;
}
