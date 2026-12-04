import { APP_NAME } from '@/constants/app';

export function StructuredData() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://tainguyen247.io.vn';

  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: APP_NAME,
    alternateName: ['Tài Nguyên 247', 'Shop Tài Khoản 247', 'Tài Khoản Shopee TikTok Gmail'],
    url: baseUrl,
    logo: `${baseUrl}/logo.png`,
    description: 'Hệ thống cung cấp tài khoản số chất lượng cao: Shopee, TikTok, Gmail, Hotmail. Tự động 24/7, bảo hành uy tín.',
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'Customer Support',
      email: 'support@tainguyen247.io.vn',
      availableLanguage: ['vi'],
      hoursAvailable: 'Mo-Su 00:00-23:59',
    },
    areaServed: 'VN',
  };

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    url: baseUrl,
    name: `${APP_NAME} - Hệ Thống Tài Nguyên Số Tự Động 24/7`,
    description: 'Dịch vụ cung cấp tài khoản Shopee, TikTok, Gmail, Hotmail chất lượng cao, giao ngay 24/7',
  };

  const safeJsonLd = (schema: unknown) =>
    JSON.stringify(schema).replace(/</g, '\\u003c');

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteSchema) }}
      />
    </>
  );
}
