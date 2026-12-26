// HubSpot forms that receive website submissions (portal 243093194). IDs are public
// identifiers, not secrets. `fields` maps our form field names to HubSpot properties;
// anything not listed is not sent, because HubSpot drops or rejects unknown fields.
export const HUBSPOT_PORTAL_ID = '243093194';

const ORIGIN = ['hw_source_page', 'hw_utm_source', 'hw_utm_campaign', 'hw_cta_source'];

export const HUBSPOT_FORMS = {
  Plan: {
    guid: 'ed3dcad7-c278-44f0-b7b2-b15409a273ac',
    origin: ORIGIN,
    fields: {
      firstname: 'firstname', lastname: 'lastname', email: 'email', phone: 'phone', country: 'country',
      message: 'message', timing: 'hw_timing', guests: 'hw_guests', prefer: 'hw_prefer_contact',
      heard: 'hw_heard', interest: 'hw_interest', consent: 'hw_privacy_consent', updates: 'hw_updates_optin',
    },
  },
  Ambassadors: {
    guid: '388c1a54-1353-40b1-a07e-d18ee9e7dc19',
    origin: ORIGIN,
    fields: {
      firstname: 'firstname', lastname: 'lastname', email: 'email', phone: 'phone', country: 'country',
      platform: 'hw_platform', url: 'hw_channel_url', url2: 'hw_channel_url_2', audience: 'hw_audience_size',
      focus: 'hw_content_focus', been: 'hw_past_guest', about: 'hw_audience_note', why: 'hw_why_hippocrates',
      kit: 'hw_media_kit', updates: 'hw_updates_optin',
    },
  },
  Corporate: {
    guid: '878fd127-f122-41d9-a349-46bccd23d22d',
    origin: ORIGIN,
    fields: {
      firstname: 'firstname', lastname: 'lastname', email: 'email', phone: 'phone', company: 'company',
      role: 'jobtitle', size: 'hw_group_size', interest: 'hw_interest', timing: 'hw_timing', heard: 'hw_heard',
      message: 'message',
    },
  },
  Contact: {
    guid: '3f5d6bb9-c76f-44b7-bf32-f40ec4068ec5',
    origin: [],
    fields: { firstname: 'firstname', lastname: 'lastname', email: 'email', phone: 'phone', message: 'message' },
  },
};
