"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { ChevronRight, MessageSquareText, Star } from "lucide-react";
import Link from "next/link";
import DashboardError from "@/components/dashboard/DashboardError";
import Typography from "@/components/Typography";
import PageTemplate from "@/layouts/template/PageTemplate";
import { fetchFeedbackSummary } from "@/services/api/main/feedback";
import { fetchTutorials } from "@/services/api/main/tutorial";
import { PATH, tutorialFeedbackPath } from "@/shared/path";
import type { Tutorial } from "@/types/tutorial";

const avg = (n: number) => (n > 0 ? n.toFixed(1) : "–");

function Row({
	tutorial,
	count,
	rating,
	loading,
}: {
	tutorial: Tutorial;
	count?: number;
	rating?: number;
	loading: boolean;
}) {
	return (
		<li>
			<Link
				href={tutorialFeedbackPath(tutorial.id)}
				className="group flex items-center gap-4 px-4 py-3.5 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-brand-600"
			>
				<span
					aria-hidden
					className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"
				>
					<MessageSquareText size={18} />
				</span>
				<div className="min-w-0 flex-1">
					<p className="truncate text-sm font-semibold text-gray-900 group-hover:text-brand-700">
						{tutorial.name}
					</p>
					<p className="truncate text-xs text-gray-500">
						{tutorial.custom_id} ·{" "}
						{tutorial.show_feedback
							? "Feedback form open"
							: "Feedback form off"}
					</p>
				</div>
				<div className="hidden shrink-0 items-center gap-4 text-sm sm:flex">
					{loading ? (
						<span className="h-4 w-20 animate-pulse rounded bg-gray-100" />
					) : count === undefined ? null : (
						<>
							<span className="text-gray-600">
								<span className="font-semibold tabular-nums text-gray-900">
									{count}
								</span>{" "}
								{count === 1 ? "response" : "responses"}
							</span>
							<span className="flex items-center gap-1 font-semibold tabular-nums text-amber-600">
								<Star size={14} aria-hidden className="fill-current" />
								{avg(rating ?? 0)}
							</span>
						</>
					)}
				</div>
				<ChevronRight
					size={16}
					aria-hidden
					className="shrink-0 text-gray-300 group-hover:text-brand-600"
				/>
			</Link>
		</li>
	);
}

/** Every tutorial with its feedback at a glance; open one for the answers. */
export default function FeedbackOverview() {
	const tutorials = useQuery({
		queryKey: ["tutorials", "feedback-overview"],
		queryFn: () => fetchTutorials({ page: 1, pageSize: 100, status: "all" }),
	});
	const items = tutorials.data?.items ?? [];

	const summaries = useQueries({
		queries: items.map((t) => ({
			queryKey: ["feedback-summary", t.id],
			queryFn: () => fetchFeedbackSummary(t.id),
			enabled: t.show_feedback,
			retry: false,
		})),
	});

	// tutorials with the form on first, then the rest
	const rows = items
		.map((tutorial, i) => ({ tutorial, summary: summaries[i] }))
		.sort(
			(a, b) =>
				Number(b.tutorial.show_feedback) - Number(a.tutorial.show_feedback),
		);

	return (
		<PageTemplate
			title="Feedback"
			description="What students said about your tutorials. Answers are anonymous."
			breadcrumbs={[
				{ name: "Dashboard", redirect: PATH.DASHBOARD, isClickable: true },
				{ name: "Feedback", redirect: PATH.TUTOR_FEEDBACK, isClickable: false },
			]}
		>
			{tutorials.isError ? (
				<DashboardError
					message={tutorials.error.message}
					onRetry={() => tutorials.refetch()}
				/>
			) : tutorials.isLoading ? (
				<div
					className="h-44 animate-pulse rounded-xl bg-gray-100"
					aria-busy="true"
				/>
			) : rows.length === 0 ? (
				<div className="rounded-xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
					<Typography className="text-sm text-gray-400">
						No tutorials yet.
					</Typography>
				</div>
			) : (
				<ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white">
					{rows.map(({ tutorial, summary }) => (
						<Row
							key={tutorial.id}
							tutorial={tutorial}
							loading={tutorial.show_feedback && summary.isLoading}
							count={summary.data?.count}
							rating={
								summary.data
									? (summary.data.avg_delivery +
											summary.data.avg_interactive +
											summary.data.avg_learn_again) /
										3
									: undefined
							}
						/>
					))}
				</ul>
			)}
		</PageTemplate>
	);
}
