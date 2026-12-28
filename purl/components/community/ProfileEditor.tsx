'use client'
import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useLang } from '@/lib/i18n'
import { api, shrinkImage, type CommunityProfile } from '@/lib/community'
import { Avatar } from './Avatar'
import { KnitBanner } from '../Knit'

export function ProfileEditor({ address, profile, onClose }: { address: string; profile: CommunityProfile | null; onClose: () => void }) {
  const { L } = useLang()
  const qc = useQueryClient()
  const [name, setName] = useState(profile?.name ?? '')
  const [handle, setHandle] = useState(profile?.handle ?? '')
  const [bio, setBio] = useState(profile?.bio ?? '')
  const [avatar, setAvatar] = useState(profile?.avatar ?? null)
  const [header, setHeader] = useState(profile?.header ?? null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const av = useRef<HTMLInputElement>(null)
  const hd = useRef<HTMLInputElement>(null)

  async function pick(f: File | undefined, kind: 'avatar' | 'header') {
    if (!f) return
    if (!f.type.startsWith('image/')) return setErr(L('Pick an image file.', '请选择图片文件。'))
    try {
      if (kind === 'avatar') setAvatar(await shrinkImage(f, 256, 256))
      else setHeader(await shrinkImage(f, 1500, 500, 0.8))
      setErr(null)
    } catch {
      setErr(L('That image could not be read.', '无法读取该图片。'))
    }
  }

  async function save() {
    setBusy(true)
    setErr(null)
    try {
      await api.send('/api/profile', 'PUT', { name, handle, bio, avatar, header })
      await Promise.all([qc.invalidateQueries({ queryKey: ['me'] }), qc.invalidateQueries({ queryKey: ['cprofile'] }), qc.invalidateQueries({ queryKey: ['feed'] })])
      onClose()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={L('Edit profile', '编辑资料')} className="w-full max-w-[560px] overflow-hidden rounded-2xl border border-line bg-ink-2 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-[15px] font-semibold">{L('Edit profile', '编辑资料')}</h2>
          <button onClick={onClose} aria-label={L('Close', '关闭')} className="text-mute hover:text-cream">
            ✕
          </button>
        </div>
        <button onClick={() => hd.current?.click()} className="group relative block h-[150px] w-full overflow-hidden">
          {header ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={header} alt="" className="h-full w-full object-cover" />
          ) : (
            <KnitBanner seed={address} className="h-full w-full" />
          )}
          <span className="absolute inset-0 grid place-items-center bg-black/40 text-[12.5px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">{L('Change header', '更换横幅')}</span>
        </button>
        <div className="px-5 pb-5">
          <button onClick={() => av.current?.click()} className="group relative -mt-10 block rounded-xl ring-4 ring-ink-2">
            <Avatar src={avatar} seed={address} size={84} className="rounded-xl" />
            <span className="absolute inset-0 grid place-items-center rounded-xl bg-black/45 text-[11px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">{L('Change', '更换')}</span>
          </button>
          <div className="mt-2 flex gap-3 text-[11.5px]">
            <button onClick={() => av.current?.click()} className="text-mute hover:text-cream">
              {L('Upload photo', '上传头像')}
            </button>
            <button onClick={() => hd.current?.click()} className="text-mute hover:text-cream">
              {L('Upload header', '上传横幅')}
            </button>
            {(avatar || header) && (
              <button onClick={() => (setAvatar(null), setHeader(null))} className="text-mute hover:text-ember-soft">
                {L('Remove images', '移除图片')}
              </button>
            )}
          </div>
          <input ref={av} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0], 'avatar')} />
          <input ref={hd} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0], 'header')} />
          <label className="mt-4 block text-[11px] font-medium uppercase tracking-[0.1em] text-mute">
            {L('Name', '名称')}
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-line bg-ink/60 px-3 text-[13.5px] normal-case tracking-normal text-cream outline-none focus:border-white/25" />
          </label>
          <label className="mt-3 block text-[11px] font-medium uppercase tracking-[0.1em] text-mute">
            {L('Handle', '用户名')}
            <div className="mt-1.5 flex h-10 items-center rounded-lg border border-line bg-ink/60 px-3 focus-within:border-white/25">
              <span className="text-[13.5px] text-dim">@</span>
              <input value={handle} maxLength={20} onChange={(e) => setHandle(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase())} className="h-full w-full bg-transparent text-[13.5px] normal-case tracking-normal text-cream outline-none" />
            </div>
          </label>
          <label className="mt-3 block text-[11px] font-medium uppercase tracking-[0.1em] text-mute">
            {L('Bio', '简介')}
            <textarea value={bio} maxLength={280} rows={3} onChange={(e) => setBio(e.target.value)} className="mt-1.5 w-full resize-none rounded-lg border border-line bg-ink/60 px-3 py-2 text-[13.5px] normal-case tracking-normal text-cream outline-none focus:border-white/25" />
          </label>
          {err && <p className="mt-3 text-[12px] text-ember-soft">{err}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={onClose} className="h-9 rounded-lg border border-line px-4 text-[13px] font-semibold text-cream hover:bg-white/[0.04]">
              {L('Cancel', '取消')}
            </button>
            <button onClick={save} disabled={busy} className="h-9 rounded-lg bg-white px-4 text-[13px] font-semibold text-black disabled:opacity-50">
              {busy ? L('Saving…', '保存中…') : L('Save', '保存')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
