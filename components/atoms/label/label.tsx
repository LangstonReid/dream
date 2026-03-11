import styles from './label.module.css';

interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  children: React.ReactNode;
  htmlFor?: string;
}

export function Label({ children, htmlFor, className, ...props }: LabelProps): React.ReactElement {
  const classNames = [styles.label, className].filter(Boolean).join(' ');

  return (
    <label htmlFor={htmlFor} className={classNames} {...props}>
      {children}
    </label>
  );
}
