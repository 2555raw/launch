import Link from 'next/link'
import { KeyCap } from '@/components/KeyCap'

export default function NotFound() {
  return (
    <div className="wrap flex min-h-[70svh] flex-col items-center justify-center pt-24 text-center">
      <div className="[perspective:900px]">
        <KeyCap size={120} className="[transform:rotateX(28deg)_rotateZ(-10deg)] drop-shadow-[0_30px_40px_rgba(200,202,208,.35)]" />
      </div>
      <h1 className="mt-8 text-[40px] font-semibold tracking-[-0.05em]">Dropped stitch</h1>
      <p className="mt-2 text-[13px] text-mute">This page does not exist. 此页面不存在。</p>
      <div className="mt-6 flex gap-2">
        <Link href="/" className="btn-primary">
          Home · 首页
        </Link>
        <Link href="/dashboard" className="btn-ghost">
          Dashboard · 仪表盘
        </Link>
      </div>
    </div>
  )
}
