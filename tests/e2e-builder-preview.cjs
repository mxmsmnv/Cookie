const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

const cookieCssPath = path.join(__dirname, '..', 'assets', 'cookie.css');
const builderCssPath = path.join(__dirname, '..', 'assets', 'admin', 'builder.css');

(async () => {
	const browser = await chromium.launch({ headless: true });
	try {
		const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
		await page.setContent(`<!doctype html>
			<div class="pwb-browser" id="pwb-browser">
				<div class="pwb-browser-bar"><i></i><i></i><i></i><span>example.com</span></div>
				<div class="pwb-viewport" id="pwb-viewport" style="height:520px; flex:none">
					<div class="pwcm-root pwcm-preview" data-preview="prefs">
						<div class="pwcm-overlay"></div>
						<section class="pwcm-prefs" hidden>
							<header class="pwcm-prefs-head"><h2 class="pwcm-title">Privacy preferences</h2></header>
							<div class="pwcm-prefs-body">
								<p>Choose which categories of cookies you allow.</p>
								<ul class="pwcm-cats">
									${Array.from({ length: 10 }, (_, index) => `<li class="pwcm-cat"><strong>Category ${index + 1}</strong><p class="pwcm-cat-desc">A deliberately tall category description for overflow testing.</p></li>`).join('')}
								</ul>
							</div>
							<div class="pwcm-actions"><button class="pwcm-btn pwcm-btn-primary">Save preferences</button></div>
							<div class="pwcm-links"><a href="#">Privacy policy</a></div>
						</section>
					</div>
				</div>
			</div>`);
		await page.addStyleTag({ path: cookieCssPath });
		await page.addStyleTag({ path: builderCssPath });

		async function assertContained(label) {
			const state = await page.evaluate(() => {
				const viewport = document.querySelector('.pwb-viewport').getBoundingClientRect();
				const prefs = document.querySelector('.pwcm-prefs');
				const prefsRect = prefs.getBoundingClientRect();
				const body = document.querySelector('.pwcm-prefs-body');
				return {
					display: getComputedStyle(prefs).display,
					prefsTop: prefsRect.top,
					prefsBottom: prefsRect.bottom,
					viewportTop: viewport.top,
					viewportBottom: viewport.bottom,
					bodyClientHeight: body.clientHeight,
					bodyScrollHeight: body.scrollHeight,
					overflowY: getComputedStyle(body).overflowY,
				};
			});

			const geometry = JSON.stringify(state);
			assert.equal(state.display, 'flex', `${label}: preferences keeps its flex layout (${geometry})`);
			assert.ok(state.prefsTop >= state.viewportTop - 1, `${label}: preferences starts inside preview (${geometry})`);
			assert.ok(state.prefsBottom <= state.viewportBottom + 1, `${label}: preferences background contains content (${geometry})`);
			assert.ok(state.bodyScrollHeight > state.bodyClientHeight, `${label}: tall content uses internal scrolling`);
			assert.equal(state.overflowY, 'auto', `${label}: preferences body owns vertical overflow`);
		}

		for (const colorScheme of ['light', 'dark']) {
			await page.emulateMedia({ colorScheme });
			await page.evaluate(dark => document.querySelector('#pwb-browser').classList.toggle('pwb-browser-dark', dark), colorScheme === 'dark');
			await assertContained(`desktop ${colorScheme}`);

			await page.evaluate(() => document.querySelector('#pwb-browser').classList.add('pwb-browser-mobile'));
			await assertContained(`mobile ${colorScheme}`);
			await page.evaluate(() => document.querySelector('#pwb-browser').classList.remove('pwb-browser-mobile'));
		}

		console.log('Design Studio preferences preview E2E: ok');
	} finally {
		await browser.close();
	}
})().catch(error => {
	console.error(error);
	process.exit(1);
});
