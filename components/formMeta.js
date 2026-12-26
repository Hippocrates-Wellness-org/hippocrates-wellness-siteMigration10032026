// Where a form submission came from: HubSpot's visitor cookie, the page, and the
// campaign tags the visitor arrived with (kept for the visit, so they survive navigation).
const KEY = 'hw-utm';

export function rememberCampaign() {
  const q = new URLSearchParams(window.location.search);
  if (!q.get('utm_source') && !q.get('utm_campaign')) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ utmSource: q.get('utm_source'), utmCampaign: q.get('utm_campaign') }));
  } catch { /* storage blocked */ }
}

export function formMeta() {
  let utm = {};
  try {
    utm = JSON.parse(sessionStorage.getItem(KEY)) || {};
  } catch { /* storage blocked */ }
  return {
    ...utm,
    hutk: document.cookie.match(/(?:^|;\s*)hubspotutk=([^;]+)/)?.[1],
    pageUri: window.location.origin + window.location.pathname,
    pageName: document.title,
  };
}
