import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { trpc } from '@/utils/trpc';
// Using type-only import for better TypeScript compliance
import type { PaymentResponse } from '../../../server/src/schema';

interface PaymentData {
  member_id: number;
  payment_type: 'registration' | 'renewal';
  amount: number;
}

interface PaymentPageProps {
  paymentData: PaymentData;
  onComplete: () => void;
}

type PaymentStep = 'create' | 'processing' | 'success' | 'failed';

export function PaymentPage({ paymentData, onComplete }: PaymentPageProps) {
  const [currentStep, setCurrentStep] = useState<PaymentStep>('create');
  const [paymentResponse, setPaymentResponse] = useState<PaymentResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [simulationProgress, setSimulationProgress] = useState(0);

  const getPaymentTitle = () => {
    return paymentData.payment_type === 'registration' 
      ? '📝 Pembayaran Pendaftaran Anggota' 
      : '🔄 Pembayaran Perpanjangan Keanggotaan';
  };

  const createPayment = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await trpc.createPayment.mutate(paymentData);
      setPaymentResponse(response);
      setCurrentStep('processing');
      startPaymentSimulation();
    } catch (error) {
      console.error('Payment creation failed:', error);
      setError(error instanceof Error ? error.message : 'Gagal membuat pembayaran. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  const startPaymentSimulation = () => {
    // Simulate Midtrans payment processing
    let progress = 0;
    const interval = setInterval(() => {
      progress += 10;
      setSimulationProgress(progress);
      
      if (progress >= 100) {
        clearInterval(interval);
        // 80% success rate simulation
        const isSuccess = Math.random() > 0.2;
        simulatePaymentCallback(isSuccess);
      }
    }, 500);

    // Set countdown for payment expiration (7 days = 604800 seconds, but show 3600 for demo)
    setCountdown(3600); // 1 hour for demo
    const countdownInterval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownInterval);
          if (currentStep === 'processing') {
            simulatePaymentCallback(false, 'expired');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const simulatePaymentCallback = async (success: boolean, status: 'success' | 'failed' | 'expired' = success ? 'success' : 'failed') => {
    if (!paymentResponse) return;

    try {
      // Simulate Midtrans callback
      await trpc.updatePaymentStatus.mutate({
        order_id: paymentResponse.payment.midtrans_order_id || `PAY-${paymentResponse.payment.id}`,
        transaction_status: status === 'success' ? 'settlement' : 
                          status === 'expired' ? 'expire' : 'failure',
        transaction_id: `TXN-${Date.now()}`,
        fraud_status: 'accept'
      });

      if (success) {
        setCurrentStep('success');
        // Simulate WhatsApp notification
        setTimeout(() => {
          alert(`📱 Simulasi Notifikasi WhatsApp:\n\n"Assalamualaikum. Pembayaran ${paymentData.payment_type === 'registration' ? 'pendaftaran' : 'perpanjangan'} anggota APPTNU Anda berhasil. Silakan login untuk mengunduh kwitansi & sertifikat."\n\n✅ Notifikasi terkirim (simulasi)`);
        }, 2000);
      } else {
        setCurrentStep('failed');
        setError(status === 'expired' ? 'Pembayaran kedaluwarsa' : 'Pembayaran gagal diproses');
      }
    } catch (error) {
      console.error('Payment callback simulation failed:', error);
      setCurrentStep('failed');
      setError('Terjadi kesalahan dalam pemrosesan pembayaran');
    }
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const renderCreateStep = () => (
    <Card className="shadow-lg">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl text-blue-700">
          {getPaymentTitle()}
        </CardTitle>
        <CardDescription>
          Konfirmasi dan lakukan pembayaran untuk melanjutkan proses
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Payment Summary */}
        <div className="bg-blue-50 p-6 rounded-lg">
          <h3 className="text-lg font-semibold text-blue-800 mb-4">💰 Ringkasan Pembayaran</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span>Jenis Pembayaran:</span>
              <Badge variant="outline">
                {paymentData.payment_type === 'registration' ? '📝 Pendaftaran' : '🔄 Perpanjangan'}
              </Badge>
            </div>
            <div className="flex justify-between items-center">
              <span>Biaya:</span>
              <span className="text-xl font-bold text-blue-600">
                Rp {paymentData.amount.toLocaleString('id-ID')}
              </span>
            </div>
            <div className="flex justify-between items-center text-sm text-gray-600">
              <span>Metode Pembayaran:</span>
              <span>🏦 Transfer Bank / E-Wallet (Midtrans)</span>
            </div>
            <div className="flex justify-between items-center text-sm text-gray-600">
              <span>Batas Waktu:</span>
              <span>⏰ 7 hari dari sekarang</span>
            </div>
          </div>
        </div>

        {/* Terms */}
        <div className="bg-yellow-50 p-4 rounded-lg">
          <h4 className="font-semibold text-yellow-800 mb-2">📋 Syarat dan Ketentuan:</h4>
          <ul className="text-sm text-yellow-700 space-y-1">
            <li>• Pembayaran harus dilakukan dalam 7 hari</li>
            <li>• Setelah pembayaran berhasil, status akan otomatis terupdate</li>
            <li>• Sertifikat dan kwitansi dapat diunduh setelah pembayaran sukses</li>
            <li>• Untuk bantuan hubungi admin melalui WhatsApp</li>
          </ul>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="text-center">
          <Button 
            onClick={createPayment}
            disabled={isLoading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-lg py-3"
          >
            {isLoading ? '⏳ Memproses...' : '💳 Lanjutkan ke Pembayaran'}
          </Button>
          
          <p className="text-sm text-gray-500 mt-3">
            Anda akan diarahkan ke halaman pembayaran Midtrans (simulasi)
          </p>
        </div>
      </CardContent>
    </Card>
  );

  const renderProcessingStep = () => (
    <Card className="shadow-lg">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl text-orange-600">
          ⏳ Memproses Pembayaran...
        </CardTitle>
        <CardDescription>
          Mohon tunggu, pembayaran Anda sedang diproses
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Progress Simulation */}
        <div className="space-y-3">
          <div className="flex justify-between text-sm">
            <span>Progress Pembayaran</span>
            <span>{simulationProgress}%</span>
          </div>
          <Progress value={simulationProgress} className="w-full" />
        </div>

        {/* Payment Info */}
        {paymentResponse && (
          <div className="bg-orange-50 p-6 rounded-lg">
            <h3 className="text-lg font-semibold text-orange-800 mb-4">📄 Detail Pembayaran</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Order ID:</span>
                <span className="font-mono">
                  {paymentResponse.payment.midtrans_order_id || `PAY-${paymentResponse.payment.id}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Jumlah:</span>
                <span className="font-bold">
                  Rp {paymentResponse.payment.amount.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Status:</span>
                <Badge className="bg-yellow-100 text-yellow-800">⏳ Menunggu</Badge>
              </div>
              <div className="flex justify-between">
                <span>Expires:</span>
                <span className="font-mono text-red-600">
                  {formatTime(countdown)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Simulation Notice */}
        <Alert className="bg-blue-50 border-blue-200">
          <AlertDescription>
            🔧 <strong>Mode Simulasi:</strong> Ini adalah simulasi integrasi Midtrans. 
            Tidak ada transaksi uang sungguhan yang terjadi. 
            Pembayaran akan otomatis terproses dalam beberapa detik.
          </AlertDescription>
        </Alert>

        <div className="text-center">
          <Button 
            variant="outline"
            onClick={() => simulatePaymentCallback(true)}
            className="mr-2"
          >
            ✅ Simulasi Sukses
          </Button>
          <Button 
            variant="outline"
            onClick={() => simulatePaymentCallback(false)}
          >
            ❌ Simulasi Gagal
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  const renderSuccessStep = () => (
    <Card className="shadow-lg border-green-200">
      <CardHeader className="text-center">
        <div className="text-6xl mb-4">🎉</div>
        <CardTitle className="text-2xl text-green-700">
          Pembayaran Berhasil!
        </CardTitle>
        <CardDescription>
          {paymentData.payment_type === 'registration' 
            ? 'Selamat! Pendaftaran Anda telah berhasil diproses'
            : 'Keanggotaan Anda telah berhasil diperpanjang'
          }
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {paymentResponse && (
          <div className="bg-green-50 p-6 rounded-lg">
            <h3 className="text-lg font-semibold text-green-800 mb-4">✅ Detail Pembayaran</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Order ID:</span>
                <span className="font-mono">
                  {paymentResponse.payment.midtrans_order_id || `PAY-${paymentResponse.payment.id}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Jumlah:</span>
                <span className="font-bold">
                  Rp {paymentResponse.payment.amount.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Status:</span>
                <Badge className="bg-green-100 text-green-800">✅ Berhasil</Badge>
              </div>
              <div className="flex justify-between">
                <span>Waktu:</span>
                <span>{new Date().toLocaleString('id-ID')}</span>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <h3 className="font-semibold text-gray-800">🎯 Langkah Selanjutnya:</h3>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>• ✅ Notifikasi WhatsApp telah dikirim (simulasi)</li>
            <li>• 🔑 Silakan login ke dashboard untuk mengunduh kwitansi</li>
            <li>• 🎓 Sertifikat keanggotaan tersedia di dashboard</li>
            <li>• 📧 Email konfirmasi akan dikirim dalam 24 jam</li>
          </ul>
        </div>

        <Alert className="bg-blue-50 border-blue-200">
          <AlertDescription>
            📱 <strong>Notifikasi WhatsApp:</strong> Pesan konfirmasi telah dikirim ke nomor yang terdaftar. 
            Jika tidak menerima, silakan hubungi admin.
          </AlertDescription>
        </Alert>

        <div className="text-center pt-4">
          <Button 
            onClick={onComplete}
            className="bg-green-600 hover:bg-green-700 text-lg px-8 py-3"
          >
            🏠 Kembali ke Dashboard
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  const renderFailedStep = () => (
    <Card className="shadow-lg border-red-200">
      <CardHeader className="text-center">
        <div className="text-6xl mb-4">😞</div>
        <CardTitle className="text-2xl text-red-700">
          Pembayaran Gagal
        </CardTitle>
        <CardDescription>
          Terjadi kesalahan dalam proses pembayaran
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>
              <strong>Error:</strong> {error}
            </AlertDescription>
          </Alert>
        )}

        <div className="bg-red-50 p-6 rounded-lg">
          <h3 className="text-lg font-semibold text-red-800 mb-4">❌ Informasi Kegagalan</h3>
          <div className="text-sm text-red-700 space-y-2">
            <p>Pembayaran tidak dapat diproses karena:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Koneksi terputus dengan server pembayaran</li>
              <li>Batas waktu pembayaran telah habis</li>
              <li>Terjadi kesalahan teknis</li>
            </ul>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="font-semibold text-gray-800">🔧 Solusi:</h3>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>• 🔄 Coba lakukan pembayaran ulang</li>
            <li>• 📞 Hubungi customer service jika masalah berlanjut</li>
            <li>• 💬 Contact admin melalui WhatsApp: +62 812-3456-7890</li>
          </ul>
        </div>

        <div className="flex space-x-3">
          <Button 
            onClick={() => {
              setCurrentStep('create');
              setError(null);
              setSimulationProgress(0);
            }}
            className="flex-1 bg-blue-600 hover:bg-blue-700"
          >
            🔄 Coba Lagi
          </Button>
          <Button 
            onClick={onComplete}
            variant="outline"
            className="flex-1"
          >
            🏠 Kembali
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-4">
            💳 Halaman Pembayaran APPTNU
          </h1>
          <div className="flex justify-center space-x-2">
            <Badge variant={currentStep === 'create' ? 'default' : 'outline'}>1. Konfirmasi</Badge>
            <Badge variant={currentStep === 'processing' ? 'default' : 'outline'}>2. Proses</Badge>
            <Badge variant={['success', 'failed'].includes(currentStep) ? 'default' : 'outline'}>3. Selesai</Badge>
          </div>
        </div>

        {currentStep === 'create' && renderCreateStep()}
        {currentStep === 'processing' && renderProcessingStep()}
        {currentStep === 'success' && renderSuccessStep()}
        {currentStep === 'failed' && renderFailedStep()}

        {/* Footer Info */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>🔒 Pembayaran dilindungi dengan enkripsi SSL</p>
          <p>🏦 Powered by Midtrans Payment Gateway (Simulasi)</p>
        </div>
      </div>
    </div>
  );
}