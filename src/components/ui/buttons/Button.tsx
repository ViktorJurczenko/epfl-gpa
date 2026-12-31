import type { CSSProperties, MouseEvent, ReactNode, Ref } from 'react';

// Every plain button in the app renders through this one component, so a
// single file controls what a button fundamentally looks like. Call sites
// never write raw <button> markup or className strings -- they just pick a
// variant/size and supply an onClick.
export type ButtonVariant =
  | 'dark'
  | 'primary' // solid blue -- used for primary CTAs like "Sign In"
  | 'success'
  | 'warning'
  | 'danger'
  | 'outline-primary'
  | 'outline-secondary'
  | 'outline-danger'
  | 'link';

interface ButtonProps {
  variant: ButtonVariant;
  size?: 'sm' | 'lg';
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  children: ReactNode;
  disabled?: boolean;
  /** Extra utility classes for one-off spacing/shape needs (e.g. "ms-2", "rounded-pill"). */
  className?: string;
  /** Escape hatch for sizing that has no Bootstrap utility equivalent (e.g. a fixed-px circular icon button). */
  style?: CSSProperties;
  ariaLabel?: string;
  type?: 'button' | 'submit';
  /** For a parent that needs the DOM button, for example to focus it. */
  ref?: Ref<HTMLButtonElement>;
}

function Button({
  variant,
  size,
  onClick,
  children,
  disabled = false,
  className = '',
  style,
  ariaLabel,
  type = 'button',
  ref,
}: ButtonProps) {
  const classes = ['btn', `btn-${variant}`, size ? `btn-${size}` : '', className]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      style={style}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      // Reuse ariaLabel as a native hover tooltip -- most buttons in this app
      // are icon-only (trash, edit, +/-, eye), so this is what tells a
      // hovering user what the icon does without adding a visible label.
      title={ariaLabel}
    >
      {children}
    </button>
  );
}

export default Button;
