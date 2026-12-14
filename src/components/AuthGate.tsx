import { useMemo, useState, type FormEvent } from 'react';
import { BookOpen, Flame, Sparkles } from 'lucide-react';
import { validateAuthEmail } from '../lib/emailValidation';
import { supabase } from '../lib/supabase';
import { ShelfPetSprites } from './ShelfPetSprites';

interface AuthGateProps {
  onUseDemoMode: () => void;
}

export function AuthGate({ onUseDemoMode }: AuthGateProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const liveEmailCheck = useMemo(() => {
    if (!email.includes('@') || !email.includes('.')) return null;
    return validateAuthEmail(email, mode);
  }, [email, mode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    setError(null);
    setInfoMessage(null);

    const validation = validateAuthEmail(email, mode);
    if (!validation.valid) {
      setError(validation.error ?? 'Please enter a valid email address.');
      return;
    }

    setSubmitting(true);

    if (mode === 'login') {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: validation.normalizedEmail,
        password,
      });
      if (signInErr) {
        setError(signInErr.message);
      }
    } else {
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: validation.normalizedEmail,
        password,
        options: {
          data: {
            display_name: displayName.trim() || validation.normalizedEmail.split('@')[0],
          },
        },
      });
      if (signUpErr) {
        setError(signUpErr.message);
      } else if (!data.session) {
        setInfoMessage('Sign up successful! 加油! Jiāyóu! Check your email to confirm your account before signing in.');
      }
    }

    setSubmitting(false);
  };

  return (
    <main className="app-shell">
      <div className="card composer-stack" style={{ marginTop: 24 }}>
        <div className="card-header-row">
          <div>
            <h1 className="brand-title">Language Learning Journal</h1>
            <p className="brand-subtitle">
              Track your daily language journey, build your vocab bank, auto-convert Pinyin & Korean romanization, and keep your streak alive.
            </p>
          </div>
          <div className="flame-badge lit" aria-hidden="true">
            <Flame size={22} />
          </div>
        </div>

        <div className="auth-welcome-banner" role="status">
          <ShelfPetSprites species="red-panda" pose="celebrate" size={44} />
          <div>
            <strong className="auth-welcome-title">
              {mode === 'login' ? 'Welcome back! 加油! Jiāyóu!' : 'Welcome! 加油! Jiāyóu!'}
            </strong>
            <p className="muted-text" style={{ margin: 0, fontSize: '0.82rem' }}>
              {mode === 'login'
                ? "Let's keep your language streak glowing today."
                : 'Start your language learning journey today.'}
            </p>
          </div>
        </div>

        <div className="filter-pills" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            className={`filter-pill ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`filter-pill ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="composer-stack">
          {mode === 'register' && (
            <div className="field-group">
              <label className="field-label" htmlFor="auth-name">
                Display Name
              </label>
              <input
                id="auth-name"
                type="text"
                className="input"
                placeholder="e.g. Alex"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="auth-email">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              className="input"
              required
              placeholder="name@email.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
            />
            {liveEmailCheck?.isTypo && liveEmailCheck.suggestedEmail && (
              <div className="meaning-suggestion" role="status">
                <span className="meaning-suggestion-text">
                  Did you mean <strong>{liveEmailCheck.suggestedEmail}</strong>?
                </span>
                <button
                  type="button"
                  className="meaning-use-btn"
                  onClick={() => {
                    if (liveEmailCheck.suggestedEmail) {
                      setEmail(liveEmailCheck.suggestedEmail);
                      setError(null);
                    }
                  }}
                >
                  Use this
                </button>
              </div>
            )}
            {mode === 'register' && liveEmailCheck?.isDummyOrDisposable && (
              <span className="error-text" style={{ fontSize: '0.78rem' }}>
                Dummy or disposable domains are blocked. Use a real email or Try Local Mode below.
              </span>
            )}
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="auth-password">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              className="input"
              required
              minLength={6}
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && <p className="error-text">{error}</p>}
          {infoMessage && (
            <div className="notice-banner">
              <span>{infoMessage}</span>
            </div>
          )}

          <button type="submit" className="btn-primary" disabled={submitting}>
            <BookOpen size={16} />
            {submitting
              ? 'Processing...'
              : mode === 'login'
                ? 'Sign In to Journal'
                : 'Create Account & Start'}
          </button>
        </form>

        <div
          style={{
            borderTop: '1px dashed var(--line)',
            paddingTop: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <span className="soft-text">Want to try the app first without signing in?</span>
          <button type="button" className="btn-ghost" onClick={onUseDemoMode}>
            <Sparkles size={15} />
            Try Local Mode
          </button>
        </div>
      </div>
    </main>
  );
}
