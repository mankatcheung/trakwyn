import { createFileRoute, redirect } from '@tanstack/react-router';
import { checkSessionGate } from '#/features/auth/graphql/sessionGate';

export const Route = createFileRoute('/_authenticated/admin')({
  beforeLoad: async () => {
    const gate = await checkSessionGate();
    if (gate.role !== 'admin') {
      throw redirect({ to: '/dashboard' });
    }
  },
});
