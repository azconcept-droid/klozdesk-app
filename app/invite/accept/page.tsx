import { InviteAcceptClient } from './invite-accept-client';

export const metadata = {
  title: 'Accept invitation · Klozdesk',
};

export default async function InviteAcceptPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  return <InviteAcceptClient token={params.token || ''} />;
}
