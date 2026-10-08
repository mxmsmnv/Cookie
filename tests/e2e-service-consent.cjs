const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium, firefox } = require("playwright");

const cookieJs = fs.readFileSync(path.join(__dirname, "..", "assets", "cookie.js"));
const requestCounts = { youtube: 0, vimeo: 0 };

function pageHtml() {
	const config = {
		prefix: "pwcm",
		cookieName: "pwcm_consent",
		cookieDomain: "",
		version: 1,
		expireDays: 180,
		model: "optin",
		gpc: false,
		dnt: false,
		bots: false,
		autoShow: true,
		bodyClasses: true,
		observe: false,
		reloadOnRevoke: true,
		serviceLevelConsent: true,
		categories: [
			{ key: "necessary", label: "Necessary", required: true, services: [] },
			{ key: "external_media", label: "External media", required: false, services: [
				{ key: "youtube", name: "YouTube" },
				{ key: "vimeo", name: "Vimeo" }
			] }
		],
		cookiesToClear: {},
		serviceCookiesToClear: { youtube: ["yt_test"], vimeo: ["vimeo_test"] }
	};
	return `<!doctype html><html><body>
		<div id="pwcm-root" class="pwcm-root" data-overlay="0">
			<div class="pwcm-overlay" hidden></div>
			<section class="pwcm-banner" hidden>
				<button data-action="prefs">Preferences</button>
			</section>
			<section class="pwcm-prefs" hidden>
				<input type="checkbox" data-consent-cat="necessary" checked disabled>
				<input type="checkbox" data-consent-cat="external_media">
				<input type="checkbox" data-consent-service="youtube" data-consent-parent="external_media">
				<input type="checkbox" data-consent-service="vimeo" data-consent-parent="external_media">
				<button data-action="save">Save</button>
			</section>
			<div class="pwcm-toast" hidden></div>
			<button class="pwcm-fab" data-action="prefs" hidden>Preferences</button>
			<template id="pwcm-ph-tpl"><div class="pwcm-ph"></div></template>
		</div>
		<iframe id="youtube" data-consent="external_media" data-consent-service="youtube" data-src="/embed/youtube"></iframe>
		<iframe id="vimeo" data-consent="external_media" data-consent-service="vimeo" data-src="/embed/vimeo"></iframe>
		<script>window.pwcmConfig=${JSON.stringify(config)};</script>
		<script src="/cookie.js"></script>
	</body></html>`;
}

async function runJourney(browserType, name, url) {
	requestCounts.youtube = 0;
	requestCounts.vimeo = 0;
	const browser = await browserType.launch({ headless: true, timeout: 15000 });
	try {
		const context = await browser.newContext();
		const page = await context.newPage();
		await page.goto(url);
		await page.locator('[data-action="prefs"]').first().click();
		await page.locator('input[data-consent-service="youtube"]').check();
		assert.equal(await page.locator('[data-consent-cat="external_media"]').evaluate(el => el.indeterminate), true);
		await page.locator('[data-action="save"]').click();
		await page.waitForFunction(() => window.pwCookie.hasServiceConsent("youtube"));
		await page.waitForFunction(() => document.querySelector("#youtube") && document.querySelector("#youtube").src.includes("/embed/youtube"));
		assert.equal(requestCounts.youtube, 1, `${name}: YouTube iframe did not load exactly once after consent`);
		assert.equal(requestCounts.vimeo, 0, `${name}: denied Vimeo iframe made a request`);
		const partial = await page.evaluate(() => window.pwCookie.getConsent());
		assert.equal(partial.categories.external_media, false);
		assert.deepEqual(partial.services, { youtube: true, vimeo: false });

		await page.locator('.pwcm-fab').click();
		await page.locator('input[data-consent-service="youtube"]').uncheck();
		await Promise.all([
			page.waitForNavigation(),
			page.locator('[data-action="save"]').click()
		]);
		await page.waitForFunction(() => window.pwCookie && window.pwCookie.getConsent().valid);
		assert.equal(await page.evaluate(() => window.pwCookie.hasServiceConsent("youtube")), false);
		assert.equal(requestCounts.youtube, 1, `${name}: revoked iframe reconnected during automatic reload`);
		assert.equal(requestCounts.vimeo, 0, `${name}: denied Vimeo iframe made a request after reload`);
		await context.close();

		const legacy = await browser.newContext();
		await legacy.addCookies([{
			name: "pwcm_consent",
			value: JSON.stringify({ i: "", v: 1, t: Date.now(), g: { necessary: true, external_media: true } }),
			url
		}]);
		const legacyPage = await legacy.newPage();
		await legacyPage.goto(url);
		const migrated = await legacyPage.evaluate(() => window.pwCookie.getConsent());
		assert.deepEqual(migrated.services, { youtube: true, vimeo: true }, `${name}: legacy category choice was not inherited by services`);
		await legacy.close();
	} finally {
		await browser.close();
	}
}

async function main() {
	const server = http.createServer((request, response) => {
		if (request.url === "/cookie.js") {
			response.writeHead(200, { "content-type": "text/javascript" });
			response.end(cookieJs);
			return;
		}
		if (request.url === "/counts") {
			response.writeHead(200, { "content-type": "application/json" });
			response.end(JSON.stringify(requestCounts));
			return;
		}
		if (request.url === "/embed/youtube") requestCounts.youtube++;
		if (request.url === "/embed/vimeo") requestCounts.vimeo++;
		if (request.url.startsWith("/embed/")) {
			response.writeHead(200, { "content-type": "text/html" });
			response.end("<!doctype html><title>embed</title>");
			return;
		}
		response.writeHead(200, { "content-type": "text/html" });
		response.end(pageHtml());
	});
	await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
	const url = `http://127.0.0.1:${server.address().port}/`;
	try {
		if (process.env.PWCM_MANUAL === "1") {
			console.log(`manual service-consent harness: ${url}`);
			await new Promise(resolve => process.once("SIGINT", resolve));
			return;
		}
		const requested = (process.env.PWCM_BROWSERS || "chromium,firefox").split(",").map(value => value.trim());
		if (requested.includes("chromium")) await runJourney(chromium, "Chromium", url);
		if (requested.includes("firefox")) await runJourney(firefox, "Firefox", url);
		console.log(`service consent and revoke browser E2E (${requested.join(", ")}): ok`);
	} finally {
		await new Promise(resolve => server.close(resolve));
	}
}

main().catch(error => {
	console.error(error);
	process.exitCode = 1;
});
