import '@fontsource-variable/host-grotesk';
import './globals.css';
import type { ReactNode } from 'react';

export const metadata = { title: 'Ripple', description: 'When a fact about a customer stops being true, Ripple finds everything in Klaviyo that still depends on it.' };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
