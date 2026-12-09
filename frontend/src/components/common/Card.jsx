import clsx from 'clsx';

export function Card({ children, className, hover = false, ...props }) {
  return (
    <div
      className={clsx(
        'card',
        hover && 'hover:shadow-md cursor-pointer',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className, ...props }) {
  return (
    <div className={clsx('card-header', className)} {...props}>
      {children}
    </div>
  );
}

export function CardBody({ children, className, ...props }) {
  return (
    <div className={clsx('card-body', className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className, ...props }) {
  return (
    <div className={clsx('card-footer', className)} {...props}>
      {children}
    </div>
  );
}

export default Card;