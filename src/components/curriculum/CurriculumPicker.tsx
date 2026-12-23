import React, { useEffect, useState } from 'react';
import { Loader2, Search, Sparkles } from 'lucide-react';
import {
  CurriculumOutcome,
  CurriculumSearchResult,
  curriculumService,
  gradeLabel,
  KnowledgeSuggestion,
} from '../../services/curriculumService';
import { formatErrorForUser } from '../../lib/errorMessages';
import { CurriculumCard } from './CurriculumCard';

const MIN_QUERY = 2;
const MAX_QUERY = 120;
const TYPING_PAUSE_MS = 300;

/** Groups results by subject and grade, in the order the server ranked them. */
function byGrade(outcomes: CurriculumOutcome[]): [string, CurriculumOutcome[]][] {
  const groups = new Map<string, CurriculumOutcome[]>();
  for (const o of outcomes) {
    const key = `${o.programme} · ${gradeLabel(o)}`;
    groups.set(key, [...(groups.get(key) ?? []), o]);
  }
  return [...groups];
}

/**
 * The writer types the knowledge to teach and picks one requirement of the official programme. Grade and
 * subject come with it, so nobody types them. A product name finds nothing in the programme; the AI may
 * then name the knowledge behind it, but what is picked always comes from the document.
 */
export const CurriculumPicker: React.FC<{
  value: CurriculumOutcome | null;
  onChange: (outcome: CurriculumOutcome | null) => void;
  query: string;
  onQueryChange: (query: string) => void;
}> = ({ value, onChange, query, onQueryChange }) => {
  const [found, setFound] = useState<{ query: string; result: CurriculumSearchResult } | null>(null);
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState<{ query: string; terms: KnowledgeSuggestion[] } | null>(null);
  const [isSuggesting, setIsSuggesting] = useState(false);
  /** The grade picked among the results; it holds for one search only. */
  const [only, setOnly] = useState<{ query: string; group: string } | null>(null);

  const phrase = query.trim();
  const searching = !value && phrase.length >= MIN_QUERY && !error && found?.query !== phrase;

  useEffect(() => {
    setError('');
    if (value || phrase.length < MIN_QUERY) return;
    let current = true;
    const timer = window.setTimeout(() => {
      curriculumService
        .search(phrase)
        .then((result) => current && setFound({ query: phrase, result }))
        .catch((err) => current && setError(formatErrorForUser(err, 'Chưa tra được chương trình. Hãy thử lại.')));
    }, TYPING_PAUSE_MS);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [phrase, value]);

  const suggest = async () => {
    setIsSuggesting(true);
    try {
      setSuggestions({ query: phrase, terms: await curriculumService.suggestKnowledge(phrase) });
    } catch {
      setSuggestions({ query: phrase, terms: [] });
    } finally {
      setIsSuggesting(false);
    }
  };

  if (value) {
    return (
      <CurriculumCard
        outcome={value}
        hint="Lớp, môn và chính sách STEM của dự án theo yêu cầu này và không đổi được sau khi tạo."
        action={
          <button type="button" onClick={() => onChange(null)} className="shrink-0 font-semibold text-emerald-800 underline">
            Chọn lại
          </button>
        }
      />
    );
  }

  const result = found?.query === phrase ? found.result : null;
  const terms = suggestions?.query === phrase ? suggestions.terms : null;
  const groups = result ? byGrade(result.outcomes) : [];
  const shownGroup = only?.query === phrase ? only.group : null;
  return (
    <div className="space-y-2">
      <label htmlFor="curriculum-query" className="block font-bold text-slate-700">Kiến thức cần dạy</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
        <input
          id="curriculum-query"
          type="search"
          autoComplete="off"
          maxLength={MAX_QUERY}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            // Enter searches here; it must not submit the form around it.
            if (e.key === 'Enter') e.preventDefault();
          }}
          placeholder="Ví dụ: dẫn nhiệt"
          className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 focus:border-brand-500 focus:outline-none"
        />
      </div>

      {phrase.length < MIN_QUERY && (
        <p className="text-slate-500">Gõ tên kiến thức, hệ thống tìm trong Chương trình giáo dục phổ thông 2018. Bạn chọn một yêu cầu cần đạt để tạo dự án.</p>
      )}
      {searching && <p role="status" className="flex items-center gap-1.5 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Đang tra chương trình…</p>}
      {error && <p role="alert" className="text-rose-700">{error}</p>}

      {groups.length > 1 && (
        <div role="group" aria-label="Lớp có dạy kiến thức này" className="flex flex-wrap items-center gap-1.5">
          <span className="text-slate-600">Có dạy ở:</span>
          {groups.map(([group]) => (
            <button
              key={group}
              type="button"
              aria-pressed={shownGroup === group}
              onClick={() => setOnly(shownGroup === group ? null : { query: phrase, group })}
              className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                shownGroup === group ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-brand-50'
              }`}
            >
              {group}
            </button>
          ))}
        </div>
      )}
      {result && result.total > 0 && (
        <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200" role="group" aria-label="Yêu cầu cần đạt tìm được">
          {groups.filter(([group]) => !shownGroup || group === shownGroup).map(([group, outcomes]) => (
            <div key={group}>
              <p className="sticky top-0 border-b border-slate-200 bg-slate-100 px-3 py-1.5 font-bold text-slate-800">{group}</p>
              {outcomes.map((o) => (
                <button
                  key={o.code}
                  type="button"
                  onClick={() => onChange(o)}
                  className="block w-full border-b border-slate-100 px-3 py-2 text-left hover:bg-brand-50 focus-visible:bg-brand-50"
                >
                  <span className="block whitespace-pre-line text-slate-900">{o.text}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">{[o.topic || o.section, `trang ${o.page}`].filter(Boolean).join(' · ')}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
      {result && result.total > result.outcomes.length && (
        <p className="text-slate-500">Đang hiện {result.outcomes.length} trong {result.total} yêu cầu. Gõ cụ thể hơn để thu hẹp.</p>
      )}

      {result && result.total === 0 && (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
          <p>Chương trình không có cụm từ “{phrase}”. Nếu đây là tên sản phẩm, hãy gõ kiến thức mà sản phẩm đó minh hoạ.</p>
          {!terms && (
            <button
              type="button"
              onClick={() => void suggest()}
              disabled={isSuggesting}
              className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-2.5 py-1 font-bold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {isSuggesting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
              Nhờ AI gợi ý kiến thức
            </button>
          )}
          {terms && terms.length === 0 && <p>AI chưa gợi ý được. Bạn vẫn tìm được bằng cách gõ tên kiến thức.</p>}
          {terms && terms.length > 0 && (
            <div>
              <p>AI gợi ý, chọn một kiến thức để tra chương trình:</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {terms.map((t) => (
                  <button key={t.term} type="button" onClick={() => onQueryChange(t.term)} className="rounded-full border border-amber-300 bg-white px-2.5 py-1 font-semibold hover:bg-amber-100">
                    {t.term}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
