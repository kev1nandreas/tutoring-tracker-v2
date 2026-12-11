import { createTheme } from "@mui/material/styles";

declare module "@mui/material/styles" {
	interface Palette {
		brand: Record<string, string>;
		gold: Record<string, string>;
	}
	interface PaletteOptions {
		brand?: Record<string, string>;
		gold?: Record<string, string>;
	}
}

// Mirrors tailwind.config.ts `primary` / `secondary` palettes (primary is brand blue) so MUI and
// Tailwind-styled parts of the app stay visually consistent.
const muiTheme = createTheme({
	palette: {
		primary: {
			50: "#EFF6FF",
			100: "#DBEAFE",
			200: "#BFDBFE",
			300: "#93C5FD",
			400: "#60A5FA",
			light: "#3B82F6",
			main: "#2563EB",
			dark: "#1D4ED8",
			600: "#2563EB",
			700: "#1D4ED8",
			800: "#1E40AF",
			900: "#1E3A8A",
			contrastText: "#ffffff",
		},
		secondary: {
			50: "#f9d6d5",
			100: "#f6bbba",
			200: "#f19a97",
			300: "#ec7874",
			400: "#e85652",
			light: "#e85652",
			main: "#e3342f",
			dark: "#bd2b27",
			600: "#bd2b27",
			700: "#97231f",
			800: "#721a18",
			900: "#4c1110",
			contrastText: "#ffffff",
		},
		brand: {
			50: "#EFF6FF",
			100: "#DBEAFE",
			200: "#BFDBFE",
			300: "#93C5FD",
			400: "#60A5FA",
			500: "#3B82F6",
			600: "#2563EB", // Primary
			700: "#1D4ED8",
			800: "#1E40AF",
			900: "#1E3A8A",
			950: "#172554",
		},
		gold: {
			50: "#FFF9EC",
			100: "#FFF1D2",
			200: "#FFE2A3",
			300: "#FFD16D",
			400: "#F6BB3F",
			500: "#D79A28", // Primary
			600: "#B57C18",
			700: "#8E6013",
			800: "#68460D",
			900: "#442D08",
		},
		error: { main: "#EF4444", light: "#FEF2F2" },
	},
	shape: { borderRadius: 8 },
	typography: {
		fontFamily: "var(--font-inter), Arial, Helvetica, sans-serif",
	},
	components: {
		MuiButton: {
			defaultProps: { disableElevation: true },
			styleOverrides: {
				root: { textTransform: "none", fontWeight: 500 },
			},
		},
		MuiTextField: { defaultProps: { size: "small", fullWidth: true } },
		MuiFormControl: { defaultProps: { size: "small", fullWidth: true } },
		MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 8 } } },
		// Every dialog in the app: rounded card, soft shadow, dimmed and blurred backdrop.
		MuiDialog: {
			styleOverrides: {
				root: {
					"& .MuiBackdrop-root": {
						backgroundColor: "rgba(15, 23, 42, 0.45)",
						backdropFilter: "blur(3px)",
					},
				},
				paper: {
					borderRadius: 20,
					border: "1px solid #E5E7EB",
					boxShadow:
						"0 24px 48px -12px rgba(15, 23, 42, 0.25), 0 8px 16px -8px rgba(15, 23, 42, 0.12)",
					// keep a gutter on phones instead of touching the screen edge
					margin: 16,
					maxHeight: "calc(100% - 32px)",
				},
				paperFullWidth: { width: "calc(100% - 32px)" },
			},
		},
		MuiDialogTitle: {
			styleOverrides: {
				root: {
					padding: "20px 24px 16px",
					fontSize: 18,
					fontWeight: 600,
					lineHeight: 1.35,
					color: "#111827",
					borderBottom: "1px solid #F3F4F6",
					overflowWrap: "anywhere",
				},
			},
		},
		MuiDialogContent: {
			styleOverrides: {
				root: {
					padding: "20px 24px",
					// the title has a divider, so the first field needs its own top space
					".MuiDialogTitle-root + &": { paddingTop: 20 },
				},
			},
		},
		MuiDialogActions: {
			styleOverrides: {
				root: {
					padding: "14px 24px 20px",
					gap: 8,
					// stack the buttons on narrow screens so none is squeezed
					"@media (max-width:480px)": {
						flexDirection: "column-reverse",
						alignItems: "stretch",
						"& > :not(style) ~ :not(style)": { marginLeft: 0 },
						"& > *": { width: "100%" },
					},
				},
			},
		},
	},
});

export default muiTheme;
