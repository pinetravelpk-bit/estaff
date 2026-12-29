import { Home } from '@/components/home';
import { getDictionary } from '@/lib/i18n';

export default function UrduHomePage() {
  return <Home t={getDictionary('ur')} />;
}
