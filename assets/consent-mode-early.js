(function () {
	"use strict";
	var cfg = window.pwcmConfig || {};
	if (!cfg.consentMode) return;
	var map = cfg.consentModeMap || {};
	var categories = null;
	var name = cfg.cookieName || "pwcm_consent";
	var parts = ("; " + document.cookie).split("; " + name + "=");
	if (parts.length > 1) {
		try {
			var stored = JSON.parse(decodeURIComponent(parts.pop().split(";").shift()));
			var valid = stored && stored.g && stored.v === (cfg.version || 1) && stored.t;
			if (valid && cfg.expireDays > 0 && Date.now() > stored.t + cfg.expireDays * 86400000) valid = false;
			if (valid) categories = stored.g;
		} catch (e) { /* invalid cookie: use the configured default */ }
	}
	if (!categories && cfg.model === "optout") {
		categories = {};
		var configured = cfg.categories || [];
		for (var i = 0; i < configured.length; i++) categories[configured[i].key] = true;
	}
	if (!categories) return;
	var gpc = cfg.gpc && (cfg.gpcSignal === true || navigator.globalPrivacyControl === true || navigator.globalPrivacyControl === "1");
	var update = { security_storage: "granted" };
	for (var category in map) {
		if (!Object.prototype.hasOwnProperty.call(map, category)) continue;
		var granted = category === "marketing" && gpc ? false : categories[category] === true;
		var signals = map[category] || [];
		for (var j = 0; j < signals.length; j++) update[signals[j]] = granted ? "granted" : "denied";
	}
	window.dataLayer = window.dataLayer || [];
	if (typeof window.gtag === "function") window.gtag("consent", "update", update);
	else window.dataLayer.push(["consent", "update", update]);
})();
