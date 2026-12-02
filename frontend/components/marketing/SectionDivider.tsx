import type { ComponentPropsWithoutRef } from 'react';
import { MarketingContainer } from './MarketingContainer';
import styles from './SectionDivider.module.css';

type SectionDividerProps = {
  className?: string;
  contained?: boolean;
  strong?: boolean;
} & Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'className'>;

export function SectionDivider({ className = '', contained = false, strong = false, ...props }: SectionDividerProps) {
  const line = <div {...props} className={`${styles.divider} ${strong ? styles.strong : ''} ${className}`.trim()} role="presentation" />;
  if (!contained) return line;
  return <MarketingContainer>{line}</MarketingContainer>;
}
