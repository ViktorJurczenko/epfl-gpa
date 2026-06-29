import Button from './Button';

interface HomePageProps {
  /** Called when the user clicks through to the calculator. */
  onEnter: () => void;
}

// Landing page shown before the calculator. Self-contained so App.tsx only
// has to swap this in for the calculator view, not build a hero section.
function HomePage({ onEnter }: HomePageProps) {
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
      <Button
        variant="dark"
        size="lg"
        className="px-5 py-3 fw-semibold rounded-pill shadow-lg"
        onClick={onEnter}
      >
        Open the Calculator
      </Button>
    </div>
  );
}

export default HomePage;
