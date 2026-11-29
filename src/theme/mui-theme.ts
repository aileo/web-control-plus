import { createTheme } from '@mui/material/styles';
import palette from './colors.ts';

const focusColor = palette.info.main;

export default createTheme({
  palette,
  components: {
    MuiAppBar: {
      defaultProps: {
        color: 'secondary',
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          '&.Mui-focused:not(.Mui-error)': {
            color: focusColor,
          },
        },
      },
    },
    MuiInput: {
      styleOverrides: {
        root: {
          '&.Mui-focused:not(.Mui-error):after': {
            borderBottomColor: focusColor,
          },
        },
      },
    },
    MuiFilledInput: {
      styleOverrides: {
        root: {
          '&.Mui-focused:not(.Mui-error):after': {
            borderBottomColor: focusColor,
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          '&.Mui-focused:not(.Mui-error) .MuiOutlinedInput-notchedOutline': {
            borderColor: focusColor,
          },
        },
      },
    },
  },
});
