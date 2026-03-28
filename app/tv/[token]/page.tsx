import { TvPanel } from "@/components/sebem/tv-panel";

interface PageProps {
  params: Promise<{ token: string }>;
}

export default async function TvPublicPage({ params }: PageProps) {
  const { token } = await params;
  return <TvPanel token={decodeURIComponent(token)} />;
}
