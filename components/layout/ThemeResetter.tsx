'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const DASHBOARD_ROUTES = ['/dashboard', '/connect-youtube', '/overlay'];

export function ThemeResetter() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;

    const isDashboard = DASHBOARD_ROUTES.some(
      (route) => pathname === route || pathname.startsWith(route + '/')
    );

    if (!isDashboard) {
      document.documentElement.style.removeProperty('--primary');
      document.documentElement.style.removeProperty('--primary-dim');
      document.documentElement.style.removeProperty('--border-glow');
    }
  }, [pathname]);

  return null;
}
