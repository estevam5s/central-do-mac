import './globals.css';
import Nav from '@/components/Nav';
import { ProvedorConexao } from '@/components/Conexao';
import { ProvedorAvisos } from '@/components/Avisos';
import AvisoVersao from '@/components/AvisoVersao';
import RegistrarSW from '@/components/RegistrarSW';

export const metadata = {
  title: 'Central do Mac',
  description: 'Painel de inspeção, limpeza e controle do seu Mac. A interface pode vir da nuvem, os dados vêm sempre da sua maquina.',
  manifest: '/manifest.webmanifest',
  applicationName: 'Central do Mac',
  appleWebApp: { capable: true, title: 'Central do Mac', statusBarStyle: 'black-translucent' },
  icons: {
    icon: [{ url: '/icone-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
};

export const viewport = {
  themeColor: '#0c0d10',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>
        <RegistrarSW />
        <ProvedorAvisos>
          <ProvedorConexao>
            <div className="app">
              <Nav />
              <main className="main">
                <AvisoVersao />
                {children}
              </main>
            </div>
          </ProvedorConexao>
        </ProvedorAvisos>
      </body>
    </html>
  );
}
