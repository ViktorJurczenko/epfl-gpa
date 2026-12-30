import { useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../../persistence/supabaseClient';
import Button from '../../components/ui/buttons/Button';
import { TOP_LEFT_CLEARANCE } from '../settings/SettingsButton';
import { useTranslation } from '../../i18n/i18n';

// EPFL email addresses follow the pattern name.surname@epfl.ch.
// Both segments must start with a letter and may contain hyphens
// (e.g. jean-pierre.dupont@epfl.ch is valid).
const EPFL_EMAIL_RE = /^[a-zA-Z][a-zA-Z-]*\.[a-zA-Z][a-zA-Z-]*@epfl\.ch$/;

interface AuthPageProps {
  /** Navigate back to the home page without signing in. */
  onBack: () => void;
  /** Called after a successful sign-in so App can navigate to the calculator. */
  onSuccess: () => void;
}

// Whether the form is currently in sign-in or sign-up mode.
type AuthMode = 'signin' | 'signup';

// Email + password authentication page, restricted to EPFL addresses.
// Sign-up sends a confirmation email; the user must click the link before
// they can sign in. Sign-in goes through immediately if the password is correct.
function AuthPage({ onBack, onSuccess }: AuthPageProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Shown after a successful signUp call while the user waits for their
  // confirmation email -- the form is replaced by a "check your inbox" message.
  const [confirmSent, setConfirmSent] = useState(false);

  // Switch between sign-in and sign-up, clearing any displayed error.
  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMessage(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim().toLowerCase();

    // Client-side EPFL email format check -- catches typos before hitting the network.
    if (!EPFL_EMAIL_RE.test(trimmedEmail)) {
      setErrorMessage(t('auth.invalidEmail'));
      return;
    }

    // Supabase's minimum is 6 characters; enforce 8 for basic safety.
    if (password.length < 8) {
      setErrorMessage(t('auth.passwordTooShort'));
      return;
    }

    setLoading(true);

    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (error) {
        // Supabase returns "Invalid login credentials" for wrong password/email;
        // we surface it as-is since it doesn't reveal which field is wrong. This
        // message comes from Supabase itself, so it stays in English regardless
        // of the app's language setting.
        setErrorMessage(error.message);
      } else {
        // The onAuthStateChange listener in App.tsx will update the user state.
        onSuccess();
      }
    } else {
      const { error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
      });
      if (error) {
        setErrorMessage(error.message);
      } else {
        // Supabase sends a confirmation email; show the waiting screen.
        setConfirmSent(true);
      }
    }

    setLoading(false);
  };

  // Waiting-for-confirmation screen, shown after a successful sign-up call.
  if (confirmSent) {
    return (
      <div style={{ minHeight: '100vh', position: 'relative' }}>
        <div style={{ position: 'absolute', top: '1.25rem', left: TOP_LEFT_CLEARANCE }}>
          <Button
            variant="link"
            className="ps-0 text-decoration-none"
            onClick={() => {
              setConfirmSent(false);
              switchMode('signin');
            }}
          >
            &larr; {t('auth.back')}
          </Button>
        </div>
        <div
          className="d-flex flex-column align-items-center justify-content-center text-center px-3"
          style={{ minHeight: '100vh' }}
        >
          <div style={{ maxWidth: '28rem' }}>
            <h2 className="fw-bold mb-3">{t('auth.checkInbox')}</h2>
            <p className="text-secondary mb-4">
              {t('auth.confirmSentBefore')} <strong>{email}</strong>. {t('auth.confirmSentAfter')}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', position: 'relative' }}>
      {/* Back button pinned to the top-left corner of the page, shifted right
          by TOP_LEFT_CLEARANCE so it doesn't sit under the fixed gear icon. */}
      <div style={{ position: 'absolute', top: '1.25rem', left: TOP_LEFT_CLEARANCE }}>
        <Button variant="link" className="ps-0 text-decoration-none" onClick={onBack}>
          &larr; {t('auth.back')}
        </Button>
      </div>

      {/* Form centered in the remaining space. */}
      <div
        className="d-flex flex-column align-items-center justify-content-center px-3"
        style={{ minHeight: '100vh' }}
      >
        <div style={{ width: '100%', maxWidth: '22rem' }}>
          <h1 className="fw-bold mb-1" style={{ fontSize: '2rem' }}>
            {mode === 'signin' ? t('auth.signIn') : t('auth.createAccount')}
          </h1>
          <p className="text-secondary mb-4" style={{ fontSize: '0.95rem' }}>
            {t('auth.membersOnlyBefore')} <code>name.surname@epfl.ch</code>{' '}
            {t('auth.membersOnlyAfter')}
          </p>

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label htmlFor="auth-email" className="form-label fw-medium">
                {t('auth.emailLabel')}
              </label>
              <input
                id="auth-email"
                type="email"
                className="form-control"
                placeholder="name.surname@epfl.ch"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
                autoComplete="email"
                required
              />
            </div>

            <div className="mb-4">
              <label htmlFor="auth-password" className="form-label fw-medium">
                {t('auth.passwordLabel')}
              </label>
              <input
                id="auth-password"
                type="password"
                className="form-control"
                placeholder={t('auth.passwordPlaceholder')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                required
              />
            </div>

            {errorMessage && (
              <div className="alert alert-danger py-2 mb-3" role="alert">
                {errorMessage}
              </div>
            )}

            <Button
              variant="primary"
              type="submit"
              className="w-100 fw-semibold"
              disabled={loading}
            >
              {loading
                ? t('auth.pleaseWait')
                : mode === 'signin'
                  ? t('auth.signIn')
                  : t('auth.createAccount')}
            </Button>
          </form>

          {/* Toggle between sign-in and sign-up without navigating away. */}
          <p className="text-center mt-3 text-secondary" style={{ fontSize: '0.9rem' }}>
            {mode === 'signin' ? t('auth.noAccount') : t('auth.hasAccount')}{' '}
            <Button
              variant="link"
              className="p-0"
              style={{ fontSize: '0.9rem', verticalAlign: 'baseline' }}
              onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
            >
              {mode === 'signin' ? t('auth.createOne') : t('auth.signInLink')}
            </Button>
          </p>
        </div>
      </div>
    </div>
  );
}

export default AuthPage;
