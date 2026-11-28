import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';
import { buttonClasses } from './buttonClasses';

const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading = false, type = 'button', className = '', children, disabled, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, className })}
      {...rest}
    >
      {loading && <Loader2 aria-hidden="true" className="h-4 w-4 flex-none animate-spin" />}
      {children}
    </button>
  );
});

export default Button;
