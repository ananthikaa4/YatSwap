/**
 * useAuth() - custom hook that reads AuthContext.
 * Throwing outside the provider turns a silent bug into an obvious one.
 */
import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

export default function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth() must be used inside <AuthProvider>');
  return ctx;
}
