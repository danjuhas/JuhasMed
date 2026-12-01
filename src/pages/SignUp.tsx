import { useState, type FormEvent } from 'react';
import { Link2, Stethoscope } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Card, Input } from '../components/ui';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export function SignUp() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const invitedEmail = searchParams.get('email')?.trim() ?? '';
  const isInvited = Boolean(invitedEmail && searchParams.get('invite') === '1');

  const [clinicName, setClinicName] = useState('');
  const [email, setEmail] = useState(invitedEmail);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (isInvited && password !== confirmPassword) {
      setError(t('auth.passwordMismatch'));
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      navigate(isInvited ? '/' : '/onboarding');
      return;
    }

    setLoading(true);
    try {
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: isInvited ? { invited: true } : { clinic_name: clinicName },
        },
      });
      if (signUpError) {
        setError(signUpError.message);
        return;
      }
      navigate(isInvited ? '/' : '/onboarding');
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
          <h1 className="mt-4 text-xl font-bold text-slate-100">
            {isInvited ? t('auth.inviteTitle') : t('auth.signUpTitle')}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {isInvited ? t('auth.inviteBanner') : t('auth.signUpSubtitle')}
          </p>
        </div>

        {isInvited && (
          <div className="flex items-start gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-200">
            <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
            <span>{t('auth.inviteBanner')}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {!isInvited && (
            <Input
              label={t('auth.clinicName')}
              required
              value={clinicName}
              onChange={(e) => setClinicName(e.target.value)}
            />
          )}
          <Input
            label={t('auth.email')}
            type="email"
            required
            readOnly={isInvited}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label={t('auth.password')}
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {isInvited && (
            <Input
              label={t('auth.confirmPassword')}
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          )}

          {error && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <Button type="submit" variant="emerald" className="w-full" isLoading={loading}>
            {t('auth.signUp')}
          </Button>
        </form>

        <p className="text-center text-xs text-slate-400">
          {t('auth.hasAccount')}{' '}
          <Link to="/login" className="font-medium text-sky-400 hover:text-sky-300">
            {t('auth.signIn')}
          </Link>
        </p>
      </Card>
    </div>
  );
}
