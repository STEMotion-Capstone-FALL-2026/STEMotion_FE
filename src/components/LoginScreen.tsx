import React, { useRef, useState } from 'react';
import { GoogleSignInButton } from './GoogleSignInButton';
import { StemotionMark } from './brand/StemotionLogo';
import { Loader2, LogIn } from 'lucide-react';
import { authService, UserProfile } from '../services';
import { notifyError } from '../lib/toast';

interface LoginScreenProps {
  onAuthenticated: (user: UserProfile) => void;
}

/**
 * Gate in front of the studio. The backend issues a JWT that every later
 * request carries, so nothing else in the app can run until this succeeds.
 * Local accounts are admin-provisioned; Google identities require the Gmail whitelist.
 */
/** The production flow, as the login screen tells it. */
const PIPELINE = [
  { title: 'Soạn kịch bản theo bài học', who: 'Biên kịch, có AI gợi ý cảnh' },
  { title: 'Thẩm định kịch bản', who: 'Reviewer duyệt hoặc yêu cầu sửa' },
  { title: 'Dựng và kết xuất video', who: 'Producer chọn mẫu, render' },
  { title: 'Duyệt video thành phẩm', who: 'Reviewer kiểm tra nội dung STEM' },
  { title: 'Đăng lên kênh YouTube', who: 'Theo kênh của từng tổ' },
];

export const LoginScreen: React.FC<LoginScreenProps> = ({ onAuthenticated }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const busy = useRef(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setIsSubmitting(true);

    try {
      const user = await authService.login(username, password);
      onAuthenticated(user);
    } catch (err: any) {
      // Invalid credentials have a generic message, without revealing account existence.
      notifyError(err, 'Không thể kết nối tới máy chủ. Kiểm tra backend đã chạy chưa.');
    } finally {
      busy.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] bg-white text-slate-900 font-ui">
      {/* What STEMotion is: the hand-over from one role to the next, in the order the work happens. */}
      <section className="hidden lg:flex flex-col justify-between bg-brand-950 text-white px-14 py-12">
        <div className="flex items-center gap-3">
          <StemotionMark size={36} />
          <span className="text-xl font-semibold tracking-tight">STEMotion</span>
        </div>
        <div className="max-w-md">
          <p className="text-[34px] leading-[1.15] font-semibold tracking-tight">
            Từ chủ đề trong sách giáo khoa đến video STEM trên YouTube.
          </p>
          <ol className="mt-10 space-y-0">
            {PIPELINE.map((step, index) => (
              <li key={step.title} className="relative flex gap-4 pb-6 last:pb-0">
                {index < PIPELINE.length - 1 && (
                  <span aria-hidden="true" className="absolute left-[11px] top-7 bottom-1 w-0.5 bg-brand-800" />
                )}
                <span aria-hidden="true" className="relative mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-800 text-brand-100">
                  <span className="h-2 w-2 rounded-full bg-brand-300" />
                </span>
                <div>
                  <p className="text-[15px] font-medium text-white">{step.title}</p>
                  <p className="text-sm text-brand-200">{step.who}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <p className="text-sm text-brand-300">Chương trình GDPT 2018 · Vật lý, Hóa học, Sinh học, Tin học, Toán học</p>
      </section>

      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <div className="flex items-center gap-2.5 mb-10 lg:hidden">
            <StemotionMark size={32} />
            <span className="text-lg font-semibold tracking-tight">STEMotion</span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-slate-900">
                Đăng nhập
              </h1>
              <p className="text-sm text-slate-600 mt-1.5">
                Nền tảng sản xuất video giáo dục STEM có hỗ trợ AI
              </p>
            </div>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Tài khoản</span>
              <input
                type="text"
                autoComplete="username"
                maxLength={254}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Tên tài khoản do quản trị viên cấp"
                className="mt-1.5 w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm placeholder:text-slate-400 focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Mật khẩu</span>
              <input
                type="password"
                autoComplete="current-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự"
                className="mt-1.5 w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm placeholder:text-slate-400 focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </label>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-10 flex items-center justify-center gap-2 rounded-lg bg-brand-700 text-white font-medium text-sm hover:bg-brand-800 active:bg-brand-900 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              <span>Đăng nhập</span>
            </button>

            <p className="text-sm text-slate-500">
              Tài khoản do quản trị viên cấp. Liên hệ quản trị viên nếu bạn chưa có tài khoản.
            </p>
          </form>

          <div className="mt-8 pt-8 border-t border-slate-200 space-y-3">
            <GoogleSignInButton disabled={isSubmitting} onCredential={async body => {
              if (busy.current) return;
              busy.current = true; setIsSubmitting(true);
              try { onAuthenticated(await authService.loginWithGoogle(body)); }
              catch (err: any) { notifyError(err, 'Không thể đăng nhập bằng Google.'); throw err; }
              finally { busy.current = false; setIsSubmitting(false); }
            }} />
            <p className="text-xs text-slate-500">Chỉ Gmail trong whitelist được đăng nhập. Nếu đã có tài khoản thường, hãy đăng nhập bằng mật khẩu và liên kết Google trong Cài đặt hồ sơ trước.</p>
          </div>
        </div>
      </main>
    </div>
  );
};
