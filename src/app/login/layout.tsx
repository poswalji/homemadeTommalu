import { GoogleAuthProvider } from '@/providers/google-auth-provider';

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <GoogleAuthProvider>{children}</GoogleAuthProvider>;
}
