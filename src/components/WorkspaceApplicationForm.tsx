import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Plus, Send, X } from 'lucide-react';
import { StemotionMark } from './brand/StemotionLogo';
import {
  workspaceApplicationService,
  type ApplicantMember,
  type TeamRole,
} from '../services/workspaceApplicationService';

/**
 * The public form an organisation sends to apply for a workspace. Sending it grants nothing:
 * an administrator approves it, the listed Gmail addresses can then sign in, and the
 * administrator creates the workspace. Same rules as the back end (WorkspaceApplicationService).
 */

const ROLES: { id: TeamRole; label: string }[] = [
  { id: 'WRITER', label: 'Biên kịch' },
  { id: 'REVIEWER', label: 'Duyệt' },
  { id: 'PRODUCER', label: 'Sản xuất' },
];
const MAX_OTHERS = 14;
const GMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@gmail\.com$/;
const PHONE = /^[0-9 +]{8,20}$/;

const normalise = (email: string) => email.trim().toLowerCase();

const field =
  'mt-1.5 w-full h-12 rounded-lg border border-slate-300 bg-white px-3.5 text-base placeholder:text-slate-400 focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20';
const label = 'text-[15px] font-medium text-slate-700';

export const WorkspaceApplicationForm: React.FC = () => {
  const [organizationName, setOrganizationName] = useState('');
  const [teamName, setTeamName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactRole, setContactRole] = useState<TeamRole>('WRITER');
  const [purpose, setPurpose] = useState('');
  const [members, setMembers] = useState<ApplicantMember[]>([
    { fullName: '', email: '', role: 'REVIEWER' },
    { fullName: '', email: '', role: 'PRODUCER' },
  ]);
  const [website, setWebsite] = useState('');
  const [sending, setSending] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const check = useMemo(() => {
    const emailError = (raw: string): string | null => {
      const email = normalise(raw);
      if (!email) return null;
      return GMAIL.test(email) ? null : `${email} không phải địa chỉ @gmail.com.`;
    };
    const all = [contactEmail, ...members.map((m) => m.email)].map(normalise).filter(Boolean);
    const duplicates = new Set(all.filter((e, i) => all.indexOf(e) !== i));
    const roles = new Set<TeamRole>([contactRole, ...members.map((m) => m.role)]);
    const missing = ROLES.filter((r) => !roles.has(r.id)).map((r) => r.label);
    const contactError = emailError(contactEmail);
    const memberErrors = members.map((m) => emailError(m.email));
    const phoneError = contactPhone.trim() && !PHONE.test(contactPhone.trim())
      ? 'Số điện thoại chỉ gồm chữ số, dấu cách và dấu +, từ 8 đến 20 ký tự.'
      : null;
    const filled =
      [organizationName, teamName, contactName, contactEmail, contactPhone, purpose].every((v) => v.trim()) &&
      members.every((m) => m.fullName.trim() && m.email.trim());
    const valid = filled && !contactError && memberErrors.every((e) => !e) && duplicates.size === 0 &&
      missing.length === 0 && !phoneError;
    return { contactError, memberErrors, duplicates, missing, phoneError, valid };
  }, [organizationName, teamName, contactName, contactEmail, contactPhone, contactRole, purpose, members]);

  const updateMember = (index: number, patch: Partial<ApplicantMember>) =>
    setMembers((prev) => prev.map((m, i) => (i === index ? { ...m, ...patch } : m)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!check.valid || sending) return;
    setSending(true);
    setServerError(null);
    const email = normalise(contactEmail);
    try {
      await workspaceApplicationService.submit({
        organizationName: organizationName.trim(),
        teamName: teamName.trim(),
        contactName: contactName.trim(),
        contactEmail: email,
        contactPhone: contactPhone.trim(),
        contactRole,
        purpose: purpose.trim(),
        members: members.map((m) => ({ fullName: m.fullName.trim(), email: normalise(m.email), role: m.role })),
        website,
      });
      setSentTo(email);
    } catch (err) {
      setServerError(err instanceof Error && err.message ? err.message : 'Không gửi được đơn. Vui lòng thử lại.');
    } finally {
      setSending(false);
    }
  };

  const duplicateNote = (raw: string) => {
    const email = normalise(raw);
    return email && check.duplicates.has(email) ? `${email} xuất hiện nhiều lần.` : null;
  };

  return (
    <div className="min-h-screen w-full bg-white text-slate-900 font-ui">
      <main className="mx-auto max-w-3xl px-5 py-8 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <StemotionMark size={30} />
            <span className="text-lg font-semibold">STEMotion</span>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[15px] font-medium text-brand-700 hover:text-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 rounded"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Quay lại đăng nhập
          </Link>
        </div>

        {sentTo ? (
          <section className="mt-16 max-w-xl">
            <h1 className="text-[40px] leading-tight tracking-tight font-semibold">Đã nhận đơn đăng ký</h1>
            <p className="mt-4 text-lg text-slate-700">
              Quản trị viên sẽ xem đơn. Khi đơn được duyệt, mỗi người trong đội nhận email mời đăng nhập bằng Gmail;
              kết quả gửi về {sentTo}.
            </p>
            <Link
              to="/"
              className="mt-8 inline-flex h-12 items-center justify-center rounded-lg bg-brand-600 px-6 text-base font-medium text-white hover:bg-brand-700"
            >
              Về trang đăng nhập
            </Link>
          </section>
        ) : (
          <form onSubmit={handleSubmit} className="mt-12 space-y-10" noValidate>
            <div>
              <h1 className="text-[40px] leading-tight tracking-tight font-semibold">Đăng ký không gian làm việc cho tổ chức</h1>
              <p className="mt-3 text-lg text-slate-700">
                Trường hoặc tổ chuyên môn gửi đơn. Khi quản trị viên duyệt, không gian làm việc của đội bạn được mở ngay.
              </p>
            </div>

            <section aria-labelledby="org-heading" className="space-y-4">
              <h2 id="org-heading" className="text-xl font-semibold">Tổ chức</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={label}>Tên trường hoặc tổ chức</span>
                  <input className={field} maxLength={200} value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)} placeholder="THPT Nguyễn Du" />
                </label>
                <label className="block">
                  <span className={label}>Tên tổ</span>
                  <input className={field} maxLength={120} value={teamName}
                    onChange={(e) => setTeamName(e.target.value)} placeholder="Tổ Khoa học Tự nhiên" />
                </label>
              </div>
            </section>

            <section aria-labelledby="contact-heading" className="space-y-4">
              <h2 id="contact-heading" className="text-xl font-semibold">Người đại diện</h2>
              <p className="text-[15px] text-slate-600">Người đại diện sẽ là trưởng nhóm.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={label}>Họ tên người đại diện</span>
                  <input className={field} maxLength={120} value={contactName}
                    onChange={(e) => setContactName(e.target.value)} />
                </label>
                <label className="block">
                  <span className={label}>Gmail người đại diện</span>
                  <input className={field} type="email" maxLength={254} value={contactEmail}
                    aria-describedby="gmail-rule" aria-invalid={Boolean(check.contactError || duplicateNote(contactEmail))}
                    onChange={(e) => setContactEmail(e.target.value)} placeholder="ten@gmail.com" />
                  {(check.contactError || duplicateNote(contactEmail)) && (
                    <span className="mt-1 block text-[14px] text-rose-700">{check.contactError || duplicateNote(contactEmail)}</span>
                  )}
                </label>
                <label className="block">
                  <span className={label}>Số điện thoại</span>
                  <input className={field} type="tel" maxLength={20} value={contactPhone}
                    aria-invalid={Boolean(check.phoneError)} onChange={(e) => setContactPhone(e.target.value)} />
                  {check.phoneError && <span className="mt-1 block text-[14px] text-rose-700">{check.phoneError}</span>}
                </label>
                <label className="block">
                  <span className={label}>Vai của bạn</span>
                  <select className={field} value={contactRole} onChange={(e) => setContactRole(e.target.value as TeamRole)}>
                    {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                  </select>
                </label>
              </div>
              <p id="gmail-rule" className="text-[14px] text-slate-600">
                Chỉ dùng địa chỉ @gmail.com: mọi người đăng nhập STEMotion bằng tài khoản Google.
              </p>
            </section>

            <section aria-labelledby="team-heading" className="space-y-4">
              <h2 id="team-heading" className="text-xl font-semibold">Thành viên khác</h2>
              <p className="text-[15px] text-slate-600">
                Đội có từ 3 đến 15 người tính cả người đại diện, đủ ba vai Biên kịch, Duyệt và Sản xuất.
              </p>
              <ul className="space-y-3">
                {members.map((m, i) => {
                  const note = check.memberErrors[i] || duplicateNote(m.email);
                  return (
                    <li key={i} className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-[1fr_1fr_160px_auto] sm:items-start">
                      <label className="block">
                        <span className={label}>Họ tên</span>
                        <input className={field} maxLength={120} aria-label={`Họ tên thành viên ${i + 1}`} value={m.fullName}
                          onChange={(e) => updateMember(i, { fullName: e.target.value })} />
                      </label>
                      <label className="block">
                        <span className={label}>Gmail</span>
                        <input className={field} type="email" maxLength={254} aria-label={`Gmail thành viên ${i + 1}`}
                          aria-describedby="gmail-rule" aria-invalid={Boolean(note)} value={m.email}
                          onChange={(e) => updateMember(i, { email: e.target.value })} placeholder="ten@gmail.com" />
                        {note && <span className="mt-1 block text-[14px] text-rose-700">{note}</span>}
                      </label>
                      <label className="block">
                        <span className={label}>Vai</span>
                        <select className={field} aria-label={`Vai thành viên ${i + 1}`} value={m.role}
                          onChange={(e) => updateMember(i, { role: e.target.value as TeamRole })}>
                          {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                        </select>
                      </label>
                      {members.length > 2 && (
                        <button type="button" aria-label={`Bỏ thành viên ${i + 1}`}
                          onClick={() => setMembers((prev) => prev.filter((_, j) => j !== i))}
                          className="mt-8 inline-flex h-12 w-12 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200 hover:text-slate-900">
                          <X className="w-5 h-5" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {members.length < MAX_OTHERS && (
                <button type="button" onClick={() => setMembers((prev) => [...prev, { fullName: '', email: '', role: 'WRITER' }])}
                  className="inline-flex h-11 items-center gap-2 rounded-lg px-4 text-[15px] font-medium text-brand-700 hover:bg-brand-50">
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Thêm người
                </button>
              )}
              {check.missing.length > 0 && (
                <p className="text-[15px] font-medium text-amber-800">Còn thiếu vai: {check.missing.join(', ')}</p>
              )}
            </section>

            <section aria-labelledby="purpose-heading" className="space-y-4">
              <h2 id="purpose-heading" className="text-xl font-semibold">Mục đích</h2>
              <label className="block">
                <span className={label}>Mục đích sử dụng</span>
                <textarea className={`${field} h-28 py-3`} maxLength={1000} value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Ví dụ: làm video bài giảng Vật lí 9 cho học kỳ II" />
              </label>
            </section>

            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              {/* A trap for bots, worded so no browser or password manager fills it in. */}
              <label>
                Để trống ô này
                <input name="hp_note" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </label>
            </div>

            {serverError && (
              <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-[15px] text-rose-800">{serverError}</p>
            )}

            <button type="submit" disabled={!check.valid || sending}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand-600 px-6 text-base font-medium text-white hover:bg-brand-700 active:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700">
              {sending ? <Loader2 className="w-[18px] h-[18px] animate-spin" aria-hidden="true" /> : <Send className="w-[18px] h-[18px]" aria-hidden="true" />}
              Gửi đơn đăng ký
            </button>
          </form>
        )}
      </main>
    </div>
  );
};
