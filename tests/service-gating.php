<?php namespace ProcessWire;

interface Module {}

#[\AllowDynamicProperties]
class WireData {
	private $wireApi;
	public function setWireApi($wireApi) { $this->wireApi = $wireApi; }
	public function wire() { return $this->wireApi; }
}

class TestSanitizer {
	public function fieldName($value) {
		return preg_replace('/[^a-zA-Z0-9_]+/', '', (string) $value);
	}
	public function entities1($value) {
		return htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8');
	}
}

require dirname(__DIR__) . '/Cookie.module.php';

function failServiceGate(string $message): void {
	fwrite(STDERR, $message . "\n");
	exit(1);
}

$module = new Cookie();
$module->ph_video_posters = 0;
$module->setWireApi((object) ['sanitizer' => new TestSanitizer()]);
$rules = $module->parseRuleLines("youtube.com=external_media:YouTube\nexample.com=statistics");
if($rules !== ['youtube.com' => 'external_media:youtube', 'example.com' => 'statistics']) {
	failServiceGate('Service-aware block rules were not parsed safely.');
}
if($module->matchBlockRule('https://youtube.com/embed/abc', $rules) !== ['category' => 'external_media', 'service' => 'youtube']) {
	failServiceGate('Service-aware block rule did not match.');
}
if($module->matchBlockCategory('https://youtube.com/embed/abc', $rules) !== 'external_media') {
	failServiceGate('Legacy category matching changed for service-aware rules.');
}

$reflection = new \ReflectionClass($module);
$gateScript = $reflection->getMethod('gateScriptTag');
$script = $gateScript->invoke($module, '<script src="https://youtube.com/player.js"></script>', $rules);
if(!str_contains($script, 'data-consent="external_media"') || !str_contains($script, 'data-consent-service="youtube"') || !str_contains($script, 'type="text/plain"')) {
	failServiceGate('Script gating did not emit category and service metadata.');
}
$gateIframe = $reflection->getMethod('gateIframeTag');
$iframe = $gateIframe->invoke($module, '<iframe src="https://youtube.com/embed/abc">', $rules);
if(!str_contains($iframe, 'data-src="https://youtube.com/embed/abc"') || !str_contains($iframe, 'data-consent-service="youtube"')) {
	failServiceGate('Iframe gating did not emit service metadata.');
}

echo "service-aware auto-gating: ok\n";
