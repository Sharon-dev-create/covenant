import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import styles from './SectionLabel.module.css';

type SectionLabelProps = {
  children: ReactNode;
  className?: string;
  as?: 'p' | 'span' | 'div';
} & Omit<ComponentPropsWithoutRef<'p'>, 'children' | 'className'>;

export function SectionLabel({ children, className = '', as = 'p', ...props }: SectionLabelProps) {
  const Component = as;
  return (
    <Component {...props} className={`${styles.label} ${className}`.trim()}>
      <span className={styles.line} aria-hidden="true" />
      <span>{children}</span>
    </Component>
  );
}
