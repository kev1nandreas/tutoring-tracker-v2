"use client";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { ChevronDown, LogOut, Logs } from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { useState } from "react";
import useAuthStore from "@/app/stores/useAuthStore";
import IconButton from "@/components/button/IconButton";
import NotificationBell from "@/components/notification/NotificationBell";
import { useSidebar } from "@/context/SidebarContext";
import clsxm from "@/lib/clsxm";
import { PATH } from "@/shared/path";

const AppHeader: React.FC = () => {
	const { isMobileOpen, toggleMobileSidebar } = useSidebar();
	const user = useAuthStore((s) => s.user);
	const logout = useAuthStore((s) => s.logout);
	const router = useRouter();

	const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
	const isMenuOpen = Boolean(anchorEl);

	const handleLogout = () => {
		setAnchorEl(null);
		logout();
		router.push(PATH.LOGIN);
	};

	const initial = (user?.name ?? "User").charAt(0).toUpperCase();

	const firstName = (user?.name ?? "User").split(" ")[0];
	const today = new Intl.DateTimeFormat("en-GB", {
		weekday: "long",
		day: "numeric",
		month: "long",
	}).format(new Date());

	return (
		<header
			className={clsxm(
				"sticky top-3 z-99 mx-4 mt-3 flex h-14 items-center justify-between gap-3 rounded-2xl px-3 md:mx-6 lg:px-4",
				"border border-gray-200 bg-white/85 shadow-sm backdrop-blur-md",
				isMobileOpen && "shadow-md",
			)}
		>
			<div className="flex min-w-0 items-center gap-2">
				<IconButton
					variant="ghost"
					size="lg"
					icon={Logs}
					className="rounded-xl text-gray-500 shadow-none hover:bg-gray-100 hover:text-gray-700 lg:hidden"
					onClick={toggleMobileSidebar}
					aria-label="Toggle Sidebar"
				/>
				<div className="hidden min-w-0 lg:block lg:pl-2">
					<p className="truncate text-sm font-semibold text-gray-900">
						Welcome back, {firstName}
					</p>
					<p className="truncate text-xs text-gray-500">{today}</p>
				</div>
			</div>

			<div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
				<NotificationBell />
				<button
					type="button"
					onClick={(e) => setAnchorEl(e.currentTarget)}
					aria-haspopup="menu"
					aria-expanded={isMenuOpen}
					className="flex cursor-pointer items-center gap-2 rounded-full border border-gray-200 bg-white py-1 pr-2 pl-1 transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-brand-600 sm:pr-3"
				>
					<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
						{initial}
					</span>
					<span className="hidden min-w-0 text-left sm:block">
						<span className="block max-w-32 truncate text-sm leading-tight font-medium text-gray-900">
							{user?.name ?? "User"}
						</span>
						<span className="block text-xs leading-tight text-gray-500 capitalize">
							{user?.role ?? "Member"}
						</span>
					</span>
					<ChevronDown
						size={16}
						className={clsxm(
							"hidden text-gray-500 transition-transform duration-200 sm:block",
							isMenuOpen && "rotate-180",
						)}
					/>
				</button>

				<Menu
					anchorEl={anchorEl}
					open={isMenuOpen}
					onClose={() => setAnchorEl(null)}
					anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
					transformOrigin={{ vertical: "top", horizontal: "right" }}
					slotProps={{
						paper: {
							className:
								"mt-2 w-48 rounded-xl border border-gray-200 shadow-lg",
						},
					}}
				>
					<div className="px-4 pt-3 pb-2.5">
						<p className="truncate text-sm font-semibold text-gray-900">
							{user?.name ?? "User"}
						</p>
						<p className="truncate text-sm text-gray-500 capitalize">
							{user?.role ?? "Member"}
						</p>
					</div>
					<div className="mx-2 border-t border-gray-100" />
					<div className="p-1.5">
						<MenuItem
							onClick={handleLogout}
							sx={{
								borderRadius: "8px",
								gap: 1.25,
								fontSize: 14,
								fontWeight: 500,
								minHeight: 38,
							}}
							className="text-red-600 hover:bg-red-50"
						>
							<LogOut size={16} aria-hidden />
							Logout
						</MenuItem>
					</div>
				</Menu>
			</div>
		</header>
	);
};

export default AppHeader;
