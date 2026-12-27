'use client';

import { useState } from 'react';
import { formMeta } from './formMeta';

// React re-implementation of the WordPress Contact Form 7 form
// (name / email / phone / subject / message). Posts to /api/contact, which delivers to HubSpot.
export default function ContactForm() {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setStatus('sending');
    setError('');
    const form = e.currentTarget;
    const fd = new FormData(form);
    const [firstname, ...rest] = fd.get('name').trim().split(/\s+/);
    const subject = fd.get('subject').trim();
    const payload = {
      formName: 'Contact',
      fields: {
        firstname,
        lastname: rest.join(' '),
        email: fd.get('email'),
        phone: fd.get('phone'),
        // The HubSpot form has no subject field
        message: [subject && `Subject: ${subject}`, fd.get('message')].filter(Boolean).join('\n'),
      },
      website_url: fd.get('website_url'), // honeypot
      ...formMeta(),
    };
    try {
      const res = await fetch('/api/contact/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok || !body.ok) throw new Error(body.error || 'Submission failed');
      form.reset();
      setStatus('sent');
    } catch (err) {
      setError(err.message || 'There was an error trying to send your message. Please try again later.');
      setStatus('error');
    }
  }

  if (status === 'sent') {
    return <p className="form-success">Thank you for your message. It has been sent.</p>;
  }

  return (
    // The id is the target of the "Send a Message" links on the protocol pages
    <form id="block_sendMessage" className="contact-form" onSubmit={onSubmit}>
      <p className="visually-hidden" aria-hidden="true">
        <label>Website <input name="website_url" tabIndex={-1} autoComplete="off" /></label>
      </p>
      <label>
        Your name
        <input name="name" type="text" required autoComplete="name" />
      </label>
      <label>
        Your email
        <input name="email" type="email" required autoComplete="email" />
      </label>
      <label>
        Your phone
        <input name="phone" type="tel" autoComplete="tel" />
      </label>
      <label>
        Subject
        <input name="subject" type="text" />
      </label>
      <label>
        Your message (optional)
        <textarea name="message" rows={6} />
      </label>
      <button type="submit" disabled={status === 'sending'}>
        {status === 'sending' ? 'Sending…' : 'Submit'}
      </button>
      {status === 'error' && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
