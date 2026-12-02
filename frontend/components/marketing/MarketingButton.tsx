import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import Link from 'next/link';
import styles from './MarketingButton.module.css';

type CommonProps = {
  children: ReactNode;
  className?: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'default' | 'small';
};

type ButtonProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
type AnchorProps = CommonProps & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export function MarketingButton(props: ButtonProps | AnchorProps) {
  const { children, className = '', variant = 'primary', size = 'default', ...rest } = props;
  const classes = `${styles.button} ${styles[variant]} ${size === 'small' ? styles.small : ''} ${className}`.trim();

  if ('href' in rest && rest.href) {
    const { href, ...anchorProps } = rest;
    const isInternal = href.startsWith('/') || href.startsWith('#');
    if (isInternal) {
      return <Link href={href} className={classes} {...anchorProps}>{children}</Link>;
    }
    return <a href={href} className={classes} {...anchorProps}>{children}</a>;
  }

  const buttonProps = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return <button type={buttonProps.type ?? 'button'} className={classes} {...buttonProps}>{children}</button>;
}
