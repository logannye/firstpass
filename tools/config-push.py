#!/usr/bin/env python3
"""Preview and apply `supabase config push` without it answering for you.

    python3 tools/config-push.py preview --project-ref <ref>
    python3 tools/config-push.py apply   --project-ref <ref> --differences <sha256>
    python3 tools/config-push.py rehearse
    python3 tools/config-push.py --self-test

Why this exists. `supabase config push` sends the whole of supabase/config.toml
to the live project, section by section, and asks before each section it would
change. It has no dry-run flag. When its input is not a terminal (a script, a
pipe, an AI agent's shell) it waits one millisecond for an answer and then
takes the default, which is YES. On 2026-11-11 a push meant only to show the
differences applied them, and for a few minutes nobody could sign in.

At a real terminal the question waits for a typed line, and "n" means no. So
this runs the CLI under a pseudo-terminal and types the answers:

  preview   "n" to every question. Prints the differences and a fingerprint
            (SHA-256) of the sign-in section's. Writes nothing to the project.
  apply     "y" to the sign-in question alone, and only if the differences
            printed above it have the fingerprint given with --differences,
            that is, they are the ones somebody read. "n" to everything else,
            including a question about a paid add-on. A changed value that
            preview hides (anything that looks like a secret) is not one
            anybody read, so differences with one get "n" as well, unless
            --hidden-values-ok is given.
  rehearse  proves, on a harmless local command in a scratch folder, that on
            this machine the CLI waits for an answer, obeys "n" and obeys "y".
            preview and apply both run it first and stop if it fails.

Nothing here answers yes by default, a watchdog ends a run that stalls (the
CLI itself would answer YES after ten minutes, so the watchdog is never
allowed more than five), and nothing but an answer is ever typed: stray bytes
on the line would be read as "not y or n", which the CLI also takes as YES.

Read from the CLI's source at v2.98.2 (internal/utils/console.go,
pkg/config/updater.go) and rehearsed on 2026-11-12.
"""
import argparse
import hashlib
import os
import pty
import re
import select
import shutil
import signal
import sys
import tempfile
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Colour and cursor codes, and the questions a program asks its terminal
# (ended by a bell or by ESC-backslash). They are stripped before anything is
# matched; they are never answered.
ANSI = re.compile(
    r'\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)'
    r'|\x1b[P^_X][^\x1b]*\x1b\\'
    r'|\x1b\[[0-9;?<=>!]*[ -/]*[@-~]'
    r'|\x1b[@-Z\\-_]'
)
CONTROL = re.compile(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]')
LEADING_NOISE = re.compile(r'^[^A-Za-z]*')
QUESTION = re.compile(r'([^\n]*\[(?:Y/n|y/N)\] )\Z')
AUTH_MARK = 'Updating Auth service with config:'
AUTH_QUESTION = 'Do you want to push auth config to remote? [Y/n] '
SECRETISH = re.compile(
    r'^(?P<head>[+\- ]?\s*[\w."\[\]]*?(?:secret|secrets|_token|pass|_key|private_jwk)"?\s*=\s*)(?P<value>.+)$',
    re.IGNORECASE,
)
# At a question nobody answers, the CLI answers YES by itself after ten
# minutes. The watchdog has to end a stalled run well before that, so it is
# never allowed to wait longer than this, whatever --deadline says.
CLI_ANSWERS_ITSELF_AFTER = 600.0
MAX_DEADLINE = 300.0


def clean(raw):
    text = ANSI.sub('', raw.decode('utf-8', 'replace'))
    text = text.replace('\r\n', '\n').replace('\r', '\n')
    return CONTROL.sub('', text)


def normalise(block):
    lines = [line.rstrip() for line in block.split('\n')]
    while lines and not lines[0]:
        lines.pop(0)
    while lines and not lines[-1]:
        lines.pop()
    return '\n'.join(lines)


def auth_differences(text_before_question):
    """What the CLI printed between the sign-in marker and its question."""
    at = text_before_question.rfind(AUTH_MARK)
    if at < 0:
        return None
    return normalise(text_before_question[at + len(AUTH_MARK):].lstrip(' '))


def fingerprint(block):
    return hashlib.sha256(block.encode('utf-8')).hexdigest()


def redact(text):
    out = []
    for line in text.split('\n'):
        found = SECRETISH.match(line)
        out.append(found.group('head') + '[redacted]' if found else line)
    return '\n'.join(out)


def hidden_changes(block):
    """The changed lines whose value preview does not show. The fingerprint
    covers them all the same, so on its own it would approve a value that
    nobody read."""
    return [line for line in block.split('\n') if line.startswith(('+', '-')) and SECRETISH.match(line)]


def decide(policy, question, before, approved, hidden_ok=False):
    """The answer to type, or None to type nothing, and why."""
    if policy == 'silent':
        return None, 'rehearsal: say nothing'
    if policy == 'no':
        return 'n', 'no to everything'
    if policy == 'rehearse-yes':
        if question.startswith('Generate VS Code settings for Deno?'):
            return 'y', 'rehearsal: yes to the first question'
        return 'n', 'rehearsal: no to any other question'
    if policy == 'apply':
        if question != AUTH_QUESTION:
            return 'n', 'not the sign-in question'
        block = auth_differences(before)
        if block is None:
            return 'n', 'no sign-in differences above the question'
        if not approved or fingerprint(block) != approved:
            return 'n', 'the differences are not the ones that were read (' + fingerprint(block) + ')'
        if hidden_changes(block) and not hidden_ok:
            return 'n', 'the differences change a value that preview hides, and --hidden-values-ok was not given'
        return 'y', 'the differences are the ones that were read'
    return 'n', 'unknown policy'


def drive(argv, cwd, policy, approved='', deadline=120.0, hidden_ok=False):
    """Run argv under a pseudo-terminal, answering by policy. Returns a dict."""
    deadline = min(deadline, MAX_DEADLINE)
    pid, fd = pty.fork()
    if pid == 0:
        os.chdir(cwd)
        os.execvp(argv[0], argv)
    start = time.time()
    raw = b''
    answered_upto = 0
    last_data = time.time()
    questions = []
    stopped = False
    while True:
        if time.time() - start > deadline:
            try:
                os.kill(pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            stopped = True
            break
        ready, _, _ = select.select([fd], [], [], 0.2)
        if ready:
            try:
                chunk = os.read(fd, 65536)
            except OSError:
                chunk = b''
            if not chunk:
                break
            raw += chunk
            last_data = time.time()
            continue
        if time.time() - last_data < 0.4:
            continue
        text = clean(raw)
        found = QUESTION.search(text)
        if found and found.start(1) >= answered_upto:
            question = LEADING_NOISE.sub('', found.group(1))
            answer, why = decide(policy, question, text[:found.start(1)], approved, hidden_ok)
            questions.append({'question': question.strip(), 'answer': answer, 'why': why})
            answered_upto = len(text)
            if answer is not None:
                os.write(fd, (answer + '\n').encode())

    status = None
    waited = time.time()
    while time.time() - waited < 5:
        done, got = os.waitpid(pid, os.WNOHANG)
        if done:
            status = got
            break
        time.sleep(0.1)
    if status is None:
        try:
            os.kill(pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        _, status = os.waitpid(pid, 0)
        stopped = True
    text = clean(raw)
    at = text.find(AUTH_QUESTION)
    block = auth_differences(text[:at]) if at >= 0 else None
    return {
        'text': text,
        'questions': questions,
        'yes': sum(1 for q in questions if q['answer'] == 'y'),
        'stopped_by_watchdog': stopped,
        'exit': os.waitstatus_to_exitcode(status),
        'auth_differences': block,
    }


def refuse_if_forced_yes(extra):
    for name in os.environ:
        if name.upper() == 'SUPABASE_YES':
            sys.exit('SUPABASE_YES is set: the CLI would answer yes to everything. Unset it.')
    if any(a in ('--yes', '-y') or a.startswith('--yes=') for a in extra):
        sys.exit('--yes would answer yes to everything. Leave it out.')


def rehearse(cli, quiet=False):
    """`supabase init -i` asks a default-YES question and writes local files
    only. Three runs in scratch folders: answer no, answer yes, say nothing."""
    say = (lambda *_: None) if quiet else print
    ok = True
    for name, policy, deadline in (('no', 'no', 60), ('yes', 'rehearse-yes', 60), ('silence', 'silent', 12)):
        folder = tempfile.mkdtemp(prefix='config-push-rehearsal-')
        try:
            run = drive([cli, 'init', '-i'], folder, policy, deadline=deadline)
            wrote = os.path.exists(os.path.join(folder, '.vscode', 'settings.json'))
            asked = [q['question'] for q in run['questions']]
            first = asked[:1] == ['Generate VS Code settings for Deno? [Y/n]']
            if name == 'no':
                # Obeyed: nothing written, and the follow-up question was asked.
                good = first and not wrote and len(asked) == 2 and run['exit'] == 0
            elif name == 'yes':
                good = first and wrote and run['exit'] == 0
            else:
                # Waited: still at the question when the watchdog ended it.
                good = first and not wrote and run['stopped_by_watchdog']
            say(f"  rehearsal, {name}: {'as expected' if good else 'NOT as expected'}"
                f" (asked {len(asked)}, wrote the file: {'yes' if wrote else 'no'})")
            ok = ok and good
        finally:
            shutil.rmtree(folder, ignore_errors=True)
    return ok


def self_test():
    noisy = b'\x1b]11;?\x1b\\\x1b[6nDo you want to push auth config to remote? [Y/n] '
    text = clean(noisy)
    assert text == AUTH_QUESTION, repr(text)
    assert LEADING_NOISE.sub('', '11;?' + AUTH_QUESTION) == AUTH_QUESTION
    found = QUESTION.search('a\nb [y/N] ')
    assert found is not None and found.group(1) == 'b [y/N] '
    assert QUESTION.search('a [Y/n] \nmore') is None, 'a question that was already answered'
    before = 'Remote API config is up to date.\n' + AUTH_MARK + ' diff\n-a = 1  \n+a = 2\n\n'
    block = auth_differences(before)
    assert block == 'diff\n-a = 1\n+a = 2', repr(block)
    good = fingerprint(block)
    assert good == hashlib.sha256(b'diff\n-a = 1\n+a = 2').hexdigest()
    assert decide('no', AUTH_QUESTION, before, good)[0] == 'n'
    assert decide('silent', AUTH_QUESTION, before, good)[0] is None
    assert decide('apply', AUTH_QUESTION, before, good)[0] == 'y'
    assert decide('apply', AUTH_QUESTION, before, '0' * 64)[0] == 'n', 'differences nobody read'
    assert decide('apply', AUTH_QUESTION, before, '')[0] == 'n'
    assert decide('apply', AUTH_QUESTION, 'no marker', good)[0] == 'n'
    assert decide('apply', AUTH_QUESTION, before + 'one more line\n', good)[0] == 'n', 'differences that changed'
    for other in ('Do you want to push api config to remote? [Y/n] ',
                  'Do you want to push db config to remote? [Y/n] ',
                  'Do you want to push storage config to remote? [Y/n] ',
                  'Enabling Advanced MFA Phone will cost you $75 per month. Keep it enabled? [Y/n] ',
                  ' ' + AUTH_QUESTION, AUTH_QUESTION.strip()):
        assert decide('apply', other, before, good)[0] == 'n', other
    assert decide('nonsense', AUTH_QUESTION, before, good)[0] == 'n'
    shown = redact('+secret = "a"\n-pass = "b"\n auth_token = "c"\n+minimum_password_length = 12\n site_url = "https://x"')
    assert shown == '+secret = [redacted]\n-pass = [redacted]\n auth_token = [redacted]\n+minimum_password_length = 12\n site_url = "https://x"', shown
    # A changed value that preview hides is not one anybody read.
    assert hidden_changes(block) == []
    with_secret = ('Remote API config is up to date.\n' + AUTH_MARK
                   + ' diff\n-a = 1\n+a = 2\n-secret = "old"\n+secret = "new"\n auth_token = "same"\n\n')
    hiding = auth_differences(with_secret)
    assert hidden_changes(hiding) == ['-secret = "old"', '+secret = "new"'], hidden_changes(hiding)
    read = fingerprint(hiding)
    assert decide('apply', AUTH_QUESTION, with_secret, read)[0] == 'n', 'a changed value nobody was shown'
    assert decide('apply', AUTH_QUESTION, with_secret, read, hidden_ok=True)[0] == 'y'
    assert decide('apply', AUTH_QUESTION, with_secret, '0' * 64, hidden_ok=True)[0] == 'n'
    assert decide('no', AUTH_QUESTION, with_secret, read, hidden_ok=True)[0] == 'n'
    # The watchdog has to end a run before the CLI answers for itself.
    assert 0 < MAX_DEADLINE < CLI_ANSWERS_ITSELF_AFTER
    print('ok')


def main():
    if '--self-test' in sys.argv[1:]:
        self_test()
        return 0
    ap = argparse.ArgumentParser(description='Preview or apply `supabase config push` with typed answers.')
    ap.add_argument('action', choices=['preview', 'apply', 'rehearse'])
    ap.add_argument('--project-ref', default='', help='the project to push to; the linked one when left out')
    ap.add_argument('--differences', default='', help='apply: the fingerprint preview printed')
    ap.add_argument('--cli', default='', help='path to the supabase CLI; found on PATH when left out')
    ap.add_argument('--deadline', type=float, default=120.0,
                    help=f'seconds before the watchdog ends the run, {int(MAX_DEADLINE)} at most')
    ap.add_argument('--hidden-values-ok', action='store_true',
                    help='apply: also say yes to changed values that preview hides (check them some other way first)')
    ap.add_argument('--no-rehearsal', action='store_true', help='skip the rehearsal (not advised)')
    args = ap.parse_args()

    if not 0 < args.deadline <= MAX_DEADLINE:
        sys.exit(f'--deadline is more than 0 and at most {int(MAX_DEADLINE)} seconds. At a question nobody answers, '
                 'the CLI answers yes by itself after ten minutes, and the watchdog has to end the run before that.')
    cli = args.cli or shutil.which('supabase')
    if not cli:
        sys.exit('The supabase CLI is not on PATH. Pass --cli.')
    argv = [cli, 'config', 'push']
    if args.project_ref:
        argv += ['--project-ref', args.project_ref]
    refuse_if_forced_yes(argv[1:])
    if args.action == 'apply' and not re.fullmatch(r'[0-9a-f]{64}', args.differences):
        sys.exit('apply needs --differences with the fingerprint that preview printed.')

    if args.action == 'rehearse' or not args.no_rehearsal:
        print('Rehearsing on a local command, in scratch folders:')
        if not rehearse(cli):
            sys.exit('The rehearsal failed: on this machine the CLI does not wait for, or does not obey, a typed answer. Nothing was pushed.')
        if args.action == 'rehearse':
            return 0

    run = drive(argv, ROOT, 'no' if args.action == 'preview' else 'apply', args.differences, args.deadline,
                args.hidden_values_ok)

    print('----- what the CLI printed (secret-like values redacted) -----')
    print(redact(run['text']).rstrip())
    print('----- end -----')
    for q in run['questions']:
        print(f"asked: {q['question']}  answered: {q['answer']}  ({q['why']})")
    if run['auth_differences'] is not None:
        print('fingerprint of the sign-in differences:', fingerprint(run['auth_differences']))
        hidden = hidden_changes(run['auth_differences'])
        if hidden:
            print(f'{len(hidden)} changed line(s) in the sign-in differences have a value that is not shown above. '
                  'The fingerprint covers what is hidden too, so apply says no to these differences '
                  'unless it is also given --hidden-values-ok.')
    else:
        print('no sign-in differences were printed')
    if run['stopped_by_watchdog']:
        print('The watchdog ended the run. Nothing was answered yes after that point.')
        return 2
    if run['exit'] != 0:
        print(f"The CLI ended with status {run['exit']}. Read what it printed above.")
        return 1
    if args.action == 'preview':
        print('Preview only: every question was answered no, so nothing was pushed.' if run['yes'] == 0
              else 'UNEXPECTED: a question was answered yes during a preview.')
        return 0 if run['yes'] == 0 else 4
    if run['yes'] != 1:
        print('Nothing was pushed: the sign-in question was not answered yes.')
        return 3
    print('Pushed the sign-in section. Run preview again: it should now say the sign-in settings are up to date.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
