import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';
import styles from './MarketingContainer.module.css';

type MarketingContainerProps<T extends ElementType = 'div'> = {
  as?: T;
  children: ReactNode;
  className?: string;
  width?: 'default' | 'narrow' | 'full';
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'children' | 'className'>;

export function MarketingContainer<T extends ElementType = 'div'>({
  as,
  children,
  className = '',
  width = 'default',
  ...props
}: MarketingContainerProps<T>) {
  const Component = as ?? 'div';
  const widthClass = width === 'narrow' ? styles.narrow : width === 'full' ? styles.full : '';
  return (
    <Component {...props} className={`${styles.container} ${widthClass} ${className}`.trim()}>
      {children}
    </Component>
  );
}
