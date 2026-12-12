'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const items = [
  ['Overview', '/dashboard'],
  ['Credit agreements', '/dashboard/agreements'],
  ['Liquidity', '/dashboard/liquidity'],
  ['Collateral', '/dashboard/collateral'],
  ['Reactive activity', '/dashboard/activity'],
  ['Guided demonstration', '/dashboard/demo'],
] as const;

export function Navigation({ live }: { live: boolean }) {
  const pathname = usePathname();
  return <nav aria-label="Dashboard" className="nav">
    {items.map(([label, href]) => {
      const selected = pathname === href || (href !== '/dashboard' && pathname.startsWith(href + '/'));
      return <Link key={href} href={live && href !== '/dashboard/demo' ? href + '?mode=live' : href} aria-current={selected ? (pathname === href ? 'page' : 'location') : undefined}>
        {label}
      </Link>;
    })}
    <Link href="/how-to-use">How to use</Link>
  </nav>;
}
