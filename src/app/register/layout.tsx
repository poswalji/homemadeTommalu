import { GoogleAuthProvider } from '@/providers/google-auth-provider';

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return <GoogleAuthProvider>{children}</GoogleAuthProvider>;
}
