import type { MouseEvent, ReactNode } from 'react';

// Every plain button in the app renders through this one component, so a
// single file controls what a button fundamentally looks like. Call sites
// never write raw <button> markup or className strings — they just pick a
// variant/size and supply an onClick.
export type ButtonVariant =
  | 'dark'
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
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  children: ReactNode;
  disabled?: boolean;
  /** Extra utility classes for one-off spacing/shape needs (e.g. "ms-2", "rounded-pill"). */
  className?: string;
  ariaLabel?: string;
  type?: 'button' | 'submit';
}

function Button({
  variant,
  size,
  onClick,
  children,
  disabled = false,
  className = '',
  ariaLabel,
  type = 'button',
}: ButtonProps) {
  const classes = ['btn', `btn-${variant}`, size ? `btn-${size}` : '', className]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      className={classes}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  );
}

export default Button;
