import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MemberRegistration } from '@/components/MemberRegistration';
import { LoginForm } from '@/components/LoginForm';
import { MemberDashboard } from '@/components/MemberDashboard';
import { AdminDashboard } from '@/components/AdminDashboard';
import { PaymentPage } from '@/components/PaymentPage';
import './App.css';
// Using type-only import for better TypeScript compliance
import type { AuthResponse, User, Member } from '../../server/src/schema';

type AppView = 'home' | 'register' | 'login' | 'member-dashboard' | 'admin-dashboard' | 'payment';

interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  member: Member | null;
  token: string | null;
}

function App() {
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [authState, setAuthState] = useState<AuthState>({
    isAuthenticated: false,
    user: null,
    member: null,
    token: null
  });
  const [paymentData, setPaymentData] = useState<{
    member_id: number;
    payment_type: 'registration' | 'renewal';
    amount: number;
  } | null>(null);

  // Check for stored auth data on app load
  useEffect(() => {
    const storedAuth = localStorage.getItem('apptnu_auth');
    if (storedAuth) {
      try {
        const parsed = JSON.parse(storedAuth);
        setAuthState(parsed);
        if (parsed.user?.role === 'member') {
          setCurrentView('member-dashboard');
        } else if (parsed.user?.role === 'admin' || parsed.user?.role === 'super_admin') {
          setCurrentView('admin-dashboard');
        }
      } catch (error) {
        console.error('Failed to parse stored auth:', error);
        localStorage.removeItem('apptnu_auth');
      }
    }
  }, []);

  const handleLogin = (authResponse: AuthResponse) => {
    const newAuthState: AuthState = {
      isAuthenticated: true,
      user: authResponse.user,
      member: authResponse.member,
      token: authResponse.token
    };
    
    setAuthState(newAuthState);
    localStorage.setItem('apptnu_auth', JSON.stringify(newAuthState));
    
    if (authResponse.user.role === 'member') {
      setCurrentView('member-dashboard');
    } else if (authResponse.user.role === 'admin' || authResponse.user.role === 'super_admin') {
      setCurrentView('admin-dashboard');
    }
  };

  const handleLogout = () => {
    setAuthState({
      isAuthenticated: false,
      user: null,
      member: null,
      token: null
    });
    localStorage.removeItem('apptnu_auth');
    setCurrentView('home');
  };

  const handleRegistrationSuccess = (member_id: number) => {
    setPaymentData({
      member_id,
      payment_type: 'registration',
      amount: 200000
    });
    setCurrentView('payment');
  };

  const handleRenewalRequest = (member_id: number) => {
    setPaymentData({
      member_id,
      payment_type: 'renewal',
      amount: 100000
    });
    setCurrentView('payment');
  };

  const handlePaymentComplete = () => {
    setPaymentData(null);
    if (authState.user?.role === 'member') {
      setCurrentView('member-dashboard');
    } else {
      setCurrentView('home');
    }
  };

  const renderNavigation = () => (
    <nav className="bg-green-700 text-white p-4 shadow-lg">
      <div className="w-full px-4 flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <h1 className="text-2xl font-bold">🕌 APPTNU</h1>
          <Badge variant="secondary" className="bg-green-100 text-green-800">
            Sistem Keanggotaan
          </Badge>
        </div>
        
        <div className="flex items-center space-x-4">
          {!authState.isAuthenticated ? (
            <>
              <Button 
                variant="ghost" 
                className="text-white hover:bg-green-600"
                onClick={() => setCurrentView('home')}
              >
                🏠 Beranda
              </Button>
              <Button 
                variant="ghost" 
                className="text-white hover:bg-green-600"
                onClick={() => setCurrentView('register')}
              >
                📝 Daftar Anggota
              </Button>
              <Button 
                variant="ghost" 
                className="text-white hover:bg-green-600"
                onClick={() => setCurrentView('login')}
              >
                🔑 Masuk
              </Button>
            </>
          ) : (
            <>
              <span className="text-green-100">
                Selamat datang, {authState.member?.university_name || authState.user?.email}
              </span>
              <Badge variant="outline" className="border-green-300 text-green-100">
                {authState.user?.role === 'member' ? '👤 Anggota' : 
                 authState.user?.role === 'admin' ? '🛡️ Admin' : '👑 Super Admin'}
              </Badge>
              <Button 
                variant="ghost" 
                className="text-white hover:bg-green-600"
                onClick={handleLogout}
              >
                🚪 Keluar
              </Button>
            </>
          )}
        </div>
      </div>
    </nav>
  );

  const renderHome = () => (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50">
      {renderNavigation()}
      
      <div className="w-full px-4 py-8">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-800 mb-4">
            🕌 Selamat Datang di APPTNU
          </h1>
          <p className="text-xl text-gray-600 mb-6">
            Asosiasi Perpustakaan Perguruan Tinggi Nahdlatul Ulama
          </p>
          <p className="text-lg text-gray-500 w-full max-w-3xl mx-auto">
            Sistem pendaftaran dan perpanjangan keanggotaan untuk perpustakaan perguruan tinggi 
            yang tergabung dalam jaringan Nahdlatul Ulama
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 w-full max-w-4xl mx-auto">
          <Card className="border-green-200 hover:shadow-lg transition-shadow">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl text-green-700 flex items-center justify-center space-x-2">
                <span>📋</span>
                <span>Anggota Baru</span>
              </CardTitle>
              <CardDescription>
                Daftarkan perpustakaan perguruan tinggi Anda sebagai anggota APPTNU
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <div className="mb-4">
                <Badge variant="secondary" className="bg-blue-100 text-blue-800 text-lg px-3 py-1">
                  💰 Rp 200.000
                </Badge>
              </div>
              <ul className="text-sm text-gray-600 mb-6 space-y-1">
                <li>✅ Sertifikat keanggotaan</li>
                <li>✅ Akses jaringan perpustakaan</li>
                <li>✅ Program pelatihan</li>
                <li>✅ Konsultasi perpustakaan</li>
              </ul>
              <Button 
                className="w-full bg-green-600 hover:bg-green-700"
                onClick={() => setCurrentView('register')}
              >
                📝 Daftar Sekarang
              </Button>
            </CardContent>
          </Card>

          <Card className="border-blue-200 hover:shadow-lg transition-shadow">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl text-blue-700 flex items-center justify-center space-x-2">
                <span>🔄</span>
                <span>Perpanjangan</span>
              </CardTitle>
              <CardDescription>
                Perpanjang keanggotaan untuk melanjutkan akses layanan
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <div className="mb-4">
                <Badge variant="secondary" className="bg-green-100 text-green-800 text-lg px-3 py-1">
                  💰 Rp 100.000
                </Badge>
              </div>
              <ul className="text-sm text-gray-600 mb-6 space-y-1">
                <li>✅ Perpanjangan 1 tahun</li>
                <li>✅ Sertifikat terbaru</li>
                <li>✅ Akses berkelanjutan</li>
                <li>✅ Update program</li>
              </ul>
              <Button 
                className="w-full bg-blue-600 hover:bg-blue-700"
                onClick={() => setCurrentView('login')}
              >
                🔑 Masuk untuk Perpanjang
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="mt-16 text-center">
          <Card className="w-full max-w-2xl mx-auto border-yellow-200 bg-yellow-50">
            <CardContent className="p-6">
              <h3 className="text-xl font-semibold text-gray-800 mb-3">
                📞 Butuh Bantuan?
              </h3>
              <p className="text-gray-600 mb-4">
                Tim support kami siap membantu Anda dalam proses pendaftaran dan perpanjangan keanggotaan
              </p>
              <div className="flex justify-center space-x-6 text-sm">
                <div>
                  <span className="font-semibold">📧 Email:</span>
                  <br />
                  info@apptnu.org
                </div>
                <div>
                  <span className="font-semibold">📱 WhatsApp:</span>
                  <br />
                  +62 812-3456-7890
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );

  const renderCurrentView = () => {
    switch (currentView) {
      case 'register':
        return (
          <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50">
            {renderNavigation()}
            <MemberRegistration onSuccess={handleRegistrationSuccess} />
          </div>
        );
      case 'login':
        return (
          <div className="min-h-screen bg-gradient-to-br from-blue-50 to-green-50">
            {renderNavigation()}
            <LoginForm onSuccess={handleLogin} />
          </div>
        );
      case 'member-dashboard':
        return (
          <div className="min-h-screen bg-gray-50">
            {renderNavigation()}
            <MemberDashboard 
              authState={authState} 
              onRenewalRequest={handleRenewalRequest}
            />
          </div>
        );
      case 'admin-dashboard':
        return (
          <div className="min-h-screen bg-gray-50">
            {renderNavigation()}
            <AdminDashboard authState={authState} />
          </div>
        );
      case 'payment':
        return paymentData ? (
          <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-orange-50">
            {renderNavigation()}
            <PaymentPage 
              paymentData={paymentData}
              onComplete={handlePaymentComplete}
            />
          </div>
        ) : renderHome();
      default:
        return renderHome();
    }
  };

  return renderCurrentView();
}

export default App;