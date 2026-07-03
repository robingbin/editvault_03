import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, User as UserIcon, KeyRound, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '../components/ui/alert-dialog';

export default function Profile() {
  const { profile, signOut, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);

  const doLogout = async () => {
    setConfirmLogout(false);
    await signOut();
    navigate('/login', { replace: true });
  };

  const initial = (profile?.full_name || profile?.username || '?').slice(0, 1).toUpperCase();

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="bg-[#0a1112] border border-[#152223] rounded-xl p-6 flex flex-col items-center text-center">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#134e4a] to-[#0d3d3a] flex items-center justify-center text-[#5eead4] text-2xl font-semibold">{initial}</div>
        <div className="mt-4 text-lg font-semibold text-[#e6f7f6]">{profile?.full_name || profile?.username}</div>
        <div className="text-sm text-[#6b8788] capitalize">{profile?.role}</div>
        <div className="text-xs text-[#4b6162] mt-1">@{profile?.username}</div>
      </div>

      <div className="bg-[#0a1112] border border-[#152223] rounded-xl overflow-hidden divide-y divide-[#152223]">
        {isAdmin && (
          <button
            onClick={() => navigate('/admin/settings')}
            className="w-full flex items-center gap-3 px-4 py-4 text-left hover:bg-[#101a1b] active:bg-[#152223] transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-[#0f2020] border border-[#1e3a3b] flex items-center justify-center">
              <Shield className="w-4 h-4 text-[#5eead4]" />
            </div>
            <div className="flex-1">
              <div className="text-[15px] text-[#e6f7f6]">Account Settings</div>
              <div className="text-[12px] text-[#6b8788]">Company info, admins, logos, backups</div>
            </div>
          </button>
        )}
        <div className="w-full flex items-center gap-3 px-4 py-4">
          <div className="w-9 h-9 rounded-lg bg-[#141b1c] border border-[#243334] flex items-center justify-center">
            <UserIcon className="w-4 h-4 text-[#a8bcbd]" />
          </div>
          <div className="flex-1">
            <div className="text-[15px] text-[#e6f7f6]">Signed in as</div>
            <div className="text-[12px] text-[#6b8788]">{profile?.username}</div>
          </div>
        </div>
        <div className="w-full flex items-center gap-3 px-4 py-4">
          <div className="w-9 h-9 rounded-lg bg-[#141b1c] border border-[#243334] flex items-center justify-center">
            <KeyRound className="w-4 h-4 text-[#a8bcbd]" />
          </div>
          <div className="flex-1">
            <div className="text-[15px] text-[#e6f7f6]">Password</div>
            <div className="text-[12px] text-[#6b8788]">
              {isAdmin ? 'Change from Account Settings → My Credentials' : 'Ask your studio to reset it'}
            </div>
          </div>
        </div>
      </div>

      <button
        data-testid="profile-logout-btn"
        onClick={() => setConfirmLogout(true)}
        className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-3 rounded-xl border border-[#5b1e1e] bg-[#2a1414] text-[#f87171] hover:bg-[#3a1818] text-sm font-semibold transition-colors"
      >
        <LogOut className="w-4 h-4" /> Log out
      </button>

      <AlertDialog open={confirmLogout} onOpenChange={setConfirmLogout}>
        <AlertDialogContent className="bg-[#0a1112] border border-[#243334] text-[#e6f7f6]">
          <AlertDialogHeader>
            <AlertDialogTitle>Log out?</AlertDialogTitle>
            <AlertDialogDescription className="text-[#7c9394]">
              You&rsquo;ll need to sign in again to access your workspace.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-[#0f1819] border-[#243334] text-[#a8bcbd] hover:bg-[#152223]">Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="profile-logout-confirm"
              onClick={doLogout}
              className="bg-[#7f1d1d] hover:bg-[#991b1b] text-white"
            >
              Log out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
