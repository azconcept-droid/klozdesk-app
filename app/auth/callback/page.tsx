import { OAuthCallbackClient } from './callback-client';

export default async function OAuthCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; provider?: string; error?: string }>;
}) {
  const params = await searchParams;
  return (
    <OAuthCallbackClient
      code={params.code || ''}
      provider={params.provider || ''}
      error={params.error || ''}
    />
  );
}
