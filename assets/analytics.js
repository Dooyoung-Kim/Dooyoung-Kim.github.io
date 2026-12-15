// Count only public production pages. No tags on previews or redirects.
(() => {
  if (location.origin !== 'https://dooyoung.me') return;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  try {
    // Respect earlier opt-outs without creating a new browser identifier.
    if (localStorage.getItem('dooyoung-analytics-consent-v1') === 'denied') return;
  } catch {
    return;
  }
  const beacon = document.createElement('script');
  beacon.type = 'module';
  beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  beacon.dataset.cfBeacon = JSON.stringify({token: '984b21967d5c45f7a8848a02a6c96641'});
  document.head.appendChild(beacon);
})();
