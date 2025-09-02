import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { trpc } from '@/utils/trpc';
// Using type-only import for better TypeScript compliance
import type { LoginInput, AuthResponse } from '../../../server/src/schema';

interface LoginFormProps {
  onSuccess: (authResponse: AuthResponse) => void;
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<LoginInput>({
    email: '',
    password: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const response = await trpc.login.mutate(formData);
      onSuccess(response);
    } catch (error) {
      console.error('Login failed:', error);
      setError(error instanceof Error ? error.message : 'Email atau password tidak valid. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  const updateFormData = <K extends keyof LoginInput>(
    field: K,
    value: LoginInput[K]
  ) => {
    setFormData((prev: LoginInput) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-4">
            🔑 Masuk ke Akun APPTNU
          </h1>
          <p className="text-gray-600">
            Silakan masuk untuk mengakses dashboard anggota atau admin
          </p>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Card className="shadow-lg">
          <CardHeader className="text-center">
            <CardTitle className="text-xl text-blue-700">Login</CardTitle>
            <CardDescription>
              Masukkan email dan password Anda
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateFormData('email', e.target.value)
                  }
                  placeholder="email@institusi.ac.id"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={formData.password}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    updateFormData('password', e.target.value)
                  }
                  placeholder="Password Anda"
                  required
                />
              </div>

              <Button 
                type="submit" 
                disabled={isLoading}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                {isLoading ? '⏳ Memproses...' : '🔐 Masuk'}
              </Button>
            </form>

            <Separator className="my-6" />

            <div className="text-center space-y-2">
              <p className="text-sm text-gray-600">
                Belum punya akun?
              </p>
              <div className="space-y-1 text-xs text-gray-500">
                <p>• Anggota baru: Daftar melalui form pendaftaran</p>
                <p>• Admin: Hubungi super admin untuk dibuatkan akun</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="mt-8">
          <Card className="border-yellow-200 bg-yellow-50">
            <CardContent className="p-4">
              <h4 className="font-semibold text-gray-800 mb-2">
                📝 Catatan Login:
              </h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• <strong>Anggota:</strong> Gunakan email institusi yang didaftarkan</li>
                <li>• <strong>Admin:</strong> Gunakan akun yang diberikan oleh super admin</li>
                <li>• <strong>Password:</strong> Yang diatur saat pendaftaran atau diberikan admin</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}