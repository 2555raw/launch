// Catches a page that fails to render and shows a calm fallback instead of a blank screen. A failed chunk
// load (a tab left open across a deploy, asking for a file that no longer exists) reloads the page once.
import { Component, type ReactNode } from 'react'
import { Box, Button, Typography } from '@mui/material'
import { BRAND, t } from '../theme/tokens'
import { Bt, Lt } from '../theme/styles'

const RELOADED = 'assetria.chunk-reload'
const isChunkError = (e: unknown) => e instanceof Error && /dynamically imported module|Importing a module script failed|Failed to fetch dynamically|ChunkLoadError/i.test(e.message)

type Props = { children: ReactNode; resetKey?: string }
type State = { error: Error | null }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error) {
    if (isChunkError(error) && !sessionStorage.getItem(RELOADED)) {
      sessionStorage.setItem(RELOADED, '1')
      window.location.reload()
    }
  }

  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null })
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <Box sx={{ maxWidth: 640, mx: 'auto', px: t.layout.gutter, pt: { xs: 8, md: 14 }, pb: 10, textAlign: 'center' }}>
        <Typography component="h1" sx={{ ...t.type.pageTitle, color: t.color.text }}>Something went wrong.</Typography>
        <Typography sx={{ ...t.type.lead, color: t.color.textMuted, mt: 2 }}>This page could not load. Your funds are not affected: nothing is held by {BRAND.name} and no transaction was sent.</Typography>
        <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', mt: 4, flexWrap: 'wrap' }}>
          <Button onClick={() => window.location.reload()} sx={Bt}>Reload</Button>
          <Button href="/" sx={Lt}>Back to home</Button>
        </Box>
      </Box>
    )
  }
}
