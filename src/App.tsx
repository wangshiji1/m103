import { useEffect } from 'react';
import AppRouter from '@/router';
import { useUserStore } from '@/store/userStore';

export default function App() {
  const loadUser = useUserStore((state) => state.loadUser);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  return <AppRouter />;
}
