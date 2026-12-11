"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Lock, Paperclip, Pencil, Trash2, X } from "lucide-react";
import * as React from "react";
import toast from "react-hot-toast";
import Button from "@/components/button/Button";
import { formatBytes } from "@/lib/helper";
import { openInNewTab } from "@/lib/openInTab";
import { uploadToStorage } from "@/lib/uploadToStorage";
import {
	deleteSubmission,
	fetchMySubmission,
	fetchSubmissionDownload,
	requestSubmissionUpload,
	submitHomework,
} from "@/services/api/main/submission";
import { attachmentProblem } from "@/types/attachment";
import type { StudentMeeting } from "@/types/student-meeting";
import type { Submission } from "@/types/submission";

/** Mirrors the backend limit for a submitted file. */
const MAX_FILE_BYTES = 50 * 1024 * 1024;

const mySubmissionKey = (meetingId: string) =>
	["meeting", meetingId, "my-submission"] as const;

const fullDate = (iso: string) =>
	new Intl.DateTimeFormat("en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	}).format(new Date(iso));

/** Why the file cannot be submitted, or null. Homework files are checked like "other" files. */
const fileProblem = (file: File) =>
	attachmentProblem(file, "other") ??
	(file.size > MAX_FILE_BYTES
		? `Too large. At most ${MAX_FILE_BYTES / 1024 / 1024} MB.`
		: null);

function SavedFile({ submission }: { submission: Submission }) {
	const [busy, setBusy] = React.useState(false);
	const open = async () => {
		setBusy(true);
		try {
			await openInNewTab(
				async () => (await fetchSubmissionDownload(submission.id, true)).url,
			);
		} catch (e) {
			toast.error(e instanceof Error ? e.message : "Could not open the file.");
		} finally {
			setBusy(false);
		}
	};
	return (
		<button
			type="button"
			onClick={open}
			disabled={busy}
			className="inline-flex max-w-full items-center gap-1.5 text-sm text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-60"
		>
			<Download size={14} aria-hidden className="shrink-0" />
			<span className="truncate">{submission.file_name}</span>
			<span className="shrink-0 text-xs text-gray-500">
				({formatBytes(submission.file_size)})
			</span>
		</button>
	);
}

type FormProps = {
	meeting: StudentMeeting;
	existing: Submission | null;
	onDone: () => void;
	onCancel?: () => void;
};

function SubmissionForm({ meeting, existing, onDone, onCancel }: FormProps) {
	const queryClient = useQueryClient();
	const [answer, setAnswer] = React.useState(existing?.answer ?? "");
	const [file, setFile] = React.useState<File | null>(null);
	const [keepFile, setKeepFile] = React.useState(Boolean(existing?.has_file));
	const [progress, setProgress] = React.useState<number | null>(null);
	const inputRef = React.useRef<HTMLInputElement>(null);

	const problem = file ? fileProblem(file) : null;
	const hasFile = file !== null || (keepFile && existing?.has_file);
	const canSend =
		(answer.trim() !== "" || hasFile) && !problem && progress === null;

	const mutation = useMutation({
		mutationFn: async () => {
			let uploaded: { key: string; name: string } | undefined;
			if (file) {
				const ticket = await requestSubmissionUpload(meeting.id, file);
				setProgress(0);
				await uploadToStorage(ticket, file, (loaded) =>
					setProgress(Math.round((loaded / file.size) * 100)),
				);
				uploaded = { key: ticket.key, name: file.name };
			}
			return submitHomework(meeting.id, {
				answer: meeting.homework_allow_text ? answer.trim() : "",
				file: uploaded,
				keep_file: !file && keepFile,
			});
		},
		onSuccess: () => {
			toast.success(existing ? "Submission updated." : "Homework submitted.");
			queryClient.invalidateQueries({
				queryKey: mySubmissionKey(meeting.id),
			});
			queryClient.invalidateQueries({ queryKey: ["dashboard", "student"] });
			onDone();
		},
		onError: (e: Error) => toast.error(e.message),
		onSettled: () => setProgress(null),
	});

	return (
		<form
			className="mt-3 flex flex-col gap-3"
			onSubmit={(e) => {
				e.preventDefault();
				if (canSend) mutation.mutate();
			}}
		>
			{meeting.homework_allow_text && (
				<div>
					<label
						htmlFor="hw-answer"
						className="mb-1.5 block text-sm font-medium text-gray-800"
					>
						Your answer
					</label>
					<textarea
						id="hw-answer"
						rows={5}
						maxLength={10000}
						value={answer}
						onChange={(e) => setAnswer(e.target.value)}
						disabled={mutation.isPending}
						className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:bg-gray-50"
					/>
				</div>
			)}

			{meeting.homework_allow_file && (
				<div>
					<span className="mb-1.5 block text-sm font-medium text-gray-800">
						File (one file)
					</span>
					<input
						ref={inputRef}
						type="file"
						className="sr-only"
						aria-label="Choose a file"
						onChange={(e) => {
							setFile(e.target.files?.[0] ?? null);
							e.target.value = "";
						}}
					/>
					{file ? (
						<div className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm">
							<span className="truncate">
								{file.name}{" "}
								<span className="text-xs text-gray-500">
									({formatBytes(file.size)})
								</span>
							</span>
							<button
								type="button"
								onClick={() => setFile(null)}
								disabled={mutation.isPending}
								aria-label="Remove the chosen file"
								className="shrink-0 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
							>
								<X size={16} aria-hidden />
							</button>
						</div>
					) : keepFile && existing?.has_file ? (
						<div className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm">
							<SavedFile submission={existing} />
							<button
								type="button"
								onClick={() => setKeepFile(false)}
								disabled={mutation.isPending}
								aria-label="Remove the current file"
								className="shrink-0 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
							>
								<X size={16} aria-hidden />
							</button>
						</div>
					) : null}
					{!file && (
						<Button
							type="button"
							variant="outline"
							size="sm"
							leftIcon={Paperclip}
							className="mt-2"
							onClick={() => inputRef.current?.click()}
							disabled={mutation.isPending}
						>
							{keepFile && existing?.has_file ? "Replace file" : "Choose file"}
						</Button>
					)}
					{problem && <p className="mt-1 text-xs text-red-600">{problem}</p>}
					{progress !== null && (
						<p className="mt-1 text-xs text-gray-500">Uploading {progress}%</p>
					)}
				</div>
			)}

			{!meeting.homework_allow_edit && (
				<p className="text-xs text-amber-700">
					You can only submit once. It cannot be changed afterwards.
				</p>
			)}

			<div className="flex justify-end gap-2">
				{onCancel && (
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={onCancel}
						disabled={mutation.isPending}
					>
						Cancel
					</Button>
				)}
				<Button
					type="submit"
					variant="brand"
					size="sm"
					disabled={!canSend}
					isLoading={mutation.isPending}
				>
					{existing ? "Save changes" : "Submit homework"}
				</Button>
			</div>
		</form>
	);
}

/** Homework of one meeting for a student: the task, the deadline, and their own submission. */
export default function StudentHomework({
	meeting,
}: {
	meeting: StudentMeeting;
}) {
	const queryClient = useQueryClient();
	const [editing, setEditing] = React.useState(false);
	const { data: submission, isLoading } = useQuery({
		queryKey: mySubmissionKey(meeting.id),
		queryFn: () => fetchMySubmission(meeting.id),
		enabled: meeting.has_homework,
	});

	const withdraw = useMutation({
		mutationFn: (id: string) => deleteSubmission(id),
		onSuccess: () => {
			toast.success("Submission withdrawn.");
			queryClient.invalidateQueries({
				queryKey: mySubmissionKey(meeting.id),
			});
			queryClient.invalidateQueries({ queryKey: ["dashboard", "student"] });
		},
		onError: (e: Error) => toast.error(e.message),
	});

	if (!meeting.has_homework)
		return (
			<p className="text-sm text-gray-400">No homework for this meeting.</p>
		);

	const deadline = meeting.homework_deadline;
	const locked =
		meeting.homework_locked ||
		(deadline !== null && Date.now() > new Date(deadline).getTime());
	// a graded submission is final; only the tutor asking for changes reopens it
	const graded = submission?.grade != null;
	const reopened = submission?.changes_requested === true;
	const canChange =
		reopened || (!locked && !graded && meeting.homework_allow_edit);

	return (
		<div>
			<p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700">
				{meeting.text_homework ||
					"There is homework, but no instructions were added yet."}
			</p>

			{deadline && (
				<p
					className={`mt-2 flex items-center gap-1.5 text-xs ${locked ? "text-red-600" : "text-gray-500"}`}
				>
					{locked && <Lock size={12} aria-hidden />}
					{locked ? "Closed on " : "Due "}
					{fullDate(deadline)}
				</p>
			)}

			{isLoading ? (
				<p className="mt-3 text-sm text-gray-400">Loading…</p>
			) : submission && !editing ? (
				<div className="mt-3 rounded-lg border border-gray-200 p-3">
					<p className="text-xs text-gray-500">
						Submitted {fullDate(submission.created_at)}
						{submission.updated_at !== submission.created_at &&
							` · edited ${fullDate(submission.updated_at)}`}
					</p>
					{submission.answer && (
						<p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-800">
							{submission.answer}
						</p>
					)}
					{submission.has_file && (
						<div className="mt-2">
							<SavedFile submission={submission} />
						</div>
					)}
					{submission.grade !== null && (
						<p className="mt-3 border-t border-gray-100 pt-2 text-sm">
							<span className="font-semibold text-gray-900">
								Grade: {submission.grade}/100
							</span>
							{submission.feedback && (
								<span className="mt-1 block whitespace-pre-wrap text-gray-600">
									{submission.feedback}
								</span>
							)}
						</p>
					)}
					{reopened && (
						<p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
							<span className="font-semibold">
								Your tutor asked for changes.
							</span>{" "}
							<span className="whitespace-pre-wrap break-words">
								{submission.changes_note}
							</span>
						</p>
					)}
					{canChange ? (
						<div className="mt-3 flex justify-end gap-2">
							<Button
								variant="outline"
								size="sm"
								leftIcon={Trash2}
								onClick={() => withdraw.mutate(submission.id)}
								isLoading={withdraw.isPending}
							>
								Withdraw
							</Button>
							<Button
								variant="brand"
								size="sm"
								leftIcon={Pencil}
								onClick={() => setEditing(true)}
							>
								Edit
							</Button>
						</div>
					) : (
						<p className="mt-3 flex items-center gap-1.5 text-xs text-gray-500">
							<Lock size={12} aria-hidden />
							{graded
								? "Graded, so it can no longer be changed. Your tutor can ask for changes."
								: locked
									? "The deadline has passed."
									: "The tutor does not allow changes."}
						</p>
					)}
				</div>
			) : locked && !reopened ? (
				<p className="mt-3 rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-500">
					The deadline has passed. Submissions are closed.
				</p>
			) : (
				<SubmissionForm
					meeting={meeting}
					existing={submission ?? null}
					onDone={() => setEditing(false)}
					onCancel={submission ? () => setEditing(false) : undefined}
				/>
			)}
		</div>
	);
}
