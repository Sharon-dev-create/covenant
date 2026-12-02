import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import styles from './EditorialHeading.module.css';

type HeadingLevel = 'h1' | 'h2' | 'h3' | 'h4';
type HeadingSize = 'display' | 'h1' | 'h2' | 'h3';

type EditorialHeadingProps = {
  as?: HeadingLevel;
  size?: HeadingSize;
  children: ReactNode;
  className?: string;
  muted?: boolean;
} & Omit<ComponentPropsWithoutRef<'h1'>, 'children' | 'className'>;

export function EditorialHeading({
  as = 'h2',
  size = 'h2',
  children,
  className = '',
  muted = false,
  ...props
}: EditorialHeadingProps) {
  const Component = as;
  return (
    <Component
      {...props}
      className={`${styles.heading} ${styles[size]} ${muted ? styles.muted : ''} ${className}`.trim()}
    >
      {children}
    </Component>
  );
}
