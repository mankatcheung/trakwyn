import { createFileRoute } from '@tanstack/react-router';
import { skillZipResponse } from '#/lib/agentSkills';

/** `/skills/<slug>.zip`: a downloadable agent skill (JEF-733). */
export const Route = createFileRoute('/skills/$file')({
  server: {
    handlers: {
      GET: ({ params }) => skillZipResponse(params.file),
    },
  },
});
