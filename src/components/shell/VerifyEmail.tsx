import { useCallback, useEffect, useRef, useState } from 'react';
import { EnvelopeSimpleOpen, SignOut } from '@phosphor-icons/react';
import { useAuthActions } from '@convex-dev/auth/react';
import { useAction, useMutation } from 'convex/react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import { ErrorText } from '@/components/data/ErrorText';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { isLocale } from '@/i18n';
import { errorCode } from '@/lib/errors';
import { Logo } from './Logo';

/** Shown instead of the dashboard until the user types the 6-digit code we emailed them. */
export function VerifyEmail({ email }: { email: string }) {
  const { t, i18n } = useTranslation();
  const { signOut } = useAuthActions();
  const navigate = useNavigate();
  const sendCode = useAction(api.emailVerification.sendCode);
  const verify = useMutation(api.emailVerification.verifyCode);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const autoSent = useRef(false);

  const send = useCallback(async () => {
    setError(null);
    try {
      const res = await sendCode({ locale: isLocale(i18n.language) ? i18n.language : undefined });
      setCooldown(res.retryInSeconds || 60);
      setNotice(res.sent ? t('verifyEmail.sent') : res.retryInSeconds ? t('verifyEmail.wait') : t('verifyEmail.sendFailed'));
    } catch (e) {
      setError(errorCode(e));
    }
  }, [sendCode, i18n.language, t]);

  // Send the first code automatically when the screen opens (once: guarded by the ref).
  useEffect(() => {
    if (autoSent.current) return;
    autoSent.current = true;
    void send();
  }, [send]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const submit = async () => {
    if (code.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      const res = await verify({ code });
      // On success the app re-renders into the dashboard by itself.
      if (res?.error) setError(res.error);
    } catch (e) {
      setError(errorCode(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-dvh place-items-center bg-muted/40 p-4">
      <Card className="w-full max-w-md">
        <CardBody className="grid justify-items-center gap-4 text-center">
          <Logo withName />
          <span className="grid size-16 place-items-center rounded-full bg-primary/10 text-primary">
            <EnvelopeSimpleOpen weight="duotone" className="size-8" />
          </span>
          <h1 className="text-lg font-bold">{t('verifyEmail.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('verifyEmail.body')}</p>
          <p className="rounded-full bg-muted px-4 py-1.5 text-sm font-semibold" dir="ltr">
            {email}
          </p>
          <form
            className="grid w-full gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <label htmlFor="email-code" className="sr-only">
              {t('verifyEmail.codeLabel')}
            </label>
            <input
              id="email-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              dir="ltr"
              className="h-14 w-full rounded-xl border border-input bg-background text-center font-mono text-3xl tracking-[0.5em] outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
            />
            <ErrorText code={error} />
            {notice && !error ? <p className="text-sm text-muted-foreground">{notice}</p> : null}
            <Button type="submit" size="lg" disabled={busy || code.length !== 6}>
              {t('verifyEmail.confirm')}
            </Button>
          </form>
          <div className="flex w-full flex-wrap items-center justify-between gap-2 text-sm">
            <Button variant="ghost" size="sm" disabled={cooldown > 0} onClick={() => void send()}>
              {cooldown > 0 ? t('verifyEmail.resendIn', { seconds: cooldown }) : t('verifyEmail.resend')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                void signOut().then(() => navigate('/login', { replace: true }));
              }}
            >
              {t('verifyEmail.wrongEmail')} <SignOut />
            </Button>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
