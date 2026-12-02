import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DesignFoundationPreview } from '../../components/marketing/DesignFoundationPreview';

export const metadata: Metadata = {
  title: 'Design Foundation Preview',
  robots: {
    index: false,
    follow: false,
  },
};

export default function DesignFoundationPage() {
  const previewEnabled =
    process.env.NODE_ENV !== 'production' || process.env.COVENANT_SHOW_DESIGN_PREVIEW === '1';

  if (!previewEnabled) notFound();

  return <DesignFoundationPreview />;
}
