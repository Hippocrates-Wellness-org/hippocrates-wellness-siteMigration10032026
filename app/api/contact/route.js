import { NextResponse } from 'next/server';
import { HUBSPOT_FORMS, HUBSPOT_PORTAL_ID } from '../../../lib/hubspotForms';

// Receives every website form and delivers it to the matching HubSpot form
// (see lib/hubspotForms.js). Environment variables, both optional:
//   HUBSPOT_FORM_SUBMIT_DISABLE - "true" stops sending to HubSpot (dry run)
//   FORM_WEBHOOK_URL            - also POST each submission to this endpoint
// The visitor only sees a success message when at least one delivery worked.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FAILED = 'We could not send your message. Please try again, or call us at (561) 287-7140.';
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const fail = (error, status) => NextResponse.json({ ok: false, error }, { status });

async function sendToHubSpot(formName, values, meta) {
  const form = HUBSPOT_FORMS[formName];
  const fields = [];
  for (const [ours, property] of Object.entries(form.fields)) {
    if (values[ours]) fields.push({ name: property, value: values[ours] });
  }
  const origin = {
    hw_source_page: meta.pageUri,
    hw_utm_source: meta.utmSource || 'website',
    hw_utm_campaign: meta.utmCampaign,
    hw_cta_source: `website-form-${formName.toLowerCase()}`,
  };
  for (const property of form.origin) {
    if (origin[property]) fields.push({ name: property, value: origin[property] });
  }
  const context = {};
  if (meta.hutk) context.hutk = meta.hutk;
  if (meta.pageUri) context.pageUri = meta.pageUri;
  if (meta.pageName) context.pageName = meta.pageName;
  const res = await fetch(
    `https://api-na2.hsforms.com/submissions/v3/integration/submit/${HUBSPOT_PORTAL_ID}/${form.guid}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields, context }),
      signal: AbortSignal.timeout(10000),
    },
  );
  // Error bodies can echo what the visitor typed, so log only the error types.
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(`HubSpot ${res.status} ${(body.errors || []).map((e) => e.errorType).join(', ')}`);
  }
}

export async function POST(request) {
  let data;
  try {
    data = await request.json();
  } catch {
    return fail('Invalid request body.', 400);
  }
  if (!data || typeof data !== 'object') return fail('Invalid request body.', 400);

  // Honeypot spam check: bots fill the hidden field.
  if (data.website_url) return NextResponse.json({ ok: true });

  const formName = Object.hasOwn(HUBSPOT_FORMS, data.formName) ? data.formName : 'Contact';
  const values = {};
  for (const key of Object.keys(HUBSPOT_FORMS[formName].fields)) {
    const value = text(data.fields?.[key], key === 'message' ? 5000 : 1000);
    if (value) values[key] = value;
  }
  if (!values.firstname || !values.email) return fail('Name and email are required.', 422);
  if (!EMAIL_RE.test(values.email)) return fail('Please provide a valid email address.', 422);

  const meta = {
    hutk: /^[a-f0-9]{32}$/i.test(data.hutk) ? data.hutk : '',
    pageUri: /^https?:\/\//.test(data.pageUri) ? text(data.pageUri, 500) : '',
    pageName: text(data.pageName, 300),
    utmSource: text(data.utmSource, 100),
    utmCampaign: text(data.utmCampaign, 150),
  };

  let delivered = false;
  if (process.env.HUBSPOT_FORM_SUBMIT_DISABLE !== 'true') {
    try {
      await sendToHubSpot(formName, values, meta);
      delivered = true;
    } catch (err) {
      console.error(`form delivery to HubSpot failed (${formName}):`, err.message);
    }
  }
  const hook = process.env.FORM_WEBHOOK_URL;
  if (hook) {
    try {
      const res = await fetch(hook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ formName, ...values, ...meta, receivedAt: new Date().toISOString() }),
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw new Error(`webhook ${res.status}`);
      delivered = true;
    } catch (err) {
      console.error(`form webhook failed (${formName}):`, err.message);
    }
  }
  return delivered ? NextResponse.json({ ok: true }) : fail(FAILED, 502);
}
