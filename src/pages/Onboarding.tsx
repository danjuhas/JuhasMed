import { useState } from 'react';
import { CheckCircle2, Stethoscope } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card } from '../components/ui';
import { usePreferences } from '../contexts/PreferencesContext';
import { useInventory } from '../hooks/useInventory';
import { buildDefaultCategories } from '../data/demoSeed';

export function Onboarding() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { language } = usePreferences();
  const { seedDefaultCategories } = useInventory(language);
  const [seeding, setSeeding] = useState(false);

  const previewCategories = buildDefaultCategories('preview', language);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedDefaultCategories(language);
      navigate('/');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-900 px-4 py-8">
      <Card heroColor="sky" className="w-full max-w-lg space-y-6" padding="lg">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-slate-950 shadow-lg">
            <Stethoscope className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-100">{t('onboarding.title')}</h1>
          <p className="mt-1.5 text-xs text-slate-300">{t('onboarding.subtitle')}</p>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          {previewCategories.map((cat) => (
            <Badge key={cat.id} color={cat.color} className="py-1">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {cat.name}
            </Badge>
          ))}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Button
            variant="emerald"
            className="flex-1"
            isLoading={seeding}
            onClick={() => void handleSeed()}
          >
            {t('onboarding.seedButton')}
          </Button>
          <Button variant="secondary" onClick={() => navigate('/')}>
            {t('onboarding.skipButton')}
          </Button>
        </div>
      </Card>
    </div>
  );
}
