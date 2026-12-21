import { createTheme } from '@mui/material/styles'
import { DARK, LIGHT, fonts } from './tokens'

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: {
      palette: {
        mode: 'light',
        primary: { main: LIGHT.accent, contrastText: LIGHT.onAccent },
        secondary: { main: LIGHT.green },
        error: { main: LIGHT.red },
        background: { default: LIGHT.page, paper: LIGHT.menu },
        text: { primary: LIGHT.text, secondary: LIGHT.textSecondary },
        divider: LIGHT.border,
      },
    },
    dark: {
      palette: {
        mode: 'dark',
        primary: { main: DARK.accent, contrastText: DARK.onAccent },
        secondary: { main: DARK.green },
        error: { main: DARK.red },
        background: { default: DARK.page, paper: DARK.menu },
        text: { primary: DARK.text, secondary: DARK.textSecondary },
        divider: DARK.border,
      },
    },
  },
  defaultColorScheme: 'dark',
  spacing: 8,
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: fonts.sans,
    button: { textTransform: 'none', fontWeight: 500, letterSpacing: '-0.04em' },
  },
  components: {
    // Logos sit next to their name, so they are decorative: an empty alt keeps screen readers from reading file names.
    MuiAvatar: { defaultProps: { alt: '' } },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
    MuiButton: {
      defaultProps: { disableRipple: true, disableElevation: true },
      styleOverrides: { root: { boxShadow: 'none', minWidth: 0, '&:active': { transform: 'scale(0.98)' } } },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiTypography: { defaultProps: { variantMapping: { body1: 'p' } } },
  },
})
