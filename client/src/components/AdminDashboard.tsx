import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { trpc } from '@/utils/trpc';
// Using type-only import for better TypeScript compliance
import type { User, Member, Payment } from '../../../server/src/schema';

interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  member: Member | null;
  token: string | null;
}

interface AdminDashboardProps {
  authState: AuthState;
}

interface DashboardStats {
  totalMembers: number;
  activeMembers: number;
  pendingPayments: number;
  totalRevenue: number;
  newRegistrationsThisMonth: number;
  renewalsThisMonth: number;
}

export function AdminDashboard({ authState }: AdminDashboardProps) {
  const [members, setMembers] = useState<Member[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [paymentFilter, setPaymentFilter] = useState<string>('all');

  const user = authState.user;
  const isSuperAdmin = user?.role === 'super_admin';

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Load all data in parallel
      const [membersResult, paymentsResult, statsResult] = await Promise.all([
        trpc.getAllMembers.query(),
        trpc.getAllPayments.query(),
        trpc.getDashboardStats.query()
      ]);

      setMembers(membersResult);
      setPayments(paymentsResult);
      setStats(statsResult as DashboardStats);
    } catch (error) {
      console.error('Failed to load admin data:', error);
      setError('Gagal memuat data dashboard');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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

  const handleDeleteMember = async (memberId: number) => {
    if (!isSuperAdmin) {
      alert('Hanya Super Admin yang dapat menghapus anggota');
      return;
    }

    if (!confirm('Apakah Anda yakin ingin menghapus anggota ini?')) {
      return;
    }

    try {
      await trpc.deleteMember.mutate({ id: memberId });
      setMembers((prev: Member[]) => prev.filter(m => m.id !== memberId));
      alert('Anggota berhasil dihapus');
    } catch (error) {
      console.error('Delete failed:', error);
      alert('Gagal menghapus anggota: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  const handleExportData = async () => {
    try {
      const exportData = await trpc.exportMembersData.query();
      alert(`📊 Export data berhasil!\n\nTotal: ${exportData.totalRecords} anggota\nFile: ${exportData.filename}\n\nFitur download PDF akan segera tersedia.`);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Gagal mengekspor data: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  const handleGenerateCertificate = async (memberId: number) => {
    try {
      await trpc.generateCertificate.mutate({ id: memberId });
      alert('🎓 Sertifikat berhasil digenerate ulang!');
    } catch (error) {
      console.error('Certificate generation failed:', error);
      alert('Gagal mengenerate sertifikat: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  const filteredPayments = payments.filter((payment: Payment) => {
    if (paymentFilter === 'all') return true;
    return payment.status === paymentFilter;
  });

  if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Alert variant="destructive">
          <AlertDescription>
            Akses ditolak. Anda tidak memiliki izin untuk mengakses halaman admin.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-800 mb-2">
                {isSuperAdmin ? '👑 Dashboard Super Admin' : '🛡️ Dashboard Admin'}
              </h1>
              <p className="text-lg text-gray-600">
                Panel pengelolaan sistem APPTNU
              </p>
            </div>
            <div className="mt-4 md:mt-0 space-x-2">
              <Button onClick={handleExportData} variant="outline">
                📊 Export Data
              </Button>
              <Button onClick={loadData} variant="outline" disabled={isLoading}>
                {isLoading ? '⏳ Memuat...' : '🔄 Refresh'}
              </Button>
            </div>
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-blue-600">{stats.totalMembers}</div>
                <div className="text-sm text-gray-600">Total Anggota</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-green-600">{stats.activeMembers}</div>
                <div className="text-sm text-gray-600">Anggota Aktif</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-yellow-600">{stats.pendingPayments}</div>
                <div className="text-sm text-gray-600">Pembayaran Menunggu</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-purple-600">
                  Rp {stats.totalRevenue.toLocaleString('id-ID')}
                </div>
                <div className="text-sm text-gray-600">Total Pendapatan</div>
              </CardContent>
            </Card>
          </div>
        )}

        <Tabs defaultValue="members" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="members">👥 Manajemen Anggota</TabsTrigger>
            <TabsTrigger value="payments">💳 Manajemen Pembayaran</TabsTrigger>
            <TabsTrigger value="system">⚙️ Sistem</TabsTrigger>
          </TabsList>

          {/* Members Tab */}
          <TabsContent value="members" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>👥 Daftar Anggota</CardTitle>
                <CardDescription>
                  Kelola data anggota perpustakaan
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <p className="text-center text-gray-500 py-8">Memuat data...</p>
                ) : members.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">Belum ada data anggota</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Perguruan Tinggi</TableHead>
                          <TableHead>Provinsi</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Akreditasi</TableHead>
                          <TableHead>Aksi</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {members.map((member: Member) => (
                          <TableRow key={member.id}>
                            <TableCell className="font-medium">
                              <div>
                                <div>{member.university_name}</div>
                                <div className="text-sm text-gray-500">
                                  PIC: {member.pic_name}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>{member.province}</TableCell>
                            <TableCell>{member.institution_email}</TableCell>
                            <TableCell>{getStatusBadge(member.membership_status)}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{member.accreditation_status}</Badge>
                            </TableCell>
                            <TableCell>
                              <div className="space-x-2">
                                <Dialog>
                                  <DialogTrigger asChild>
                                    <Button 
                                      size="sm" 
                                      variant="outline"
                                      onClick={() => setSelectedMember(member)}
                                    >
                                      👁️ Detail
                                    </Button>
                                  </DialogTrigger>
                                  <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                                    <DialogHeader>
                                      <DialogTitle>Detail Anggota</DialogTitle>
                                      <DialogDescription>
                                        Informasi lengkap {member.university_name}
                                      </DialogDescription>
                                    </DialogHeader>
                                    {selectedMember && (
                                      <div className="space-y-4">
                                        <div className="grid md:grid-cols-2 gap-4">
                                          <div>
                                            <Label>Perguruan Tinggi</Label>
                                            <p className="text-sm">{selectedMember.university_name}</p>
                                          </div>
                                          <div>
                                            <Label>Provinsi</Label>
                                            <p className="text-sm">{selectedMember.province}</p>
                                          </div>
                                          <div>
                                            <Label>Kepala Perpustakaan</Label>
                                            <p className="text-sm">
                                              {selectedMember.library_head_name}<br />
                                              {selectedMember.library_head_phone}
                                            </p>
                                          </div>
                                          <div>
                                            <Label>PIC</Label>
                                            <p className="text-sm">
                                              {selectedMember.pic_name}<br />
                                              {selectedMember.pic_phone}
                                            </p>
                                          </div>
                                        </div>
                                        <Separator />
                                        <div className="grid md:grid-cols-2 gap-4">
                                          <div>
                                            <Label>Email Institusi</Label>
                                            <p className="text-sm">{selectedMember.institution_email}</p>
                                          </div>
                                          <div>
                                            <Label>Email Perpustakaan</Label>
                                            <p className="text-sm">{selectedMember.library_email}</p>
                                          </div>
                                          <div>
                                            <Label>Koleksi Buku</Label>
                                            <p className="text-sm">
                                              {selectedMember.book_collection_count.toLocaleString('id-ID')} eksemplar
                                            </p>
                                          </div>
                                          <div>
                                            <Label>Status Akreditasi</Label>
                                            <p className="text-sm">
                                              <Badge variant="outline">{selectedMember.accreditation_status}</Badge>
                                            </p>
                                          </div>
                                        </div>
                                        <div className="flex space-x-2">
                                          <Button 
                                            size="sm" 
                                            onClick={() => handleGenerateCertificate(selectedMember.id)}
                                          >
                                            🎓 Generate Sertifikat
                                          </Button>
                                          {isSuperAdmin && (
                                            <Button 
                                              size="sm" 
                                              variant="destructive"
                                              onClick={() => handleDeleteMember(selectedMember.id)}
                                            >
                                              🗑️ Hapus
                                            </Button>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                  </DialogContent>
                                </Dialog>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Payments Tab */}
          <TabsContent value="payments" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>💳 Manajemen Pembayaran</CardTitle>
                <CardDescription>
                  Monitor dan kelola pembayaran anggota
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="mb-4">
                  <Label htmlFor="payment-filter">Filter Status</Label>
                  <Select value={paymentFilter} onValueChange={setPaymentFilter}>
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Status</SelectItem>
                      <SelectItem value="success">Berhasil</SelectItem>
                      <SelectItem value="pending">Menunggu</SelectItem>
                      <SelectItem value="expired">Kedaluwarsa</SelectItem>
                      <SelectItem value="failed">Gagal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {isLoading ? (
                  <p className="text-center text-gray-500 py-8">Memuat data...</p>
                ) : filteredPayments.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">Tidak ada pembayaran ditemukan</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Member ID</TableHead>
                          <TableHead>Tipe</TableHead>
                          <TableHead>Jumlah</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Tanggal</TableHead>
                          <TableHead>Order ID</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredPayments.map((payment: Payment) => (
                          <TableRow key={payment.id}>
                            <TableCell>#{payment.member_id}</TableCell>
                            <TableCell>
                              <Badge variant="outline">
                                {payment.payment_type === 'registration' ? '📝 Daftar' : '🔄 Perpanjang'}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-medium">
                              Rp {payment.amount.toLocaleString('id-ID')}
                            </TableCell>
                            <TableCell>{getPaymentStatusBadge(payment.status)}</TableCell>
                            <TableCell>
                              <div className="text-sm">
                                <div>Dibuat: {payment.created_at.toLocaleDateString('id-ID')}</div>
                                {payment.paid_at && (
                                  <div>Dibayar: {payment.paid_at.toLocaleDateString('id-ID')}</div>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm font-mono">
                              {payment.midtrans_order_id || `PAY-${payment.id}`}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* System Tab */}
          <TabsContent value="system" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>⚙️ Maintenance</CardTitle>
                  <CardDescription>
                    Operasi pemeliharaan sistem
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button 
                    onClick={async () => {
                      try {
                        await trpc.processExpiredPayments.mutate();
                        alert('✅ Proses pembayaran kedaluwarsa selesai');
                        loadData(); // Refresh data
                      } catch (error) {
                        alert('❌ Gagal: ' + (error instanceof Error ? error.message : 'Unknown error'));
                      }
                    }}
                    variant="outline" 
                    className="w-full justify-start"
                  >
                    🧹 Proses Pembayaran Kedaluwarsa
                  </Button>
                  
                  <Button 
                    onClick={handleExportData}
                    variant="outline" 
                    className="w-full justify-start"
                  >
                    📊 Export Data Anggota
                  </Button>

                  {isSuperAdmin && (
                    <Button 
                      variant="outline" 
                      className="w-full justify-start text-red-600"
                      onClick={() => alert('Fitur backup database akan segera tersedia')}
                    >
                      💾 Backup Database
                    </Button>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>📊 Statistik Sistem</CardTitle>
                  <CardDescription>
                    Ringkasan performa sistem
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {stats && (
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span>Pendaftaran Bulan Ini:</span>
                        <Badge className="bg-blue-100 text-blue-800">
                          {stats.newRegistrationsThisMonth}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span>Perpanjangan Bulan Ini:</span>
                        <Badge className="bg-green-100 text-green-800">
                          {stats.renewalsThisMonth}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span>Pembayaran Menunggu:</span>
                        <Badge className="bg-yellow-100 text-yellow-800">
                          {stats.pendingPayments}
                        </Badge>
                      </div>
                      <Separator />
                      <div className="flex justify-between font-semibold">
                        <span>Total Revenue:</span>
                        <span className="text-green-600">
                          Rp {stats.totalRevenue.toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {isSuperAdmin && (
              <Card>
                <CardHeader>
                  <CardTitle>👑 Super Admin Tools</CardTitle>
                  <CardDescription>
                    Fitur khusus untuk Super Admin
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Alert className="bg-red-50 border-red-200">
                    <AlertDescription>
                      <strong>Peringatan:</strong> Fitur-fitur ini hanya untuk Super Admin dan dapat mempengaruhi data sistem.
                    </AlertDescription>
                  </Alert>
                  
                  <div className="mt-4 space-y-2">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => alert('Fitur manajemen admin akan segera tersedia')}
                    >
                      👥 Kelola Admin
                    </Button>
                    
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => alert('Fitur konfigurasi sistem akan segera tersedia')}
                    >
                      ⚙️ Konfigurasi Sistem
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}