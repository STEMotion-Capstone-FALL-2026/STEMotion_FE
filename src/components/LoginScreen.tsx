import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { GoogleSignInButton } from './GoogleSignInButton';
import { StemotionMark } from './brand/StemotionLogo';
import { TitleCard } from './brand/TitleCard';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { Spinner } from './ui/States';
import { authService, UserProfile } from '../services';
import { formatErrorForUser } from '../lib/errorMessages';
import './LoginScreen.css';

interface LoginScreenProps {
  onAuthenticated: (user: UserProfile) => void;
}

/**
 * Gate in front of the studio. The backend issues a JWT that every later
 * request carries, so nothing else in the app can run until this succeeds.
 * An account comes from the workspace's Leader, an approved application or an administrator; Google
 * identities must have been added to the system first.
 */
/** The production flow, as the login screen tells it. */
const PIPELINE = [
  { title: 'Soạn kịch bản theo bài học', who: 'Writer, có AI gợi ý cảnh' },
  { title: 'Thẩm định kịch bản', who: 'Reviewer duyệt hoặc yêu cầu sửa' },
  { title: 'Dựng và kết xuất video', who: 'Producer chọn mẫu và kết xuất' },
  { title: 'Duyệt video thành phẩm', who: 'Reviewer kiểm tra nội dung STEM' },
  { title: 'Đăng lên kênh YouTube', who: 'Theo kênh của từng không gian làm việc' },
];

/** Lesson videos of the kind STEMotion makes, one per subject, drawn as title cards. */
const SAMPLE_CARDS = [
  { subject: 'Physics', label: 'KHTN 9', title: 'Định luật Ohm cho đoạn mạch', scenes: 5 },
  { subject: 'Biology', label: 'Sinh học 11', title: 'Quang hợp ở thực vật', scenes: 6 },
  { subject: 'Chemistry', label: 'Hóa học 10', title: 'Phản ứng oxi hóa – khử', scenes: 4 },
  { subject: 'Math', label: 'Toán 8', title: 'Định lí Pythagore', scenes: 5 },
  { subject: 'ComputerScience', label: 'Tin học 11', title: 'Thuật toán sắp xếp', scenes: 7 },
  { subject: 'Physics', label: 'KHTN 7', title: 'Tốc độ chuyển động', scenes: 4 },
];

export const LoginScreen: React.FC<LoginScreenProps> = ({ onAuthenticated }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  /** Shown beside what was just tried: the username, password, or the Google button. */
  const [error, setError] = useState<{ at: 'username' | 'password' | 'google'; text: string } | null>(null);
  const busy = useRef(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy.current) return;
    if (!username.trim()) {
      setError({ at: 'username', text: 'Hãy nhập tài khoản hoặc email.' });
      return;
    }
    if (!password) {
      setError({ at: 'password', text: 'Hãy nhập mật khẩu.' });
      return;
    }
    if (password.length < 8) {
      setError({ at: 'password', text: 'Mật khẩu cần tối thiểu 8 ký tự.' });
      return;
    }
    busy.current = true;
    setIsSubmitting(true);
    setError(null);

    try {
      const user = await authService.login(username, password);
      onAuthenticated(user);
    } catch (err: any) {
      // Invalid credentials have a generic message, without revealing account existence.
      setError({ at: 'password', text: formatErrorForUser(err, 'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.') });
    } finally {
      busy.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] bg-white text-slate-900 font-ui">
      <main className="flex flex-col px-5 py-8 sm:px-12 lg:order-first">
        <div className="flex items-center gap-2.5">
          <StemotionMark size={30} />
          <span className="text-lg font-semibold">STEMotion</span>
        </div>
        <div className="flex-1 flex items-center justify-center py-10">
        <div className="w-full max-w-md">

          <h1 className="text-[40px] leading-tight tracking-tight font-semibold text-slate-900">Đăng nhập</h1>
          <p className="mt-2 text-base text-slate-600">Nền tảng sản xuất video giáo dục STEM có hỗ trợ AI</p>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <label className="block">
              <span className="field-label">Tài khoản</span>
              <input
                type="text"
                autoComplete="username"
                maxLength={254}
                required
                value={username}
                onChange={(e) => { setUsername(e.target.value); if (error?.at === 'username') setError(null); }}
                aria-invalid={error?.at === 'username' || undefined}
                aria-describedby={error?.at === 'username' ? 'login-username-error' : undefined}
                className="field field-lg"
              />
              {error?.at === 'username' && <span id="login-username-error" role="alert" className="field-error block">{error.text}</span>}
            </label>
            <div className="block">
              <label htmlFor="login-password" className="field-label">Mật khẩu</label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); if (error?.at === 'password') setError(null); }}
                  aria-invalid={error?.at === 'password' || undefined}
                  aria-describedby={error?.at === 'password' ? 'login-error' : undefined}
                  className="field field-lg pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="btn btn-ghost btn-sm btn-icon absolute right-2 top-2"
                >
                  {showPassword ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
                </button>
              </div>
              {error?.at === 'password' && <span id="login-error" role="alert" className="field-error block">{error.text}</span>}
            </div>
            <button type="submit" disabled={isSubmitting} className="btn btn-primary btn-lg w-full">
              {isSubmitting ? <Spinner className="h-[18px] w-[18px]" /> : <LogIn aria-hidden="true" className="h-[18px] w-[18px]" />} Đăng nhập
            </button>
          </form>

          <p className="my-4 flex items-center gap-3 text-[13px] text-slate-600 before:h-px before:flex-1 before:bg-slate-200 after:h-px after:flex-1 after:bg-slate-200">hoặc</p>
          <GoogleSignInButton disabled={isSubmitting} onCredential={async body => {
            if (busy.current) return;
            busy.current = true; setIsSubmitting(true); setError(null);
            try { onAuthenticated(await authService.loginWithGoogle(body)); }
            catch (err: any) { setError({ at: 'google', text: formatErrorForUser(err, 'Không đăng nhập được bằng Google. Hãy thử lại.') }); throw err; }
            finally { busy.current = false; setIsSubmitting(false); }
          }} />
          {error?.at === 'google' && <p role="alert" className="field-error text-center">{error.text}</p>}
          <p className="mt-2 text-center text-[13px] text-slate-600">Dùng Gmail đã được thêm vào không gian làm việc.</p>

          <div className="mt-6 space-y-2 border-t border-slate-200 pt-5 text-sm text-slate-700">
            <p><b className="font-semibold text-slate-900">Chưa có tài khoản?</b> Nhờ Trưởng nhóm thêm Gmail của bạn vào không gian làm việc.</p>
            <p>Trường chưa có không gian làm việc? <Link to="/dang-ky-to-chuc" className="btn-link">Đăng ký cho tổ chức</Link></p>
          </div>
        </div>
        </div>
        <p className="text-[13px] text-slate-600">Chương trình GDPT 2018 · Toán, Tự nhiên và Xã hội, Khoa học, Khoa học tự nhiên, Vật lí, Hóa học, Sinh học, Tin học, Công nghệ</p>
      </main>

      {/* What STEMotion makes: lesson videos, shown as the title cards the dashboard uses,
          on a field that drifts slowly through the subjects' colours (LoginScreen.css). */}
      <section className="login-showcase hidden lg:flex flex-col justify-center gap-8 px-12 xl:px-16 py-12">
        <div className="max-w-xl">
          <p className="text-[32px] leading-[1.2] font-semibold text-slate-900">
            Từ chủ đề trong sách giáo khoa đến video STEM trên YouTube.
          </p>
          <ol className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-[15px] text-slate-600">
            {PIPELINE.map((step) => (
              <li key={step.title} title={step.who} className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                {step.title}
              </li>
            ))}
          </ol>
        </div>
        <div aria-hidden="true" className="grid grid-cols-2 gap-4 max-w-2xl">
          {SAMPLE_CARDS.map((card) => (
            <TitleCard key={card.title} subject={card.subject} subjectLabel={card.label} title={card.title} scenes={card.scenes} />
          ))}
        </div>
      </section>
    </div>
  );
};
