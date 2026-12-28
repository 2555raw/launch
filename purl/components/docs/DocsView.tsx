'use client'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { DOCS, DOC_UPDATED, docBySlug } from '@/lib/docs'
import { EXPLORER } from '@/lib/chain'
import { useLang } from '@/lib/i18n'
import { useChain } from '@/lib/hooks'
import { fmtInt } from '@/lib/format'
import { Icon, type IconName } from '../app/icons'

const href = (slug: string) => `/docs${slug ? `/${slug}` : ''}`

export function DocsView({ slug }: { slug: string }) {
  const { lang, L } = useLang()
  const doc = docBySlug(slug)!
  const [q, setQ] = useState('')
  const [active, setActive] = useState(doc.sections[0]?.id)
  const [menu, setMenu] = useState(false)
  const chain = useChain()
  const idx = DOCS.findIndex((d) => d.slug === slug)
  const prev = DOCS[idx - 1]
  const next = DOCS[idx + 1]

  const groups = useMemo(() => {
    const s = q.trim().toLowerCase()
    const out: { g: string; items: typeof DOCS }[] = []
    for (const d of DOCS) {
      if (s && !`${d.title.en} ${d.title.zh} ${d.desc.en}`.toLowerCase().includes(s)) continue
      const g = d.group[lang]
      let e = out.find((x) => x.g === g)
      if (!e) out.push((e = { g, items: [] }))
      e.items.push(d)
    }
    return out
  }, [q, lang])

  useEffect(() => {
    setMenu(false)
    const els = doc.sections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver((es) => {
      const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      if (vis[0]) setActive(vis[0].target.id)
    }, { rootMargin: '-90px 0px -60% 0px' })
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [doc])

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === '/' && !(e.target as HTMLElement).matches('input,textarea')) {
        e.preventDefault()
        document.getElementById('docs-search')?.focus()
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])

  const sidebar = (
    <div className="flex h-full flex-col">
      <label className="relative mx-3 mt-4 block">
        <span className="sr-only">{L('Search docs', '搜索文档')}</span>
        <input id="docs-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('Search docs…', '搜索文档…')} className="input py-2 pl-8 pr-8 text-[12.5px]" />
        <svg className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-dim" width="13" height="13" viewBox="0 0 14 14" aria-hidden>
          <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M9.5 9.5L13 13" stroke="currentColor" strokeWidth="1.4" />
        </svg>
        <kbd className="absolute right-2 top-1/2 -translate-y-1/2 rounded border border-line px-1 font-mono text-[10px] text-dim">/</kbd>
      </label>
      <nav aria-label={L('Docs', '文档')} className="scroll-thin mt-3 flex-1 overflow-y-auto px-3 pb-6">
        {groups.map((g) => (
          <div key={g.g} className="mt-4">
            <div className="px-2.5 pb-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-dim">{g.g}</div>
            <ul>
              {g.items.map((d) => (
                <li key={d.slug}>
                  <Link
                    href={href(d.slug)}
                    aria-current={d.slug === slug ? 'page' : undefined}
                    className={`relative block rounded-md border px-2.5 py-[7px] text-[13px] transition-colors ${d.slug === slug ? 'border-line bg-white/[0.06] font-medium text-cream' : 'border-transparent text-cream/75 hover:text-cream'}`}
                  >
                    {d.slug === slug && <span className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-cream" aria-hidden />}
                    {d.title[lang]}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!groups.length && <p className="px-2.5 pt-4 text-[12px] text-dim">{L('No page matches.', '没有匹配的页面。')}</p>}
      </nav>
      <a href={EXPLORER} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 border-t border-line px-5 py-4 text-[11.5px] text-mute transition-colors hover:text-cream">
        <span className={`h-1.5 w-1.5 rounded-full ${chain.isError ? 'bg-ember' : 'animate-pulseDot bg-yarn-lime'}`} />
        Robinhood Explorer
        {chain.data && <span className="num ml-auto text-[10.5px] text-dim">#{fmtInt(chain.data.block)}</span>}
      </a>
    </div>
  )

  return (
    <div className="mx-auto max-w-[1280px] pt-16">
      <div className="flex">
        <aside className="sticky top-16 hidden h-[calc(100svh-64px)] w-[256px] shrink-0 border-r border-line lg:block">{sidebar}</aside>

        <div className="min-w-0 flex-1 px-5 sm:px-10">
          <div className="flex items-center gap-2 border-b border-line py-3 lg:hidden">
            <button onClick={() => setMenu(true)} className="chip">
              ☰ {L('Docs menu', '文档目录')}
            </button>
            <span className="truncate text-[12px] text-mute">{doc.title[lang]}</span>
          </div>
          <div className="mx-auto flex max-w-[960px] gap-12">
            <article className="prose-docs min-w-0 max-w-[690px] flex-1 pb-16 pt-10">
              <nav aria-label={L('Breadcrumb', '路径')} className="flex items-center gap-2 text-[12px] text-mute">
                <Link href="/docs" className="!text-mute !no-underline hover:!text-cream">
                  {L('Documentation', '文档')}
                </Link>
                <span className="text-dim">/</span>
                <span>{doc.group[lang]}</span>
              </nav>
              <h1 className="mt-4 text-[36px] font-medium leading-tight tracking-[-0.04em] text-cream sm:text-[44px]">{doc.title[lang]}</h1>
              <p className="!mt-3 max-w-[560px] !text-[16px] !leading-relaxed !text-mute">{doc.desc[lang]}</p>
              <div className="not-prose mt-6 flex flex-wrap gap-2 border-b border-line pb-8">
                <CopyBtn icon="link" label={L('Copy link', '复制链接')} done={L('Link copied', '已复制链接')} get={() => location.href.split('#')[0]} />
                <CopyBtn icon="copy" label={L('Copy Markdown', '复制 Markdown')} done={L('Markdown copied', '已复制 Markdown')} get={() => toMarkdown(document.querySelector('article.prose-docs'))} />
              </div>
              {doc.sections.map((s) => (
                <section key={s.id}>
                  <h2 id={s.id}>{s.title[lang]}</h2>
                  {lang === 'zh' ? s.zh : s.en}
                </section>
              ))}
              <div className="not-prose mt-14 grid gap-3 sm:grid-cols-2">
                {prev ? (
                  <Link href={href(prev.slug)} className="rounded-xl border border-line p-4 no-underline transition-colors hover:border-white/20">
                    <span className="block text-[11.5px] text-mute">{L('Previous', '上一页')}</span>
                    <span className="mt-1 block text-[15px] font-semibold text-cream">{prev.title[lang]}</span>
                  </Link>
                ) : (
                  <span />
                )}
                {next && (
                  <Link href={href(next.slug)} className="rounded-xl border border-line p-4 text-right no-underline transition-colors hover:border-white/20">
                    <span className="block text-[11.5px] text-mute">{L('Next', '下一页')}</span>
                    <span className="mt-1 block text-[15px] font-semibold text-cream">{next.title[lang]}</span>
                  </Link>
                )}
              </div>
              <div className="mt-8 flex items-center justify-between border-t border-line pt-5 text-[12px] text-dim">
                <span>
                  {L('Last updated', '最后更新')}: {new Date(DOC_UPDATED).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                </span>
                <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="hover:text-cream">
                  {L('Back to top', '返回顶部')}
                </button>
              </div>
            </article>
            <aside className="sticky top-16 hidden h-fit w-[190px] shrink-0 pt-12 xl:block" aria-label={L('On this page', '本页内容')}>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-dim">{L('On this page', '本页内容')}</div>
              <ul className="mt-3 border-l border-line">
                {doc.sections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className={`-ml-px block border-l py-1.5 pl-3.5 text-[12px] transition-colors ${active === s.id ? 'border-cream text-cream' : 'border-transparent text-dim hover:text-mute'}`}>
                      {s.title[lang]}
                    </a>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      </div>

      {menu && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={L('Docs menu', '文档目录')}>
          <button className="absolute inset-0 bg-ink/70" onClick={() => setMenu(false)} aria-label={L('Close', '关闭')} />
          <div className="absolute inset-y-0 left-0 w-[290px] border-r border-line bg-ink-2 pt-16">{sidebar}</div>
        </div>
      )}
    </div>
  )
}

function CopyBtn({ icon, label, done, get }: { icon: IconName; label: string; done: string; get: () => string }) {
  const [ok, setOk] = useState(false)
  return (
    <button
      onClick={() =>
        navigator.clipboard?.writeText(get()).then(() => {
          setOk(true)
          setTimeout(() => setOk(false), 1600)
        })
      }
      className="inline-flex items-center gap-2 rounded-md border border-line bg-white/[0.02] px-3 py-2 text-[12.5px] text-cream/90 transition-colors hover:bg-white/[0.06]"
    >
      <Icon name={icon} size={13} />
      <span aria-live="polite">{ok ? done : label}</span>
    </button>
  )
}

/** The article as Markdown: headings, paragraphs, lists, tables and links. */
function toMarkdown(root: Element | null): string {
  if (!root) return ''
  const inline = (n: Node): string => {
    if (n.nodeType === 3) return (n.textContent ?? '').replace(/\s+/g, ' ')
    if (!(n instanceof HTMLElement)) return ''
    const inner = Array.from(n.childNodes).map(inline).join('')
    switch (n.tagName) {
      case 'STRONG': case 'B': return `**${inner}**`
      case 'EM': case 'I': return `*${inner}*`
      case 'CODE': return '`' + inner + '`'
      case 'A': {
        const h = n.getAttribute('href') ?? ''
        return `[${inner}](${h.startsWith('/') ? location.origin + h : h})`
      }
      default: return inner
    }
  }
  const out: string[] = []
  const walk = (el: Element) => {
    for (const c of Array.from(el.children)) {
      if (c.classList.contains('not-prose')) continue
      const t = c.tagName
      if (t === 'H1') out.push(`# ${inline(c).trim()}`)
      else if (t === 'H2') out.push(`## ${inline(c).trim()}`)
      else if (t === 'H3') out.push(`### ${inline(c).trim()}`)
      else if (t === 'P') out.push(inline(c).trim())
      else if (t === 'UL' || t === 'OL') out.push(Array.from(c.children).map((li, i) => `${t === 'OL' ? `${i + 1}.` : '-'} ${inline(li).trim()}`).join('\n'))
      else if (t === 'TABLE') {
        const rows = Array.from(c.querySelectorAll('tr')).map((r) => Array.from(r.children).map((td) => inline(td).trim().replace(/\|/g, '\\|')))
        if (rows.length) {
          const head = c.querySelector('thead') ? rows.shift()! : rows[0].map(() => '')
          out.push([`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n'))
        }
      } else if (t === 'NAV') continue
      else walk(c)
    }
  }
  walk(root)
  return out.filter(Boolean).join('\n\n') + '\n'
}
