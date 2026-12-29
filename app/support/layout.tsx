import { SupportLayoutClient } from './support-client';

export default function SupportLayout({ children }: { children: React.ReactNode }) {
  return <SupportLayoutClient>{children}</SupportLayoutClient>;
}
