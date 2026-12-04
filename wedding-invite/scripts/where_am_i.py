#!/usr/bin/env python3
"""Where is this skill running? Decides the QA path (SKILL.md step 6). Python 3.8+ standard library only.

    python3 scripts/where_am_i.py            # prints one line: claude-ai | computer | unsure  (+ the reasons)
    python3 scripts/where_am_i.py --no-net   # skip the 4-second Google Fonts reachability probe

claude-ai = the chat sandbox of claude.ai: the folder /mnt/user-data exists, OR Google Fonts cannot be reached.
computer  = a normal computer (no /mnt/user-data, Google Fonts reachable).
unsure    = no sandbox folder, but the probe was skipped or failed oddly: use the SHORT audit path and say so.
Exit code is always 0. The probe asks fonts.googleapis.com for its stylesheet only (a few KB, nothing is sent about the maker).
"""
import os, sys, urllib.request

UP = '/mnt/user-data'                      # [unverified] usual in claude.ai's sandbox; kept as ONE of two signals
URL = 'https://fonts.googleapis.com/css2?family=Rozha+One'


def main():
    why, sandbox = [], False
    if os.path.isdir(UP):
        sandbox = True
        why.append('%s exists (claude.ai chat sandbox)' % UP)
    reach = None
    if '--no-net' not in sys.argv:
        try:
            urllib.request.urlopen(URL, timeout=4).read(64)
            reach = True
            why.append('Google Fonts reachable')
        except Exception as e:
            reach = False
            why.append('Google Fonts NOT reachable (%s)' % type(e).__name__)
    if sandbox or reach is False:
        verdict = 'claude-ai'
    elif reach is True:
        verdict = 'computer'
    else:
        verdict = 'unsure'
        why.append('probe skipped')
    print('%s  (%s)' % (verdict, '; '.join(why)))
    print('fonts: %s' % ('blocked' if reach is False else 'reachable' if reach else 'unknown'))


if __name__ == '__main__':
    main()
