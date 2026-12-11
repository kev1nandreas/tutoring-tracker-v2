"use client";

import {
	BookOpen,
	ChevronDown,
	LayoutGrid,
	LogOut,
	MessageSquareText,
	PanelLeftClose,
	PanelLeftOpen,
	Search,
	Settings,
	ShieldCheck,
	Timer,
	UserCheck,
	Users,
	Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import useAuthStore from "@/app/stores/useAuthStore";
import NextImage from "@/components/NextImage";
import { useSidebar } from "@/context/SidebarContext";
import { usePendingCount } from "@/hooks/usePendingCount";
import clsxm from "@/lib/clsxm";
import { PATH } from "@/shared/path";
import type { Role } from "@/types/user";

type NavItem = {
	name: string;
	icon: React.ComponentType<{ className?: string }>;
	path: string;
	description?: string;
	/** Shows the pending-request count as a badge. */
	badge?: "pending";
	/** Active only on this exact path (a parent route such as /tutor). */
	exact?: boolean;
	/** Only these roles see the entry; everyone when omitted. */
	roles?: Role[];
};

type NavGroup = {
	/** Section title; a group without one has no header and is always open. */
	title?: string;
	items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
	{
		items: [
			{
				name: "Dashboard",
				icon: LayoutGrid,
				path: PATH.DASHBOARD,
				description: "Overview",
				exact: true,
			},
		],
	},
	{
		title: "Teaching",
		items: [
			{
				name: "Tutorials",
				icon: BookOpen,
				path: PATH.TUTORIALS,
				description: "Your tutorials",
			},
			{
				name: "Students",
				icon: Users,
				path: PATH.STUDENTS,
				description: "All your students",
			},
			{
				name: "Pending validation",
				icon: UserCheck,
				path: PATH.PENDING_VALIDATION,
				description: "Students waiting for approval",
				badge: "pending",
			},
			{
				name: "Feedback",
				icon: MessageSquareText,
				path: PATH.TUTOR_FEEDBACK,
				description: "What students said",
			},
			{
				name: "Payments",
				icon: Wallet,
				path: PATH.PAYMENTS,
				description: "Payments and income",
			},
		],
	},
	{
		title: "Admin",
		items: [
			{
				name: "Users",
				icon: ShieldCheck,
				path: PATH.USERS,
				description: "Every registered user",
				roles: ["admin"],
			},
			{
				name: "Jobs",
				icon: Timer,
				path: PATH.JOBS,
				description: "Background job runs",
				roles: ["admin"],
			},
		],
	},
	{
		items: [
			{
				name: "Settings",
				icon: Settings,
				path: PATH.TUTOR_SETTINGS,
				description: "Profile and email",
			},
		],
	},
];

const ROLE_LABEL: Record<string, string> = {
	admin: "Administrator",
	tutor: "Tutor",
	student: "Student",
};

const AppSidebar: React.FC = () => {
	const { isExpanded, isMobileOpen, isHovered, setIsHovered, toggleSidebar } =
		useSidebar();
	const user = useAuthStore((s) => s.user);
	const logout = useAuthStore((s) => s.logout);
	const router = useRouter();
	const pathname = usePathname();
	const { data: pendingCount = 0 } = usePendingCount();

	const [query, setQuery] = useState("");
	const [closed, setClosed] = useState<Record<string, boolean>>({});
	const searchRef = useRef<HTMLInputElement>(null);

	const showLabel = isExpanded || isHovered || isMobileOpen;
	const term = query.trim().toLowerCase();

	// groups the user may see, and (while searching) only the entries that match
	const groups = NAV_GROUPS.map((g) => ({
		...g,
		items: g.items.filter(
			(item) =>
				(!item.roles || (user?.role && item.roles.includes(user.role))) &&
				(!term || item.name.toLowerCase().includes(term)),
		),
	})).filter((g) => g.items.length > 0);

	const isActive = useCallback(
		(path: string, exact = false) =>
			exact ? pathname === path : pathname.startsWith(path),
		[pathname],
	);

	// Cmd/Ctrl+K jumps to the search box
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
				e.preventDefault();
				searchRef.current?.focus();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);

	const handleLogout = () => {
		logout();
		router.push(PATH.LOGIN);
	};

	const name = user?.name ?? "User";

	return (
		<aside
			className={clsxm(
				"fixed z-999 bg-gray-50 p-3 transition-all duration-300 ease-in-out lg:translate-x-0",
				isMobileOpen ? "h-[calc(100vh-3.25rem)]" : "h-screen",
				isExpanded || isMobileOpen || isHovered ? "w-70" : "w-22.5",
				isMobileOpen ? "translate-x-0 mt-13" : "-translate-x-full",
			)}
			onMouseEnter={() => !isExpanded && setIsHovered(true)}
			onMouseLeave={() => setIsHovered(false)}
		>
			<div className="flex h-full min-h-0 flex-col rounded-2xl border border-gray-200 bg-white shadow-sm">
				{/* workspace header */}
				<div
					className={clsxm(
						"flex items-center gap-2.5 p-3",
						!showLabel && "flex-col",
					)}
				>
					<Link
						href={PATH.DASHBOARD}
						className={clsxm(
							"flex min-w-0 flex-1 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-brand-600",
							!showLabel && "flex-none justify-center",
						)}
					>
						<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-700">
							<NextImage
								src="/logo/logo-white.svg"
								alt="Tutoring Tracker"
								width={24}
								height={24}
								serverStaticImg
								className="w-6"
							/>
						</span>
						{showLabel && (
							<span className="min-w-0">
								<span className="block truncate text-sm font-semibold text-gray-900">
									Tutoring Tracker
								</span>
								<span className="block truncate text-xs text-brand-700">
									{ROLE_LABEL[user?.role ?? ""] ?? "Member"}
								</span>
							</span>
						)}
					</Link>
					<button
						type="button"
						onClick={toggleSidebar}
						aria-label="Toggle sidebar width"
						className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-800 focus-visible:outline-2 focus-visible:outline-brand-600 lg:flex"
					>
						{isExpanded ? (
							<PanelLeftClose size={16} aria-hidden />
						) : (
							<PanelLeftOpen size={16} aria-hidden />
						)}
					</button>
				</div>

				{/* search */}
				<div className="px-3 pb-2">
					{showLabel ? (
						<label className="flex h-10 items-center gap-2 rounded-lg bg-gray-50 px-3 text-sm text-gray-500 ring-1 ring-gray-100 focus-within:ring-2 focus-within:ring-brand-600">
							<Search size={16} aria-hidden className="shrink-0" />
							<input
								ref={searchRef}
								type="search"
								value={query}
								onChange={(e) => setQuery(e.target.value)}
								placeholder="Search"
								aria-label="Search the menu"
								className="min-w-0 flex-1 bg-transparent text-gray-900 outline-none placeholder:text-gray-500"
							/>
							<kbd className="hidden shrink-0 rounded border border-gray-200 bg-white px-1.5 py-0.5 text-[11px] font-medium text-gray-500 sm:block">
								⌘K
							</kbd>
						</label>
					) : (
						<button
							type="button"
							onClick={toggleSidebar}
							aria-label="Search the menu"
							className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-gray-50 text-gray-500 ring-1 ring-gray-100 hover:text-gray-800"
						>
							<Search size={16} aria-hidden />
						</button>
					)}
				</div>

				{/* navigation */}
				<nav
					aria-label="Main"
					className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 no-scrollbar"
				>
					{groups.length === 0 && showLabel && (
						<p className="px-3 py-6 text-center text-sm text-gray-400">
							Nothing matches "{query.trim()}".
						</p>
					)}
					{groups.map((group, gi) => {
						const key = group.title ?? `group-${gi}`;
						const open = !group.title || !showLabel || term || !closed[key];
						return (
							<div key={key} className={clsxm(gi > 0 && "mt-3")}>
								{group.title && showLabel && (
									<button
										type="button"
										onClick={() => setClosed((c) => ({ ...c, [key]: !c[key] }))}
										aria-expanded={Boolean(open)}
										className="mb-1 flex w-full items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium text-gray-500 hover:text-gray-800 focus-visible:outline-2 focus-visible:outline-brand-600"
									>
										<ChevronDown
											size={14}
											aria-hidden
											className={clsxm(
												"transition-transform duration-300 ease-out motion-reduce:transition-none",
												!open && "-rotate-90",
											)}
										/>
										{group.title}
									</button>
								)}
								{!showLabel && gi > 0 && (
									<hr className="mx-3 mb-3 border-gray-100" />
								)}
								{/* grid rows 0fr -> 1fr animates the height without measuring it */}
								<div
									className={clsxm(
										"grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
										open
											? "grid-rows-[1fr] opacity-100"
											: "grid-rows-[0fr] opacity-0",
									)}
									inert={!open}
								>
									<ul className="flex min-h-0 flex-col gap-0.5 overflow-hidden">
										{group.items.map((nav) => {
											const active = isActive(nav.path, nav.exact);
											const Icon = nav.icon;
											return (
												<li key={nav.name}>
													<Link
														href={nav.path}
														title={nav.description}
														aria-current={active ? "page" : undefined}
														className={clsxm(
															"relative flex items-center gap-3 rounded-lg py-2 text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-brand-600",
															showLabel ? "px-3" : "justify-center px-0",
															active
																? "bg-gray-100 font-semibold text-gray-900"
																: "font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900",
														)}
													>
														<Icon
															className={clsxm(
																"h-[18px] w-[18px] shrink-0",
																active ? "text-brand-700" : "text-gray-500",
															)}
														/>
														{showLabel && (
															<span className="min-w-0 flex-1 truncate">
																{nav.name}
															</span>
														)}
														{nav.badge === "pending" && pendingCount > 0 && (
															<span
																className={clsxm(
																	"flex h-5 min-w-5 items-center justify-center rounded-md bg-gray-100 px-1.5 text-xs font-semibold text-gray-700",
																	!showLabel &&
																		"absolute right-1 top-0.5 h-4 min-w-4 bg-red-500 px-1 text-[10px] text-white",
																)}
															>
																{pendingCount > 99 ? "99+" : pendingCount}
															</span>
														)}
													</Link>
												</li>
											);
										})}
									</ul>
								</div>
							</div>
						);
					})}
				</nav>

				{/* attention card */}
				{showLabel && pendingCount > 0 && (
					<div className="mx-3 mb-3 rounded-xl bg-brand-50/70 p-3 ring-1 ring-brand-100">
						<p className="text-sm font-semibold text-gray-900">
							{pendingCount}{" "}
							{pendingCount === 1 ? "student is" : "students are"} waiting
						</p>
						<p className="mt-0.5 text-xs leading-relaxed text-gray-600">
							Enrollment requests need your approval before students can join.
						</p>
						<Link
							href={PATH.PENDING_VALIDATION}
							className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600"
						>
							Review →
						</Link>
					</div>
				)}

				{/* signed-in user */}
				<div
					className={clsxm(
						"flex items-center gap-2.5 border-t border-gray-100 p-3",
						!showLabel && "flex-col",
					)}
				>
					<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
						{name.charAt(0).toUpperCase()}
					</span>
					{showLabel && (
						<div className="min-w-0 flex-1">
							<p className="truncate text-sm font-semibold text-gray-900">
								{name}
							</p>
							<p className="truncate text-xs text-gray-500">{user?.email}</p>
						</div>
					)}
					<button
						type="button"
						onClick={handleLogout}
						aria-label="Log out"
						title="Log out"
						className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800 focus-visible:outline-2 focus-visible:outline-brand-600"
					>
						<LogOut size={16} aria-hidden />
					</button>
				</div>
			</div>
		</aside>
	);
};

export default AppSidebar;
