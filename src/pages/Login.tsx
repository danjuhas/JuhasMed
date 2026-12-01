import { useState, type FormEvent } from 'react';
import { Stethoscope } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Input } from '../components/ui';
import { useToast } from '../contexts/ToastContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export function Login() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!isSupabaseConfigured || !supabase) {
      navigate('/');
      return;
    }

    setLoading(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) {
        setError(authError.message);
        return;
      }
      showToast(t('auth.signIn'), 'success');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-900 px-4 py-8">
      <Card className="w-full max-w-md space-y-6" padding="lg">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-slate-950 shadow-lg shadow-emerald-500/20">
            <Stethoscope className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-100">{t('auth.loginTitle')}</h1>
          <p className="mt-1 text-xs text-slate-400">{t('auth.loginSubtitle')}</p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <Input
            label={t('auth.email')}
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label={t('auth.password')}
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {error && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <Button type="submit" variant="emerald" className="w-full" isLoading={loading}>
            {t('auth.signIn')}
          </Button>
        </form>

        {!isSupabaseConfigured && (
          <Button variant="secondary" className="w-full" onClick={() => navigate('/')}>
            {t('auth.enterDemo')}
          </Button>
        )}

        <p className="text-center text-xs text-slate-400">
          {t('auth.noAccount')}{' '}
          <Link to="/signup" className="font-medium text-sky-400 hover:text-sky-300">
            {t('auth.signUp')}
          </Link>
        </p>
      </Card>
    </div>
  );
}
