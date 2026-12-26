#!/usr/bin/env python3
"""Point every HubSpot booking link at BOOKING_URL and add tracking tags.

HubSpot saves utm_source, utm_medium and utm_campaign on the contact ("Source /
Medium / Campaign of last booking in meetings tool"). The campaign names the
program or topic; utm_content names the page or menu spot (kept in the URL only).
Safe to re-run: do so after re-scraping pages.

Usage: python tools/tag_booking_links.py
"""
import glob, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scrape_live import ROOT
from scrape_popups import BOOKING_URL

GENERAL = 'free-consultation'
LTP, CANCER = 'life-transformation-program', 'comprehensive-cancer-wellness-program'
# Old per-program meeting pages -> campaign (several programs can share a page)
OLD_SLUGS = {'life-transformation-program': LTP, 'comprehensive-cancer-program': CANCER,
             'paradise-passport': 'paradise-passport', 'vitality-program': 'vitality-program',
             'book-a-free-consultation': GENERAL}
LINK = re.compile(r'https://meetings-na2\.hubspot\.com/(?:(?:marketing-1|it-recovery)/([a-z0-9-]+)|'
                  r'michael-brubeck/book-a-consultation)(\?[^"\'\s<>\\]*)?')

def campaign(path):
    last = path.split('/')[-1]
    for program in (LTP, CANCER, 'paradise-passport', 'vitality-program'):
        if program in path:
            return program
    if path.startswith('health-challenges/'):
        return 'health-' + re.sub(r'-(?:2|hw)$', '', last)
    if 'accommodation-categories' in path:
        return 'accommodations'
    return GENERAL

def tag(text, name, content):
    def sub(m):
        if m.group(2) and 'utm_campaign=' in m.group(2):
            return m.group(0)
        old = OLD_SLUGS.get((m.group(1) or '').rstrip('-'))
        return (f'{BOOKING_URL}?utm_source=website&amp;utm_medium=booking-button'
                f'&amp;utm_campaign={old or name}&amp;utm_content={content}')
    return LINK.sub(sub, text)

def main():
    changed = 0
    for f in glob.glob(os.path.join(ROOT, 'content', '**', '*.json'), recursive=True):
        raw = open(f, encoding='utf-8', newline='').read()
        if 'meetings-na2.hubspot.com' not in raw:
            continue
        doc = json.loads(raw)
        if os.path.basename(f) == 'live-chrome.json':
            # the announcement bar comes before the "Book Now" button
            i = doc['header'].index('<img')
            doc['header'] = tag(doc['header'][:i], GENERAL, 'top-bar') + tag(doc['header'][i:], GENERAL, 'main-menu')
            doc['footer'] = tag(doc['footer'], GENERAL, 'footer')
            doc['popups'] = {k: tag(v, GENERAL, 'mobile-menu') for k, v in doc['popups'].items()}
        else:
            page = 'home' if doc['path'] in ('home', 'home-2') else doc['path']
            for k in ('content', 'content_live'):
                if doc.get(k):
                    doc[k] = tag(doc[k], campaign(page), page.split('/')[-1])
        new = json.dumps(doc, ensure_ascii=False) + ('\n' if raw.endswith('\n') else '')
        if new != raw:
            open(f, 'w', encoding='utf-8', newline='').write(new)
            changed += 1
    for f in glob.glob(os.path.join(ROOT, 'public', 'hw-landing', '*.html')) + \
            glob.glob(os.path.join(ROOT, 'public', 'wp-content', 'uploads', '**', 'landing.html'), recursive=True):
        raw = open(f, encoding='utf-8', newline='').read()
        new = tag(raw, LTP, 'the-' + LTP)
        if new != raw:
            open(f, 'w', encoding='utf-8', newline='').write(new)
            changed += 1
    print('files changed:', changed)

if __name__ == '__main__':
    main()
