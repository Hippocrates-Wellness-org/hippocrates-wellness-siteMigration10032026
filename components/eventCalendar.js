// "Google Calendar" / "iCal" links on event pages. WordPress handled these with
// theme JS and /event/ical/?id=…; here both are built from the link's data-* attributes.
const TZ = 'America/New_York';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const pad = (n) => String(n).padStart(2, '0');
// Dates are plain calendar dates held at UTC midnight, so the visitor's zone never shifts them.
const ymd = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);

// Understands "Saturday, January 23, 2027", "April 14-16, 2027", "Thursday, September 24",
// "Every Friday" and "Every 7th of the Month". Returns null for anything else (e.g. TBA).
export function parseEventDate(text, now = new Date()) {
  const s = (text || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  let m = s.match(/^every (\w{3})\w*day$/);
  if (m && DAYS.includes(m[1])) {
    const day = DAYS.indexOf(m[1]);
    return {
      first: addDays(today, (day - today.getUTCDay() + 7) % 7),
      rrule: `RRULE:FREQ=WEEKLY;BYDAY=${m[1].slice(0, 2).toUpperCase()}`,
    };
  }
  m = s.match(/^every (\d{1,2})(?:st|nd|rd|th) of the month$/);
  if (m && +m[1] >= 1 && +m[1] <= 28) {
    const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), +m[1]));
    if (first < today) first.setUTCMonth(first.getUTCMonth() + 1);
    return { first, rrule: `RRULE:FREQ=MONTHLY;BYMONTHDAY=${+m[1]}` };
  }
  m = s.match(/^(?:(\w{3})\w*day, )?([a-z]{3})[a-z]*\.? (\d{1,2})(?: ?[-–] ?(\d{1,2}))?(?:, ?(\d{4}))?$/);
  if (!m) return null;
  const month = MONTHS.indexOf(m[2]);
  if (month < 0) return null;
  let year = m[5] && +m[5];
  if (!year) {
    // No year given: use the nearest one in which the stated weekday is right
    const y = today.getUTCFullYear();
    year = [y, y + 1, y - 1].find((c) => !m[1] || new Date(Date.UTC(c, month, +m[3])).getUTCDay() === DAYS.indexOf(m[1]));
    if (!year) return null;
  }
  const first = new Date(Date.UTC(year, month, +m[3]));
  const last = m[4] ? new Date(Date.UTC(year, month, +m[4])) : null;
  if (first.getUTCDate() !== +m[3] || (last && last <= first)) return null;
  return { first, last };
}

const minutes = (text) => {
  const m = (text || '').trim().match(/^(\d{1,2})(?::(\d{2}))? ?([ap])\.?m/i);
  return m ? (+m[1] % 12) * 60 + +(m[2] || 0) + (m[3].toLowerCase() === 'p' ? 720 : 0) : null;
};

export function buildEvent(data, now) {
  const when = parseEventDate(data.date, now);
  if (!when) return null;
  const start = minutes(data.starttime);
  const base = { title: data.title || 'Event', desc: data.desc || '', address: data.address || '', rrule: when.rrule };
  // Multi-day events, and those without a start time, go in as all-day (end date is exclusive)
  if (when.last || start === null) {
    return { ...base, allDay: true, start: ymd(when.first), end: ymd(addDays(when.last || when.first, 1)) };
  }
  let end = minutes(data.endtime);
  if (end === null) end = start + 60;
  if (end <= start) end += 1440;
  const stamp = (min) => `${ymd(addDays(when.first, Math.floor(min / 1440)))}T${pad(Math.floor((min % 1440) / 60))}${pad(min % 60)}00`;
  return { ...base, allDay: false, start: stamp(start), end: stamp(end) };
}

export function googleCalendarUrl(ev, pageUrl) {
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates: `${ev.start}/${ev.end}`,
    ctz: TZ,
    // Google rejects very long links
    details: [ev.desc.slice(0, 1000), pageUrl].filter(Boolean).join('\n\n'),
    location: ev.address,
  });
  if (ev.rrule) q.set('recur', ev.rrule);
  return `https://calendar.google.com/calendar/render?${q}`;
}

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
// RFC 5545: lines are at most 75 bytes, continued with a leading space
const fold = (line) => {
  const enc = new TextEncoder();
  const out = [];
  let cur = '';
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > 74) { out.push(cur); cur = ' '; size = 1; }
    cur += ch;
    size += n;
  }
  out.push(cur);
  return out.join('\r\n');
};

export function icsFile(ev, pageUrl, now = new Date()) {
  const at = (name, v) => (ev.allDay ? `${name};VALUE=DATE:${v}` : `${name};TZID=${TZ}:${v}`);
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hippocrates Wellness//Events//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE', `TZID:${TZ}`,
    'BEGIN:DAYLIGHT', 'DTSTART:20070311T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU', 'TZOFFSETFROM:-0500', 'TZOFFSETTO:-0400', 'TZNAME:EDT', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'DTSTART:20071104T020000', 'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU', 'TZOFFSETFROM:-0400', 'TZOFFSETTO:-0500', 'TZNAME:EST', 'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:${ev.start}-${ev.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@hippocrateswellness.org`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    at('DTSTART', ev.start), at('DTEND', ev.end),
    ev.rrule,
    `SUMMARY:${esc(ev.title)}`,
    ev.desc && `DESCRIPTION:${esc(ev.desc)}`,
    ev.address && `LOCATION:${esc(ev.address)}`,
    pageUrl && `URL:${pageUrl}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).map(fold).join('\r\n') + '\r\n';
}

// Click handler: returns true when the click was on one of the calendar links.
export function handleCalendarClick(e) {
  const link = e.target.closest?.('.event_google a, .event_ical a');
  if (!link) return false;
  e.preventDefault();
  const ev = buildEvent(link.dataset);
  if (!ev) return true;
  const page = window.location.origin + window.location.pathname;
  if (link.closest('.event_google')) {
    window.open(googleCalendarUrl(ev, page), '_blank', 'noopener');
    return true;
  }
  const url = URL.createObjectURL(new Blob([icsFile(ev, page)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ev.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'event'}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}
