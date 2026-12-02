import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';
import { marketingFontVariables } from '../../lib/marketing/fonts';
import './marketing-tokens.css';
import styles from './MarketingShell.module.css';

type MarketingShellProps<T extends ElementType = 'div'> = {
  as?: T;
  children: ReactNode;
  className?: string;
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'children' | 'className'>;

export function MarketingShell<T extends ElementType = 'div'>({
  as,
  children,
  className = '',
  ...props
}: MarketingShellProps<T>) {
  const Component = as ?? 'div';
  return (
    <Component
      {...props}
      className={`marketing-shell ${marketingFontVariables} ${styles.shell} ${className}`.trim()}
    >
      {children}
    </Component>
  );
}
