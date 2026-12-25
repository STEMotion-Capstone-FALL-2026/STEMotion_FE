import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * One template per kind of element: these rules fail when a screen grows its own dropdown, dialog,
 * notification or confirmation instead of using `components/ui`.
 */
const SRC = join(process.cwd(), 'src');
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
  entry.isDirectory() ? files(join(dir, entry.name)) : /\.tsx?$/.test(entry.name) ? [join(dir, entry.name)] : []);
const sources = files(SRC)
  .map((path) => ({ path: relative(SRC, path).split(sep).join('/'), text: readFileSync(path, 'utf8') }))
  // `remotion/` is the video itself, not the interface.
  .filter(({ path }) => !path.startsWith('remotion/') && !/\.test\.tsx?$/.test(path));

const offenders = (pattern: RegExp, allowed: string[] = []): string[] => sources
  .filter(({ path }) => !allowed.includes(path))
  .flatMap(({ path, text }) => text.split('\n').flatMap((line, i) =>
    pattern.test(line) && !/^\s*(\/\/|\*|\/\*)/.test(line) ? [`${path}:${i + 1} ${line.trim().slice(0, 100)}`] : []));

describe('the shared interface template', () => {
  it('dropdowns are ui/Select', () => {
    expect(offenders(/<select[\s>]/)).toEqual([]);
  });

  it('confirmations are ui/confirm', () => {
    expect(offenders(/\b(window\.)?(confirm|alert|prompt)\(/)).toEqual([]);
  });

  it('notifications go through lib/toast', () => {
    expect(offenders(/from 'sonner'/, ['lib/toast.tsx', 'components/layout/ToastContainer.tsx'])).toEqual([]);
  });

  it('dialogs are ui/Dialog', () => {
    // The menu backdrop of a phone and the full-screen player are not dialogs.
    expect(offenders(/fixed inset-0/, ['components/ui/Dialog.tsx', 'components/layout/HeaderNav.tsx', 'components/RemotionPlayerWrapper.tsx'])).toEqual([]);
  });

  it('a read-only form still shows what was chosen in its dropdowns', () => {
    // A dropdown is a button: hiding every button would leave the field empty.
    expect(offenders(/\[&_button\]:hidden/)).toEqual([]);
  });

  it('text is never smaller than 13 px', () => {
    expect(offenders(/\btext-(xs|\[(?:[0-9]|1[0-2])(?:\.\d+)?px\])/)).toEqual([]);
  });

  it('sentences ask with "Hãy" and never end with an exclamation mark', () => {
    // The two sample files hold what a video says to pupils, not what the interface says to teachers.
    expect(offenders(/[Vv]ui lòng|thành công!|[à-ỹđ]!['"`<]/, ['lib/composedDemo.ts', 'lib/sampleData.ts'])).toEqual([]);
  });
});
