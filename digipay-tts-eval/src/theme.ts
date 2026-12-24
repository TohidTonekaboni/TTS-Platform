import { createTheme } from '@mui/material/styles';
import type {} from '@mui/x-date-pickers/themeAugmentation';

// Placeholder palette. Replace with official DigiPay tokens when available.
export const theme = createTheme({
  palette: {
    primary: { main: '#1D4ED8' },
    error: { main: '#B42318' },
    success: { main: '#05603A' },
    warning: { main: '#93370D' },
    text: { primary: '#101828', secondary: '#596273' },
    background: { default: '#F6F7F9', paper: '#FFFFFF' },
    divider: '#E4E7EC',
  },
  shape: { borderRadius: 6 },
  typography: {
    fontFamily: "'IBM Plex Sans', 'Vazirmatn', system-ui, sans-serif",
    fontSize: 14,
    h1: { fontSize: 26, fontWeight: 600 },
    h2: { fontSize: 15, fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { variants: [{ props: { variant: 'outlined', color: 'inherit' }, style: { borderColor: '#D0D5DD' } }] },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { backgroundImage: 'none' } },
    },
    MuiCard: { defaultProps: { variant: 'outlined' } },
  },
});
