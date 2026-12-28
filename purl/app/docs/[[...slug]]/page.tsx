import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DOCS, docBySlug } from '@/lib/docs'
import { DocsView } from '@/components/docs/DocsView'

type P = { params: Promise<{ slug?: string[] }> }

export function generateStaticParams() {
  return DOCS.map((d) => ({ slug: d.slug ? [d.slug] : [] }))
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params
  const d = docBySlug(slug?.join('/') ?? '')
  if (!d) return {}
  return { title: d.slug ? `${d.title.en} · Docs` : 'Docs', description: d.desc.en, alternates: { canonical: `/docs${d.slug ? `/${d.slug}` : ''}` } }
}

export default async function Page({ params }: P) {
  const { slug } = await params
  const key = slug?.join('/') ?? ''
  if (!docBySlug(key)) notFound()
  return <DocsView slug={key} />
}
