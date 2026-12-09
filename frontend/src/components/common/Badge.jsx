import clsx from 'clsx';

export default function Badge({ children, variant = 'secondary', className, ...props }) {
  const variants = {
    primary: 'badge-primary',
    success: 'badge-success',
    warning: 'badge-warning',
    danger: 'badge-danger',
    secondary: 'badge-secondary',
  };

  return (
    <span className={clsx(variants[variant], className)} {...props}>
      {children}
    </span>
  );
}