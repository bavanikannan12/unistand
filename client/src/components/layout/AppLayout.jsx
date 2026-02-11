import { Outlet } from 'react-router-dom';
import { useEffect } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import { socketService } from '@/services/socket';
import { useAuthStore } from '@/store/authStore';

export default function AppLayout() {
  const { user } = useAuthStore();

  useEffect(() => {
    // Connect to socket when app loads
    socketService.connect();

    return () => {
      socketService.disconnect();
    };
  }, []);

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <Sidebar />

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
