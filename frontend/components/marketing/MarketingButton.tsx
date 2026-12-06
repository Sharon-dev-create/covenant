import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import Link from 'next/link';

type CommonProps = {
  children: ReactNode;
  className?: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'default' | 'small';
};

type ButtonProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
type AnchorProps = CommonProps & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export function MarketingButton(props: ButtonProps | AnchorProps) {
  const { children, className = '', variant = 'primary', size: _size = 'default', ...rest } = props;
  const classes = ['button', variant === 'primary' ? 'primary' : '', variant === 'ghost' ? 'button-ghost' : '', className].filter(Boolean).join(' ');
  void _size;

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
