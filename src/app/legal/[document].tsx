import { Redirect, useLocalSearchParams } from 'expo-router';
import { z } from 'zod';

import { LegalScreen } from '@/features/legal/LegalScreen';

const documentSchema = z.enum(['terms', 'privacy', 'location']);

export default function LegalRoute() {
  const documentId = documentSchema.safeParse(useLocalSearchParams().document).data;
  return documentId ? <LegalScreen documentId={documentId} /> : <Redirect href="/" />;
}
