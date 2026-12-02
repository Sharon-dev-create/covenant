import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { MarketingContainer } from './MarketingContainer';
import styles from './SectionShell.module.css';

type SectionShellProps = {
  children: ReactNode;
  className?: string;
  containerClassName?: string;
  containerWidth?: 'default' | 'narrow' | 'full';
  spacing?: 'default' | 'tight';
  borderTop?: boolean;
  borderBottom?: boolean;
} & Omit<ComponentPropsWithoutRef<'section'>, 'children' | 'className'>;

export function SectionShell({
  children,
  className = '',
  containerClassName = '',
  containerWidth = 'default',
  spacing = 'default',
  borderTop = false,
  borderBottom = false,
  ...props
}: SectionShellProps) {
  return (
    <section
      {...props}
      className={[
        styles.section,
        spacing === 'tight' ? styles.tight : '',
        borderTop ? styles.borderTop : '',
        borderBottom ? styles.borderBottom : '',
        className,
      ].join(' ').trim()}
    >
      <MarketingContainer className={containerClassName} width={containerWidth}>
        {children}
      </MarketingContainer>
    </section>
  );
}
