import { createTheme } from '@mui/material/styles'
import { PAGE } from './tokens'
export const theme = createTheme({
  palette: { mode: 'dark', primary: { main: '#E8907F' }, background: { default: PAGE, paper: '#1A1536' }, text: { primary: '#FBF4F2' } },
  typography: { fontFamily: 'Geist, -apple-system, system-ui, "PingFang SC", "Microsoft YaHei", sans-serif', button: { textTransform: 'none' } },
  components: {
    MuiAvatar: { defaultProps: { alt: '' } },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { minWidth: 0 } } },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
  },
})
