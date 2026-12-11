"use client";

import { HeroUIProvider } from "@heroui/system";
import { ToastProvider } from "@heroui/toast";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import {
	QueryClient,
	QueryClientProvider,
	type QueryOptions,
} from "@tanstack/react-query";
import { NuqsAdapter } from "nuqs/adapters/next/app";

import api from "@/lib/api";
import muiTheme from "@/lib/muiTheme";

const defaultQueryFn = async ({ queryKey }: QueryOptions) => {
	const { data } = await api.get(`${queryKey?.[0]}`);
	return data;
};
const queryClient = new QueryClient({
	defaultOptions: { queries: { queryFn: defaultQueryFn } },
});

export default function Providers({ children }: { children: React.ReactNode }) {
	return (
		<AppRouterCacheProvider>
			<ThemeProvider theme={muiTheme}>
				<CssBaseline />
				<QueryClientProvider client={queryClient}>
					<HeroUIProvider>
						<ToastProvider
							placement="top-right"
							maxVisibleToasts={4}
							toastOffset={80}
						/>
						<NuqsAdapter>{children}</NuqsAdapter>
					</HeroUIProvider>
				</QueryClientProvider>
			</ThemeProvider>
		</AppRouterCacheProvider>
	);
}
