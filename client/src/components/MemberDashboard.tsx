import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { trpc } from '@/utils/trpc';
// Using type-only import for better TypeScript compliance
import type { User, Member, Payment } from '../../../server/src/schema';

interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  member: Member | null;
  token: string | null;
}

interface MemberDashboardProps {
  authState: AuthState;
  onRenewalRequest: (member_id: number) => void;
}

export function MemberDashboard({ authState, onRenewalRequest }: MemberDashboardProps) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const member = authState.member;

  const loadPayments = useCallback(async () => {
    if (!member) return;
    
    setIsLoading(true);
    try {
      const result = await trpc.getPaymentsByMember.query({ member_id: member.id });
      setPayments(result);
    } catch (error) {
      console.error('Failed to load payments:', error);
      setError('Gagal memuat data pembayaran');
    } finally {
      setIsLoading(false);
    }
  }, [member]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-green-100 text-green-800">✅ Aktif</Badge>;
      case 'expired':
        return <Badge variant="destructive">⏰ Kedaluwarsa</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-800">⏳ Menunggu</Badge>;
      case 'suspended':
        return <Badge variant="destructive">🚫 Ditangguhkan</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getPaymentStatusBadge = (status: string) => {
    switch (status) {
      case 'success':
        return <Badge className="bg-green-100 text-green-800">✅ Berhasil</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-800">⏳ Menunggu</Badge>;
      case 'expired':
        return <Badge variant="destructive">⏰ Kedaluwarsa</Badge>;
      case 'failed':
        return <Badge variant="destructive">❌ Gagal</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const handleRenewal = () => {
    if (member) {
      onRenewalRequest(member.id);
    }
  };

  const handleDownloadReceipt = (paymentId: number) => {
    // Simulate PDF download
    alert(`🧾 Mengunduh kwitansi pembayaran #${paymentId}...\n\nFitur download PDF akan segera tersedia.`);
  };

  const handleDownloadCertificate = () => {
    // Simulate certificate generation and download
    alert(`🎓 Mengunduh sertifikat keanggotaan...\n\nFitur download sertifikat dengan QR Code akan segera tersedia.`);
  };

  if (!member) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Alert variant="destructive">
          <AlertDescription>
            Data anggota tidak ditemukan. Silakan login ulang.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-800 mb-2">
                👤 Dashboard Anggota
              </h1>
              <p className="text-lg text-gray-600">
                Selamat datang, {member.university_name}
              </p>
            </div>
            <div className="mt-4 md:mt-0">
              {getStatusBadge(member.membership_status)}
            </div>
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">🏠 Ringkasan</TabsTrigger>
            <TabsTrigger value="payments">💳 Pembayaran</TabsTrigger>
            <TabsTrigger value="profile">👤 Profil</TabsTrigger>
            <TabsTrigger value="certificates">🎓 Sertifikat</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              {/* Membership Status */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>📋</span>
                    <span>Status Keanggotaan</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span>Status:</span>
                      {getStatusBadge(member.membership_status)}
                    </div>
                    {member.membership_start_date && (
                      <div className="flex justify-between items-center">
                        <span>Mulai:</span>
                        <span>{member.membership_start_date.toLocaleDateString('id-ID')}</span>
                      </div>
                    )}
                    {member.membership_end_date && (
                      <div className="flex justify-between items-center">
                        <span>Berakhir:</span>
                        <span>{member.membership_end_date.toLocaleDateString('id-ID')}</span>
                      </div>
                    )}
                  </div>
                  
                  {member.membership_status !== 'active' && (
                    <div className="mt-4 pt-4 border-t">
                      <Button 
                        onClick={handleRenewal}
                        className="w-full bg-blue-600 hover:bg-blue-700"
                      >
                        🔄 Perpanjang Keanggotaan
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Quick Actions */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <span>⚡</span>
                    <span>Aksi Cepat</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Button 
                    onClick={handleDownloadCertificate}
                    variant="outline"
                    className="w-full justify-start"
                    disabled={member.membership_status !== 'active'}
                  >
                    🎓 Unduh Sertifikat Keanggotaan
                  </Button>
                  
                  <Button 
                    onClick={() => handleDownloadReceipt(payments[0]?.id || 0)}
                    variant="outline"
                    className="w-full justify-start"
                    disabled={!payments.some(p => p.status === 'success')}
                  >
                    🧾 Unduh Kwitansi Terakhir
                  </Button>
                  
                  <Button 
                    onClick={handleRenewal}
                    variant="outline"
                    className="w-full justify-start"
                  >
                    💳 Perpanjang Keanggotaan
                  </Button>
                </CardContent>
              </Card>
            </div>

            {/* Recent Payments */}
            <Card>
              <CardHeader>
                <CardTitle>💰 Pembayaran Terbaru</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <p className="text-gray-500">Memuat data...</p>
                ) : payments.length === 0 ? (
                  <p className="text-gray-500">Belum ada data pembayaran</p>
                ) : (
                  <div className="space-y-3">
                    {payments.slice(0, 3).map((payment: Payment) => (
                      <div key={payment.id} className="flex justify-between items-center p-3 border rounded-lg">
                        <div>
                          <div className="font-medium">
                            {payment.payment_type === 'registration' ? '📝 Pendaftaran' : '🔄 Perpanjangan'}
                          </div>
                          <div className="text-sm text-gray-500">
                            {payment.created_at.toLocaleDateString('id-ID')}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-medium">
                            Rp {payment.amount.toLocaleString('id-ID')}
                          </div>
                          <div>
                            {getPaymentStatusBadge(payment.status)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Payments Tab */}
          <TabsContent value="payments" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>💳 Riwayat Pembayaran</CardTitle>
                <CardDescription>
                  Semua transaksi pembayaran pendaftaran dan perpanjangan
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <p className="text-gray-500">Memuat data...</p>
                ) : payments.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500 mb-4">Belum ada riwayat pembayaran</p>
                    <Button onClick={handleRenewal} className="bg-blue-600 hover:bg-blue-700">
                      💳 Buat Pembayaran Baru
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {payments.map((payment: Payment) => (
                      <Card key={payment.id} className="border-l-4 border-l-blue-200">
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-medium">
                                {payment.payment_type === 'registration' ? '📝 Pendaftaran Anggota' : '🔄 Perpanjangan Keanggotaan'}
                              </h4>
                              <p className="text-sm text-gray-500 mt-1">
                                Order ID: {payment.midtrans_order_id || `PAY-${payment.id}`}
                              </p>
                              <p className="text-sm text-gray-500">
                                Dibuat: {payment.created_at.toLocaleDateString('id-ID')}
                              </p>
                              {payment.paid_at && (
                                <p className="text-sm text-gray-500">
                                  Dibayar: {payment.paid_at.toLocaleDateString('id-ID')}
                                </p>
                              )}
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-lg">
                                Rp {payment.amount.toLocaleString('id-ID')}
                              </p>
                              <div className="mt-1">
                                {getPaymentStatusBadge(payment.status)}
                              </div>
                              {payment.status === 'success' && (
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  onClick={() => handleDownloadReceipt(payment.id)}
                                  className="mt-2"
                                >
                                  📄 Unduh Kwitansi
                                </Button>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Profile Tab */}
          <TabsContent value="profile" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>🏛️ Profil Institusi</CardTitle>
                <CardDescription>
                  Informasi lengkap perpustakaan dan perguruan tinggi
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-semibold text-gray-800 mb-2">Informasi Dasar</h4>
                    <div className="space-y-2 text-sm">
                      <div>
                        <span className="font-medium">Nama Perguruan Tinggi:</span>
                        <br />
                        {member.university_name}
                      </div>
                      <div>
                        <span className="font-medium">Alamat:</span>
                        <br />
                        {member.institution_address}
                      </div>
                      <div>
                        <span className="font-medium">Provinsi:</span>
                        <br />
                        {member.province}
                      </div>
                      <div>
                        <span className="font-medium">Status Akreditasi:</span>
                        <br />
                        <Badge variant="outline">{member.accreditation_status}</Badge>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold text-gray-800 mb-2">Kontak</h4>
                    <div className="space-y-2 text-sm">
                      <div>
                        <span className="font-medium">Email Institusi:</span>
                        <br />
                        {member.institution_email}
                      </div>
                      <div>
                        <span className="font-medium">Email Perpustakaan:</span>
                        <br />
                        {member.library_email}
                      </div>
                      <div>
                        <span className="font-medium">Kepala Perpustakaan:</span>
                        <br />
                        {member.library_head_name} ({member.library_head_phone})
                      </div>
                      <div>
                        <span className="font-medium">PIC:</span>
                        <br />
                        {member.pic_name} ({member.pic_phone})
                      </div>
                    </div>
                  </div>
                </div>

                <Separator />

                <div>
                  <h4 className="font-semibold text-gray-800 mb-2">Informasi Digital</h4>
                  <div className="grid md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="font-medium">Website Perpustakaan:</span>
                      <br />
                      {member.library_website_url ? (
                        <a href={member.library_website_url} target="_blank" rel="noopener noreferrer" 
                           className="text-blue-600 hover:underline">
                          {member.library_website_url}
                        </a>
                      ) : 'Tidak ada'}
                    </div>
                    <div>
                      <span className="font-medium">URL OPAC:</span>
                      <br />
                      {member.opac_url ? (
                        <a href={member.opac_url} target="_blank" rel="noopener noreferrer" 
                           className="text-blue-600 hover:underline">
                          {member.opac_url}
                        </a>
                      ) : 'Tidak ada'}
                    </div>
                    <div>
                      <span className="font-medium">URL Repository:</span>
                      <br />
                      {member.repository_url ? (
                        <a href={member.repository_url} target="_blank" rel="noopener noreferrer" 
                           className="text-blue-600 hover:underline">
                          {member.repository_url}
                        </a>
                      ) : 'Tidak ada'}
                    </div>
                    <div>
                      <span className="font-medium">Terhubung OneSearch:</span>
                      <br />
                      {member.is_connected_to_onesearch ? '✅ Ya' : '❌ Tidak'}
                    </div>
                  </div>
                </div>

                <Separator />

                <div>
                  <span className="font-medium">Jumlah Koleksi Buku:</span>
                  <br />
                  <Badge variant="outline" className="text-lg px-3 py-1 mt-1">
                    📚 {member.book_collection_count.toLocaleString('id-ID')} eksemplar
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Certificates Tab */}
          <TabsContent value="certificates" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>🎓 Sertifikat Keanggotaan</CardTitle>
                <CardDescription>
                  Unduh sertifikat resmi keanggotaan APPTNU
                </CardDescription>
              </CardHeader>
              <CardContent>
                {member.membership_status === 'active' ? (
                  <div className="text-center py-8">
                    <div className="mb-6">
                      <div className="text-6xl mb-4">🏆</div>
                      <h3 className="text-xl font-semibold text-gray-800 mb-2">
                        Sertifikat Keanggotaan Tersedia
                      </h3>
                      <p className="text-gray-600">
                        Sertifikat resmi dengan QR Code untuk validasi
                      </p>
                    </div>
                    
                    <Button 
                      onClick={handleDownloadCertificate}
                      className="bg-green-600 hover:bg-green-700 text-lg px-8 py-3"
                    >
                      📥 Unduh Sertifikat PDF
                    </Button>
                    
                    <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                      <h4 className="font-semibold text-blue-800 mb-2">Tentang Sertifikat:</h4>
                      <ul className="text-sm text-blue-700 space-y-1">
                        <li>• Sertifikat dilengkapi dengan QR Code untuk validasi</li>
                        <li>• Berlaku selama masa keanggotaan aktif</li>
                        <li>• Dapat digunakan untuk keperluan akreditasi</li>
                      </ul>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="text-6xl mb-4">⏳</div>
                    <h3 className="text-xl font-semibold text-gray-800 mb-2">
                      Sertifikat Belum Tersedia
                    </h3>
                    <p className="text-gray-600 mb-6">
                      Sertifikat akan tersedia setelah status keanggotaan aktif
                    </p>
                    
                    {member.membership_status === 'pending' && (
                      <Alert className="bg-yellow-50 border-yellow-200">
                        <AlertDescription>
                          Keanggotaan Anda sedang dalam proses. Sertifikat akan tersedia setelah pembayaran berhasil.
                        </AlertDescription>
                      </Alert>
                    )}
                    
                    {member.membership_status === 'expired' && (
                      <div>
                        <Alert variant="destructive" className="mb-4">
                          <AlertDescription>
                            Keanggotaan Anda telah kedaluwarsa. Silakan perpanjang untuk mendapatkan sertifikat baru.
                          </AlertDescription>
                        </Alert>
                        <Button 
                          onClick={handleRenewal}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          🔄 Perpanjang Keanggotaan
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}