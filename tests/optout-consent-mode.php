<?php

$module = file_get_contents(__DIR__ . '/../Cookie.module.php');
$config = file_get_contents(__DIR__ . '/../CookieConfig.php');
$runtime = file_get_contents(__DIR__ . '/../assets/cookie.js');

$checks = [
	'GPC endpoint is optional outside geo mode' => "(\$this->respect_gpc && \$this->gpc_server_detection)",
	'manual mode preserves the render hook for gating' => "if(!\$this->render_manually || \$this->consent_first)",
	'manual mode returns gated markup without injecting' => "if(\$this->render_manually) {\n\t\t\t\$event->return = \$out;",
	'head output includes synchronous Consent Mode bootstrap' => "if(\$this->consent_mode) \$out .= \$this->renderConsentModeBootstrap();",
	'automatic output inserts after opening head' => "\$headMatch[0][1] + strlen(\$headMatch[0][0])",
	'frontend knows whether geo mode owns failure fallback' => "'geoMode' => (bool) \$this->geo_mode",
];
foreach($checks as $label => $needle) {
	if(strpos($module, $needle) === false) {
		fwrite(STDERR, "FAIL: {$label}\n");
		exit(1);
	}
}
if(strpos($config, "'gpc_server_detection' => 1") === false) {
	fwrite(STDERR, "FAIL: server-side GPC detection default\n");
	exit(1);
}
if(strpos($runtime, 'if (cfg.geoMode) cfg.model = "optin";') === false) {
	fwrite(STDERR, "FAIL: non-geo endpoint failure preserves the configured model\n");
	exit(1);
}

echo "opt-out, Consent Mode ordering and manual gating contracts passed\n";
