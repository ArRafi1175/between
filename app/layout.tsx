import type { Metadata } from 'next'
import './style.css'

export const metadata: Metadata = {
  title: 'BETWEEN | Greenwich',
  description: 'Make the most of the time between lectures.',
  manifest: '/manifest.webmanifest',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en-GB"><body>{children}</body></html>
}
