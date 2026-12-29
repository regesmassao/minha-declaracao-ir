import { AppProvider, useApp } from '@/context/AppContext';
import { AppShell } from '@/components/AppShell';
import { AjustesTab } from '@/components/tabs/AjustesTab';
import { CarteiraTab } from '@/components/tabs/CarteiraTab';
import { DeclaracaoTab } from '@/components/tabs/DeclaracaoTab';
import { OperacoesTab } from '@/components/tabs/OperacoesTab';
import { ProventosTab } from '@/components/tabs/ProventosTab';

function AppRoutes() {
  const { tab } = useApp();
  switch (tab) {
    case 'operacoes':
      return <OperacoesTab />;
    case 'proventos':
      return <ProventosTab />;
    case 'declaracao':
      return <DeclaracaoTab />;
    case 'ajustes':
      return <AjustesTab />;
    case 'carteira':
    default:
      return <CarteiraTab />;
  }
}

export function App() {
  return (
    <AppProvider>
      <AppShell>
        <AppRoutes />
      </AppShell>
    </AppProvider>
  );
}

export default App;
