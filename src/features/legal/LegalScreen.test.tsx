import { render, screen } from '@testing-library/react-native';

import { DOCUMENTS } from './documents';
import { LegalScreen } from './LegalScreen';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

test.each(['terms', 'privacy', 'location'] as const)('%s 문서의 모든 항목을 보여준다', async (documentId) => {
  await render(<LegalScreen documentId={documentId} />);
  const { title, sections } = DOCUMENTS[documentId];
  for (const name of [title, ...sections.map(({ heading }) => heading)]) expect(screen.getByRole('header', { name })).toBeOnTheScreen();
});
