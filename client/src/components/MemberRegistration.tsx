import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { trpc } from '@/utils/trpc';
// Using type-only import for better TypeScript compliance
import type { MemberRegistrationInput, AccreditationStatus } from '../../../server/src/schema';

interface MemberRegistrationProps {
  onSuccess: (member_id: number) => void;
}

export function MemberRegistration({ onSuccess }: MemberRegistrationProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<MemberRegistrationInput>({
    university_name: '',
    library_head_name: '',
    library_head_phone: '',
    pic_name: '',
    pic_phone: '',
    institution_address: '',
    province: '',
    institution_email: '',
    library_email: '',
    library_website_url: null,
    opac_url: null,
    repository_url: null,
    is_connected_to_onesearch: false,
    book_collection_count: 0,
    accreditation_status: 'unaccredited',
    user_password: ''
  });

  const indonesianProvinces = [
    'Aceh', 'Sumatera Utara', 'Sumatera Selatan', 'Sumatera Barat', 'Bengkulu',
    'Riau', 'Kepulauan Riau', 'Jambi', 'Lampung', 'Bangka Belitung',
    'Kalimantan Barat', 'Kalimantan Timur', 'Kalimantan Selatan', 'Kalimantan Tengah', 'Kalimantan Utara',
    'Banten', 'DKI Jakarta', 'Jawa Barat', 'Jawa Tengah', 'DI Yogyakarta', 'Jawa Timur',
    'Bali', 'Nusa Tenggara Timur', 'Nusa Tenggara Barat',
    'Gorontalo', 'Sulawesi Barat', 'Sulawesi Tengah', 'Sulawesi Utara', 'Sulawesi Tenggara', 'Sulawesi Selatan',
    'Maluku Utara', 'Maluku', 'Papua Barat', 'Papua', 'Papua Tengah', 'Papua Pegunungan', 'Papua Selatan', 'Papua Barat Daya'
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const response = await trpc.register.mutate(formData);
      if (response.member) {
        onSuccess(response.member.id);
      } else {
        throw new Error('Member data not returned from registration');
      }
    } catch (error) {
      console.error('Registration failed:', error);
      setError(error instanceof Error ? error.message : 'Terjadi kesalahan saat pendaftaran. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  const updateFormData = <K extends keyof MemberRegistrationInput>(
    field: K,
    value: MemberRegistrationInput[K]
  ) => {
    setFormData((prev: MemberRegistrationInput) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-4">
            📋 Pendaftaran Anggota Baru APPTNU
          </h1>
          <p className="text-gray-600 mb-4">
            Silakan lengkapi formulir berikut untuk mendaftarkan perpustakaan perguruan tinggi Anda
          </p>
          <Badge variant="secondary" className="bg-blue-100 text-blue-800 text-lg px-4 py-2">
            💰 Biaya Pendaftaran: Rp 200.000
          </Badge>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="text-xl text-green-700">Informasi Institusi</CardTitle>
            <CardDescription>
              Data lengkap perpustakaan dan perguruan tinggi
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Informasi Dasar Institusi */}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="university_name">Nama Perguruan Tinggi *</Label>
                  <Input
                    id="university_name"
                    value={formData.university_name}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      updateFormData('university_name', e.target.value)
                    }
                    placeholder="Contoh: Universitas Islam Negeri Sunan Kalijaga"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="province">Provinsi *</Label>
                  <Select value={formData.province || ''} onValueChange={(value) => updateFormData('province', value)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih Provinsi" />
                    </SelectTrigger>
                    <SelectContent>
                      {indonesianProvinces.map((province) => (
                        <SelectItem key={province} value={province}>
                          {province}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="institution_address">Alamat Lengkap Institusi *</Label>
                <Input
                  id="institution_address"
                  value={formData.institution_address}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateFormData('institution_address', e.target.value)
                  }
                  placeholder="Alamat lengkap kampus dengan kode pos"
                  required
                />
              </div>

              <Separator />

              {/* Informasi Kepala Perpustakaan */}
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-4">👤 Informasi Kepala Perpustakaan</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="library_head_name">Nama Kepala Perpustakaan *</Label>
                    <Input
                      id="library_head_name"
                      value={formData.library_head_name}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateFormData('library_head_name', e.target.value)
                      }
                      placeholder="Nama lengkap kepala perpustakaan"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="library_head_phone">No. HP/WhatsApp Kepala Perpustakaan *</Label>
                    <Input
                      id="library_head_phone"
                      value={formData.library_head_phone}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateFormData('library_head_phone', e.target.value)
                      }
                      placeholder="08xxxxxxxxxx"
                      required
                    />
                  </div>
                </div>
              </div>

              <Separator />

              {/* Informasi PIC */}
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-4">👥 Informasi PIC (Penanggung Jawab)</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="pic_name">Nama PIC *</Label>
                    <Input
                      id="pic_name"
                      value={formData.pic_name}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateFormData('pic_name', e.target.value)
                      }
                      placeholder="Nama penanggung jawab"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="pic_phone">No. HP/WhatsApp PIC *</Label>
                    <Input
                      id="pic_phone"
                      value={formData.pic_phone}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateFormData('pic_phone', e.target.value)
                      }
                      placeholder="08xxxxxxxxxx"
                      required
                    />
                  </div>
                </div>
              </div>

              <Separator />

              {/* Informasi Kontak */}
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-4">📧 Informasi Kontak</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="institution_email">Email Institusi *</Label>
                    <Input
                      id="institution_email"
                      type="email"
                      value={formData.institution_email}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateFormData('institution_email', e.target.value)
                      }
                      placeholder="admin@universitas.ac.id"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="library_email">Email Perpustakaan *</Label>
                    <Input
                      id="library_email"
                      type="email"
                      value={formData.library_email}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateFormData('library_email', e.target.value)
                      }
                      placeholder="perpus@universitas.ac.id"
                      required
                    />
                  </div>
                </div>
              </div>

              <Separator />

              {/* Informasi Digital */}
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-4">🌐 Informasi Digital</h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="library_website_url">URL Website Perpustakaan</Label>
                    <Input
                      id="library_website_url"
                      type="url"
                      value={formData.library_website_url || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateFormData('library_website_url', e.target.value || null)
                      }
                      placeholder="https://perpus.universitas.ac.id"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="opac_url">URL Otomasi/OPAC/Digital Library</Label>
                    <Input
                      id="opac_url"
                      type="url"
                      value={formData.opac_url || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateFormData('opac_url', e.target.value || null)
                      }
                      placeholder="https://opac.universitas.ac.id"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="repository_url">URL Repository</Label>
                    <Input
                      id="repository_url"
                      type="url"
                      value={formData.repository_url || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateFormData('repository_url', e.target.value || null)
                      }
                      placeholder="https://repository.universitas.ac.id"
                    />
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="is_connected_to_onesearch"
                      checked={formData.is_connected_to_onesearch}
                      onCheckedChange={(checked: boolean) =>
                        updateFormData('is_connected_to_onesearch', checked)
                      }
                    />
                    <Label htmlFor="is_connected_to_onesearch">
                      Repository sudah terhubung ke Indonesia OneSearch
                    </Label>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Informasi Koleksi & Akreditasi */}
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-4">📚 Informasi Koleksi & Akreditasi</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="book_collection_count">Jumlah Koleksi Buku (Eksemplar) *</Label>
                    <Input
                      id="book_collection_count"
                      type="number"
                      min="0"
                      value={formData.book_collection_count}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateFormData('book_collection_count', parseInt(e.target.value) || 0)
                      }
                      placeholder="Contoh: 25000"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="accreditation_status">Status Akreditasi *</Label>
                    <Select 
                      value={formData.accreditation_status || ''} 
                      onValueChange={(value: AccreditationStatus) => updateFormData('accreditation_status', value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih Status Akreditasi" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A">A (Unggul)</SelectItem>
                        <SelectItem value="B">B (Baik Sekali)</SelectItem>
                        <SelectItem value="C">C (Baik)</SelectItem>
                        <SelectItem value="unaccredited">Belum Terakreditasi</SelectItem>
                        <SelectItem value="in_process">Sedang Proses</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Password untuk Akun */}
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-4">🔐 Akun Login</h3>
                <div className="space-y-2">
                  <Label htmlFor="user_password">Password untuk Akun *</Label>
                  <Input
                    id="user_password"
                    type="password"
                    value={formData.user_password}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      updateFormData('user_password', e.target.value)
                    }
                    placeholder="Minimum 6 karakter"
                    minLength={6}
                    required
                  />
                  <p className="text-sm text-gray-500">
                    Password ini akan digunakan untuk login dengan email institusi yang sudah diisi di atas.
                  </p>
                </div>
              </div>

              <Separator />

              {/* Submit Button */}
              <div className="text-center pt-6">
                <Button 
                  type="submit" 
                  disabled={isLoading}
                  className="w-full md:w-auto px-8 py-3 bg-green-600 hover:bg-green-700 text-lg"
                >
                  {isLoading ? (
                    <>⏳ Memproses Pendaftaran...</>
                  ) : (
                    <>🚀 Daftar & Lanjut ke Pembayaran</>
                  )}
                </Button>
                
                <p className="text-sm text-gray-500 mt-4">
                  Setelah submit, Anda akan diarahkan ke halaman pembayaran Rp 200.000
                </p>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}