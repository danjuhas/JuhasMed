import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export function Logout() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  useEffect(() => {
    const signOut = async () => {
      if (isSupabaseConfigured && supabase) {
        await supabase.auth.signOut();
      }
      navigate('/login', { replace: true });
    };
    void signOut();
  }, [navigate]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-900 text-sm text-slate-400">
      {t('auth.loggingOut')}
    </div>
  );
}
