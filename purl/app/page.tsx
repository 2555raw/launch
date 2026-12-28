import { Hero } from '@/components/landing/Hero'
import { DepthSection } from '@/components/landing/DepthSection'
import { CirclesSection } from '@/components/landing/CirclesSection'
import { StocksSection } from '@/components/landing/StocksSection'
import { CanCannot } from '@/components/landing/CanCannot'
import { SITE_DESC, SITE_URL } from '@/lib/site'

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'PURL',
  url: SITE_URL,
  description: SITE_DESC,
  applicationCategory: 'FinanceApplication',
  operatingSystem: 'Web',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  inLanguage: ['en', 'zh-CN'],
}

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Hero />
      <DepthSection />
      <StocksSection />
      <CirclesSection />
      <CanCannot />
    </>
  )
}
