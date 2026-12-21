import { createTheme } from '@mui/material/styles'
import { PAGE } from './tokens'
export const theme = createTheme({
  palette: { mode: 'light', primary: { main: '#C0574B' }, background: { default: PAGE, paper: '#FFFFFF' }, text: { primary: '#160F33' } },
  typography: { fontFamily: 'Geist, -apple-system, system-ui, "PingFang SC", "Microsoft YaHei", sans-serif', button: { textTransform: 'none' } },
  components: {
    MuiAvatar: { defaultProps: { alt: '' } },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { minWidth: 0 } } },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
  },
})
