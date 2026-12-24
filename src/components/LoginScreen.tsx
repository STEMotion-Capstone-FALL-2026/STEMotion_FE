import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { GoogleSignInButton } from './GoogleSignInButton';
import { StemotionMark } from './brand/StemotionLogo';
import { TitleCard } from './brand/TitleCard';
import { Loader2, LogIn } from 'lucide-react';
import { authService, UserProfile } from '../services';
import { notifyError } from '../lib/toast';
import './LoginScreen.css';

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
  { title: 'Dựng và kết xuất video', who: 'Producer chọn mẫu và kết xuất' },
  { title: 'Duyệt video thành phẩm', who: 'Reviewer kiểm tra nội dung STEM' },
  { title: 'Đăng lên kênh YouTube', who: 'Theo kênh của từng tổ' },
];

/** Lesson videos of the kind STEMotion makes, one per subject, drawn as title cards. */
const SAMPLE_CARDS = [
  { subject: 'Physics', label: 'KHTN 9', title: 'Định luật Ohm cho đoạn mạch', scenes: 5 },
  { subject: 'Biology', label: 'Sinh học 11', title: 'Quang hợp ở thực vật', scenes: 6 },
  { subject: 'Chemistry', label: 'Hoá học 10', title: 'Phản ứng oxi hoá – khử', scenes: 4 },
  { subject: 'Math', label: 'Toán 8', title: 'Định lí Pythagore', scenes: 5 },
  { subject: 'ComputerScience', label: 'Tin học 11', title: 'Thuật toán sắp xếp', scenes: 7 },
  { subject: 'Physics', label: 'KHTN 7', title: 'Tốc độ chuyển động', scenes: 4 },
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
      notifyError(err, 'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.');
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

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <h1 className="text-[40px] leading-tight tracking-tight font-semibold text-slate-900">
                Đăng nhập
              </h1>
              <p className="text-base text-slate-600 mt-2">
                Nền tảng sản xuất video giáo dục STEM có hỗ trợ AI
              </p>
            </div>

            <label className="block">
              <span className="text-[15px] font-medium text-slate-700">Tài khoản</span>
              <input
                type="text"
                autoComplete="username"
                maxLength={254}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Tên tài khoản do quản trị viên cấp"
                className="mt-1.5 w-full h-12 rounded-lg border border-slate-300 bg-white px-3.5 text-base placeholder:text-slate-400 focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </label>

            <label className="block">
              <span className="text-[15px] font-medium text-slate-700">Mật khẩu</span>
              <input
                type="password"
                autoComplete="current-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự"
                className="mt-1.5 w-full h-12 rounded-lg border border-slate-300 bg-white px-3.5 text-base placeholder:text-slate-400 focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </label>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-12 flex items-center justify-center gap-2 rounded-lg bg-brand-600 text-white font-medium text-base hover:bg-brand-700 active:bg-brand-800 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            >
              {isSubmitting ? <Loader2 className="w-[18px] h-[18px] animate-spin" /> : <LogIn className="w-[18px] h-[18px]" />}
              <span>Đăng nhập</span>
            </button>

            <p className="text-[15px] text-slate-600">
              Tài khoản do quản trị viên cấp. Liên hệ quản trị viên nếu bạn chưa có tài khoản.
            </p>
            <p className="text-[15px] text-slate-600">
              Trường hoặc tổ chuyên môn chưa có không gian làm việc?{' '}
              <Link to="/dang-ky-to-chuc" className="font-medium text-brand-700 underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 rounded">
                Đăng ký cho tổ chức
              </Link>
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
            <p className="text-[13px] text-slate-600">Chỉ Gmail đã được thêm vào hệ thống mới đăng nhập được bằng Google. Nếu đã có tài khoản thường, hãy đăng nhập bằng mật khẩu và liên kết Google trong Cài đặt hồ sơ trước.</p>
          </div>
        </div>
        </div>
        <p className="text-[13px] text-slate-600">Chương trình GDPT 2018 · Vật lý, Hóa học, Sinh học, Tin học, Toán học</p>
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
