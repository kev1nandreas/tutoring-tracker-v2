"use client";

import { ArrowLeft, CalendarDays, NotebookPen } from "lucide-react";
import Link from "next/link";
import DashboardError from "@/components/dashboard/DashboardError";
import Typography from "@/components/Typography";
import { ApiError } from "@/lib/errors";
import { PATH } from "@/shared/path";
import StudentHomework from "../../../../_components/StudentHomework";
import { useMyTutorialMeetings } from "../../../../_hooks/useMyTutorialDetail";

const longDate = (iso: string) =>
	new Intl.DateTimeFormat("en-GB", {
		weekday: "long",
		day: "numeric",
		month: "long",
		year: "numeric",
	}).format(new Date(`${iso.slice(0, 10)}T00:00:00`));

type Props = { tutorialId: string; meetingId: string };

export default function StudentHomeworkPage({ tutorialId, meetingId }: Props) {
	const { data, isLoading, isError, error, refetch } =
		useMyTutorialMeetings(tutorialId);
	const meeting = data?.find((m) => m.id === meetingId);

	const back = (
		<Link
			href={`${PATH.STUDENT_TUTORIALS}/${tutorialId}`}
			className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600"
		>
			<ArrowLeft size={14} aria-hidden /> Back to the tutorial
		</Link>
	);

	if (isError) {
		const notFound = error instanceof ApiError && error.status === 404;
		return (
			<div className="flex flex-col gap-4">
				{back}
				{notFound ? (
					<Typography className="text-sm text-gray-500">
						Tutorial not found, or you have not been accepted into it yet.
					</Typography>
				) : (
					<DashboardError message={error.message} onRetry={() => refetch()} />
				)}
			</div>
		);
	}

	if (isLoading) {
		return (
			<div className="flex flex-col gap-4">
				{back}
				<div
					className="h-44 animate-pulse rounded-xl bg-gray-100"
					aria-busy="true"
				/>
			</div>
		);
	}

	if (!meeting || !meeting.has_homework) {
		return (
			<div className="flex flex-col gap-4">
				{back}
				<div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
					<Typography weight="semibold" className="text-lg text-gray-900">
						{meeting ? "No homework for this meeting" : "Meeting not found"}
					</Typography>
					<Typography className="max-w-sm text-sm text-gray-500">
						{meeting
							? "The tutor has not set any homework here."
							: "It may have been removed from this tutorial."}
					</Typography>
				</div>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-4">
			{back}
			<header className="bg-graph rounded-xl border border-[#d8e0f0] px-6 py-5">
				<p className="flex items-center gap-2 text-xs font-medium text-brand-800">
					<NotebookPen size={14} aria-hidden /> Homework
				</p>
				<h1 className="mt-1 text-xl font-bold break-words text-brand-950">
					{meeting.title}
				</h1>
				<p className="mt-1 flex items-center gap-1.5 text-sm text-gray-600">
					<CalendarDays size={14} aria-hidden /> {longDate(meeting.date)}
				</p>
			</header>
			<section className="max-w-3xl rounded-xl border border-gray-200 bg-white p-6">
				<StudentHomework meeting={meeting} />
			</section>
		</div>
	);
}
