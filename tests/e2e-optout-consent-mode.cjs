const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const moduleRoot = path.join(__dirname, '..');
const cookieJs = fs.readFileSync(path.join(moduleRoot, 'assets', 'cookie.js'), 'utf8');
const earlyJs = fs.readFileSync(path.join(moduleRoot, 'assets', 'consent-mode-early.js'), 'utf8');
const cookieCss = fs.readFileSync(path.join(moduleRoot, 'assets', 'cookie.css'), 'utf8');

function html({ endpoint = '', cookieName = 'pwcm_consent' } = {}) {
	const config = {
		prefix: 'pwcm', cookieName, cookieDomain: '', version: 1,
		expireDays: 180, model: 'optout', gpc: true, gpcSignal: false,
		geoMode: false, geoConfigUrl: endpoint, dnt: false, bots: false,
		autoShow: true, bodyClasses: true, observe: false, reloadOnRevoke: false,
		consentMode: true,
		consentModeMap: {
			statistics: ['analytics_storage'],
			marketing: ['ad_storage', 'ad_user_data', 'ad_personalization']
		},
		categories: [
			{ key: 'necessary', required: true, services: [] },
			{ key: 'statistics', required: false, services: [] },
			{ key: 'marketing', required: false, services: [] }
		],
		cookiesToClear: {}, serviceCookiesToClear: {}, serviceLevelConsent: false
	};
	const defaults = {
		ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
		analytics_storage: 'denied', functionality_storage: 'denied',
		personalization_storage: 'denied', security_storage: 'granted', wait_for_update: 500
	};
	return `<!doctype html><html><head>
		<meta name="viewport" content="width=device-width,initial-scale=1">
		<link rel="stylesheet" href="/cookie.css">
		<script>window.dataLayer=[];function gtag(){dataLayer.push(arguments)};gtag('consent','default',${JSON.stringify(defaults)});</script>
		<script>window.pwcmConfig=${JSON.stringify(config)};</script>
		<script>${earlyJs}</script>
		<script>window.__gtmSaw=dataLayer.map(function(entry){return Array.prototype.slice.call(entry)});</script>
	</head><body>
		<main style="max-width:760px;margin:48px auto;padding:0 24px;font:16px/1.5 system-ui">
			<h1>Cookie opt-out / Consent Mode harness</h1>
			<p>This local page makes no third-party requests. Use the consent banner, then reload to test the stored choice before GTM.</p>
			<h2>Observed state</h2>
			<pre id="harness-state" aria-live="polite" style="white-space:pre-wrap;padding:18px;background:#f2f4f8;border-radius:10px"></pre>
		</main>
		<div id="pwcm-root" class="pwcm-root" data-layout="box" data-position="bottom-right" data-overlay="0">
			<div class="pwcm-overlay" hidden></div>
			<section class="pwcm-banner" hidden>
				<h2 class="pwcm-title">Opt-out test</h2>
				<p class="pwcm-text">Optional categories start enabled until you refuse them.</p>
				<div class="pwcm-actions"><button class="pwcm-btn pwcm-btn-secondary" data-action="reject">Only necessary</button></div>
			</section>
			<section class="pwcm-prefs" hidden>
				<input data-consent-cat="necessary" type="checkbox" checked disabled>
				<input data-consent-cat="statistics" type="checkbox">
				<input data-consent-cat="marketing" type="checkbox">
			</section>
			<div class="pwcm-toast" hidden></div><button class="pwcm-fab" data-action="prefs" hidden></button>
			<template id="pwcm-ph-tpl"><div class="pwcm-ph"></div></template>
		</div>
		<script>
			window.__renderHarness = function () {
				var entry = window.__gtmSaw.filter(function (item) { return item[0] === 'consent' && item[1] === 'update'; })[0];
				var early = entry ? entry[2] : {};
				var runtime = window.pwCookie ? window.pwCookie.getConsent() : null;
				document.getElementById('harness-state').textContent =
					'Early state seen before GTM:\\n' + JSON.stringify(early, null, 2) +
					'\\n\\nRuntime consent:\\n' + JSON.stringify(runtime, null, 2) +
					'\\n\\nConfigured model: ' + window.pwcmConfig.model;
			};
			document.addEventListener('pwcm:init', function () { setTimeout(window.__renderHarness, 0); });
			document.addEventListener('pwcm:save', function () { setTimeout(window.__renderHarness, 0); });
		</script>
		<script>${cookieJs}</script>
	</body></html>`;
}

function consentUpdate(entries) {
	return entries.find(entry => entry[0] === 'consent' && entry[1] === 'update');
}

(async () => {
	const server = http.createServer((request, response) => {
		if (request.url === '/cookie.css') {
			response.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
			response.end(cookieCss);
			return;
		}
		if (request.url === '/fail') {
			response.writeHead(503, { 'content-type': 'application/json' });
			response.end('{}');
			return;
		}
		const endpoint = request.url === '/endpoint-failure' ? '/fail' : '';
		response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
		response.end(html({ endpoint, cookieName: endpoint ? 'pwcm_fail_consent' : 'pwcm_consent' }));
	});
	await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
	const origin = `http://127.0.0.1:${server.address().port}`;
	if (process.env.PWCM_MANUAL === '1') {
		console.log(`opt-out harness: ${origin}/`);
		console.log(`failed-endpoint harness: ${origin}/endpoint-failure`);
		await new Promise(resolve => process.once('SIGINT', resolve));
		await new Promise(resolve => server.close(resolve));
		return;
	}
	const browser = await chromium.launch({ headless: true });
	try {
		const fresh = await browser.newContext();
		const page = await fresh.newPage();
		await page.goto(origin);
		let early = consentUpdate(await page.evaluate(() => window.__gtmSaw));
		assert.equal(early[2].analytics_storage, 'granted');
		assert.equal(early[2].ad_storage, 'granted');
		assert.equal(await page.evaluate(() => window.pwCookie.getConsent().categories.statistics), true);
		await page.locator('[data-action="reject"]').click();
		assert.equal(await page.evaluate(() => window.pwCookie.hasConsent('necessary')), true);
		assert.equal(await page.evaluate(() => window.pwCookie.hasConsent('statistics')), false);
		assert.equal(await page.evaluate(() => window.pwCookie.hasConsent('marketing')), false);
		await fresh.close();

		const stored = await browser.newContext();
		await stored.addCookies([{
			name: 'pwcm_consent', url: origin,
			value: encodeURIComponent(JSON.stringify({ v: 1, t: Date.now(), g: { necessary: true, statistics: true, marketing: false } }))
		}]);
		const storedPage = await stored.newPage();
		await storedPage.goto(origin);
		early = consentUpdate(await storedPage.evaluate(() => window.__gtmSaw));
		assert.equal(early[2].analytics_storage, 'granted');
		assert.equal(early[2].ad_storage, 'denied');
		await stored.close();

		const gpc = await browser.newContext();
		await gpc.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true }));
		const gpcPage = await gpc.newPage();
		await gpcPage.goto(origin);
		early = consentUpdate(await gpcPage.evaluate(() => window.__gtmSaw));
		assert.equal(early[2].analytics_storage, 'granted');
		assert.equal(early[2].ad_storage, 'denied');
		await gpc.close();

		const failedEndpoint = await browser.newContext();
		const failedPage = await failedEndpoint.newPage();
		await failedPage.goto(`${origin}/endpoint-failure`);
		await failedPage.waitForFunction(() => window.pwCookie);
		assert.equal(await failedPage.evaluate(() => window.pwCookie.getConsent().categories.statistics), true);
		assert.equal(await failedPage.evaluate(() => window.pwcmConfig.model), 'optout');
		await failedEndpoint.close();

		console.log('opt-out and early Consent Mode browser E2E: ok');
	} finally {
		await browser.close();
		await new Promise(resolve => server.close(resolve));
	}
})().catch(error => {
	console.error(error);
	process.exit(1);
});
