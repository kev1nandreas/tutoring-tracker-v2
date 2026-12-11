"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { CheckCircle2, XCircle } from "lucide-react";
import * as React from "react";
import DashboardError from "@/components/dashboard/DashboardError";
import withAuth from "@/components/hoc/withAuth";
import Table from "@/components/table/Table";
import PageTemplate from "@/layouts/template/PageTemplate";
import clsxm from "@/lib/clsxm";
import { formatRelativeTime } from "@/lib/helper";
import { fetchJobs } from "@/services/api/main/job";
import { PATH } from "@/shared/path";
import type { Job } from "@/types/job";

const PAGE_SIZE = 10;

const duration = (ms: number) =>
	ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;

const startedAt = (iso: string) =>
	new Intl.DateTimeFormat("en-GB", {
		day: "numeric",
		month: "short",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
	}).format(new Date(iso));

function JobsView() {
	const [page, setPage] = React.useState(1);
	const { data, isLoading, isError, error, refetch, isPlaceholderData } =
		useQuery({
			queryKey: ["jobs", page],
			queryFn: () => fetchJobs({ page, pageSize: PAGE_SIZE }),
			placeholderData: keepPreviousData,
			refetchInterval: 30_000,
		});

	const columns = React.useMemo<ColumnDef<Job, unknown>[]>(
		() => [
			{
				id: "status",
				header: "Status",
				enableSorting: false,
				meta: { align: "left" },
				cell: ({ row }) =>
					row.original.is_success ? (
						<span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-700">
							<CheckCircle2 size={13} aria-hidden /> Success
						</span>
					) : (
						<span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
							<XCircle size={13} aria-hidden /> Failed
						</span>
					),
			},
			{
				id: "message",
				header: "Message",
				enableSorting: false,
				meta: { align: "left" },
				cell: ({ row }) => (
					<span className="block min-w-60 max-w-xl whitespace-normal break-words text-gray-800">
						{row.original.messages}
					</span>
				),
			},
			{
				id: "started",
				header: "Started",
				enableSorting: false,
				meta: { align: "left" },
				cell: ({ row }) => (
					<span className="flex flex-col">
						<span className="tabular-nums">
							{startedAt(row.original.start_time)}
						</span>
						<span className="text-xs text-gray-400">
							{formatRelativeTime(row.original.start_time)}
						</span>
					</span>
				),
			},
			{
				id: "duration",
				header: "Took",
				enableSorting: false,
				meta: { align: "left" },
				cell: ({ row }) => (
					<span className="tabular-nums">
						{duration(row.original.end_time)}
					</span>
				),
			},
		],
		[],
	);

	return (
		<PageTemplate
			title="Jobs"
			description="Background runs, such as notifying students about new materials."
			breadcrumbs={[
				{ name: "Dashboard", redirect: PATH.DASHBOARD, isClickable: true },
				{ name: "Jobs", redirect: PATH.JOBS, isClickable: false },
			]}
		>
			{isError ? (
				<DashboardError message={error.message} onRetry={() => refetch()} />
			) : (
				<div
					className={clsxm(
						isPlaceholderData && "opacity-60 transition-opacity",
					)}
				>
					<Table
						data={data?.items ?? []}
						columns={columns}
						isLoading={isLoading}
						omitSort
						withPaginationControl
						manualPagination
						pagination={{ page, size: PAGE_SIZE }}
						onPaginationChange={(p) => setPage(p.page)}
						pageCount={data?.meta?.total_pages ?? 1}
					/>
					{!isLoading && data?.items.length === 0 && (
						<p className="py-10 text-center text-sm text-gray-400">
							No jobs have run yet.
						</p>
					)}
				</div>
			)}
		</PageTemplate>
	);
}

// job logs are system information: admins only
export default withAuth(JobsView, { roles: ["admin"] });
