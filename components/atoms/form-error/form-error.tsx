import styles from './form-error.module.css';

interface FormErrorProps {
  message?: string;
  className?: string;
}

export function FormError({ message, className }: FormErrorProps): React.ReactElement | null {
  if (!message) {
    return null;
  }

  const classNames = [styles.error, className].filter(Boolean).join(' ');

  return <p className={classNames}>{message}</p>;
}
