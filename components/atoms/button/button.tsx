import styles from './button.module.css';

type ButtonVariant = 'primary' | 'secondary' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  onClick?: () => void;
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  disabled = false,
  type = 'button',
  onClick,
}: ButtonProps): React.ReactElement {
  const classNames = [styles.button, styles[variant], styles[size]].join(' ');

  return (
    <button className={classNames} disabled={disabled} type={type} onClick={onClick}>
      {children}
    </button>
  );
}
