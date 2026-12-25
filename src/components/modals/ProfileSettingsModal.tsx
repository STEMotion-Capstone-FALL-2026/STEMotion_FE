import React, { useEffect, useRef, useState } from 'react';
import { Settings } from 'lucide-react';
import { authService, GoogleChallenge, ProfileSettings, UserProfile } from '../../services/authService';
import { GoogleSignInButton } from '../GoogleSignInButton';
import { Dialog } from '../ui/Dialog';
import { Notice } from '../ui/Notice';
import { Loading } from '../ui/States';
import { notifyError, notifySuccess } from '../../lib/toast';

export const ProfileSettingsModal: React.FC<{ onClose: () => void; onUpdated: (user: UserProfile) => void }> = ({ onClose, onUpdated }) => {
  const [profile,setProfile] = useState<ProfileSettings>();
  const [name,setName] = useState(''); const [password,setPassword] = useState('');
  const [challenge,setChallenge] = useState<GoogleChallenge>();
  const [busy,setBusy] = useState(false); const [loadFailed,setLoadFailed] = useState(false);
  const pending = useRef(false);
  useEffect(() => { let active=true; authService.profile().then(p => { if(active) {setProfile(p);setName(p.user.fullName);} }).catch(e=>{if(active){setLoadFailed(true);notifyError(e,'Không tải được hồ sơ cá nhân. Hãy thử lại.');}}); return()=>{active=false;}; },[]);

  const once = async (work: () => Promise<void>, failure: string, after?: () => void) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try { await work(); }
    catch (e: any) { notifyError(e, failure); }
    finally { pending.current = false; after?.(); setBusy(false); }
  };
  return (
    <Dialog title="Cài đặt hồ sơ" icon={Settings} onClose={onClose} closeLabel="Đóng cài đặt" busy={busy} bodyClassName="space-y-5">
      {!profile && !loadFailed && <Loading what="hồ sơ" />}
      {loadFailed && <Notice tone="error">Không tải được hồ sơ cá nhân. Hãy đóng rồi mở lại.</Notice>}
      {profile && <>
        <form className="space-y-3" onSubmit={e => {
          e.preventDefault();
          void once(async () => { setProfile(await authService.rename(name)); onUpdated(authService.getCurrentUser()); notifySuccess('Đã đổi tên hiển thị.'); }, 'Không đổi được tên hiển thị. Hãy thử lại.');
        }}>
          <p className="text-slate-700">Tài khoản: <b>{profile.user.username || 'Đăng nhập bằng Google'}</b></p>
          <div className="flex items-end gap-2">
            <label className="min-w-0 flex-1"><span className="field-label">Tên hiển thị</span>
              <input className="field" required minLength={2} maxLength={100} value={name} onChange={e => setName(e.target.value)} /></label>
            <button type="submit" className="btn btn-primary" disabled={name.trim() === profile.user.fullName}>Lưu tên</button>
          </div>
        </form>
        <section className="space-y-3 border-t border-slate-200 pt-4">
          <h3 className="heading-section">Liên kết Google</h3>
          {profile.googleLinked
            ? <><p>{profile.googleEmail}</p><p className="text-slate-600">{profile.googleLoginAllowed ? 'Gmail này đăng nhập được.' : 'Quản trị viên đã thu hồi quyền đăng nhập của Gmail này.'}</p></>
            : <p className="text-slate-600">Chưa liên kết Google.</p>}
          {profile.canLinkGoogle && !challenge && <form className="flex items-end gap-2" onSubmit={e => {
            e.preventDefault();
            void once(async () => setChallenge(await authService.linkChallenge(password)), 'Không xác thực được mật khẩu hiện tại.', () => setPassword(''));
          }}>
            <label className="min-w-0 flex-1"><span className="field-label">Mật khẩu hiện tại</span>
              <input type="password" autoComplete="current-password" required className="field" value={password} onChange={e => setPassword(e.target.value)} /></label>
            <button type="submit" className="btn btn-secondary">Liên kết Google</button>
          </form>}
          {challenge && <div className="space-y-2">
            <GoogleSignInButton challenge={challenge} disabled={busy} onCredential={async body => {
              if (pending.current) return;
              pending.current = true;
              setBusy(true);
              try { const u = await authService.linkGoogle(body); onUpdated(u); setProfile(await authService.profile()); notifySuccess(`Đã liên kết Google với tài khoản ${u.username || u.name}.`); }
              catch (e: any) { notifyError(e, 'Không liên kết được tài khoản Google. Hãy thử lại.'); throw e; }
              finally { pending.current = false; setChallenge(undefined); setBusy(false); }
            }} />
            <button type="button" onClick={() => setChallenge(undefined)} className="btn btn-ghost btn-sm">Hủy liên kết</button>
          </div>}
        </section>
      </>}
    </Dialog>
  );
};
