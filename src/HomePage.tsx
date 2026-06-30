import Button from './Button';

interface HomePageProps {
  /** Navigate to the calculator without an account (in-memory state only). */
  onEnterGuest: () => void;
  /** Navigate to the sign-in / sign-up form. */
  onGoToAuth: () => void;
  /** Signed-in user's email, or null when no session exists. */
  userEmail: string | null;
  /** Sign out the current user and return to the home page. */
  onSignOut: () => void;
}

// Landing page with two entry points: guest mode (no account, data not saved)
// and EPFL account mode (sign in with name.surname@epfl.ch, data persists).
// When the user is already signed in it shows a welcome-back layout instead.
function HomePage({ onEnterGuest, onGoToAuth, userEmail, onSignOut }: HomePageProps) {
  // Extract the first name from name.surname@epfl.ch for a friendly greeting.
  const firstName = userEmail?.split('@')[0]?.split('.')[0] ?? null;

  return (
    <div
      className="d-flex flex-column align-items-center justify-content-center text-center px-3"
      style={{ minHeight: '100vh', background: '#ffffff' }}
    >
      <h1
        className="fw-bold mb-2"
        style={{ fontSize: 'clamp(3rem, 9vw, 6rem)', letterSpacing: '-0.02em', color: '#111111' }}
      >
        EPFL GPA
      </h1>
      <p
        className="mb-5"
        style={{ fontSize: 'clamp(1.1rem, 2.5vw, 1.5rem)', color: '#555555', maxWidth: '36rem' }}
      >
        Calculations and Predictions
      </p>

      {userEmail ? (
        // Signed-in: greet the user by first name and offer a direct entry.
        <div className="text-center">
          <p className="mb-4" style={{ color: '#555', fontSize: '1.1rem' }}>
            Welcome back, <strong style={{ textTransform: 'capitalize' }}>{firstName}</strong>!
          </p>
          <Button
            variant="dark"
            size="lg"
            className="px-5 py-3 fw-semibold rounded-pill shadow-lg mb-3"
            onClick={onEnterGuest}
          >
            Open the Calculator
          </Button>
          <div>
            <Button
              variant="link"
              className="text-secondary"
              style={{ fontSize: '0.85rem' }}
              onClick={onSignOut}
            >
              Sign out ({userEmail})
            </Button>
          </div>
        </div>
      ) : (
        // Signed-out: two side-by-side option cards.
        <div className="d-flex gap-4 flex-wrap justify-content-center">

          {/* Guest option -- immediate access, nothing saved between sessions. */}
          <div
            className="card border-2 text-start"
            style={{ width: '17rem', borderColor: '#dee2e6' }}
          >
            <div className="card-body p-4 d-flex flex-column">
              <h2 className="h5 fw-bold mb-1">Guest Mode</h2>
              <p className="text-secondary small mb-4" style={{ flex: 1 }}>
                No account needed. Your grades and scenarios are kept in memory
                and disappear when you close the tab.
              </p>
              <Button variant="outline-secondary" className="w-100" onClick={onEnterGuest}>
                Continue as Guest
              </Button>
            </div>
          </div>

          {/* EPFL account option -- data persists across sessions. */}
          <div
            className="card border-2 text-start"
            style={{ width: '17rem', borderColor: '#0d6efd' }}
          >
            <div className="card-body p-4 d-flex flex-column">
              <h2 className="h5 fw-bold mb-1">EPFL Account</h2>
              <p className="text-secondary small mb-4" style={{ flex: 1 }}>
                Sign in or create an account with your{' '}
                <code>name.surname@epfl.ch</code> address. Grades and scenarios
                sync across sessions.
              </p>
              <Button variant="primary" className="w-100" onClick={onGoToAuth}>
                Sign In / Sign Up
              </Button>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}

export default HomePage;
