import { ApiError } from "@/lib/errors";
import { del, get, post, put } from "@/services/api/main/call";
import { MAIN_ENDPOINT } from "@/services/api/main/endpoint";
import type { MainResponse, PaginatedMainResponse } from "@/types/api";
import type { UploadTicket } from "@/types/attachment";
import type { Submission } from "@/types/submission";

/** Submissions of one meeting, oldest first (up to 100). */
export async function fetchMeetingSubmissions(meetingId: string) {
	const { OK, Kind, StatusCode } = await get<PaginatedMainResponse<Submission>>(
		MAIN_ENDPOINT.Meeting.Submissions(meetingId),
		{ page: 1, page_size: 100, sort: "created_at", order: "asc" },
	);
	const response = Kind as PaginatedMainResponse<Submission>;

	if (!OK) {
		throw new ApiError(
			response?.error || response?.message || "Failed to load submissions.",
			StatusCode,
		);
	}
	return response.data ?? [];
}

export async function gradeSubmission(
	id: string,
	grade: number,
	feedback: string,
) {
	const { OK, Kind, StatusCode } = await put<MainResponse<Submission>>(
		MAIN_ENDPOINT.Submission.Grade(id),
		{
			grade,
			feedback,
		},
	);
	const response = Kind as MainResponse<Submission>;

	if (!OK) {
		throw new ApiError(
			response?.error || response?.message || "Failed to save the grade.",
			StatusCode,
		);
	}
	return response.data;
}

function fail(Kind: unknown, StatusCode: number, fallback: string): never {
	const r = Kind as MainResponse | undefined;
	throw new ApiError(r?.error || r?.message || fallback, StatusCode);
}

/** The signed-in student's own submission for a meeting, or null. */
export async function fetchMySubmission(meetingId: string) {
	const items = await fetchMeetingSubmissions(meetingId);
	return items[0] ?? null;
}

/** Ticket to upload the one file of a submission straight to storage. */
export async function requestSubmissionUpload(
	meetingId: string,
	file: { name: string; size: number },
) {
	const { OK, Kind, StatusCode } = await post<MainResponse<UploadTicket>>(
		MAIN_ENDPOINT.Meeting.SubmissionUploadUrl(meetingId),
		{ name: file.name, size: file.size },
	);
	if (!OK) fail(Kind, StatusCode, "Could not start the upload.");
	return (Kind as MainResponse<UploadTicket>).data as UploadTicket;
}

export type SubmitPayload = {
	answer: string;
	/** A file just uploaded with a ticket. */
	file?: { key: string; name: string };
	/** Keep the file of the current submission. */
	keep_file?: boolean;
};

/** Create the student's submission, or replace it (the server decides if that is allowed). */
export async function submitHomework(meetingId: string, body: SubmitPayload) {
	const { OK, Kind, StatusCode } = await post<MainResponse<Submission>>(
		MAIN_ENDPOINT.Meeting.Submissions(meetingId),
		body,
	);
	if (!OK) fail(Kind, StatusCode, "Could not submit your homework.");
	return (Kind as MainResponse<Submission>).data as Submission;
}

/** Tutor: ask the student for a new version. Reopens the submission and clears its grade. */
export async function requestSubmissionChanges(id: string, note: string) {
	const { OK, Kind, StatusCode } = await put<MainResponse<Submission>>(
		MAIN_ENDPOINT.Submission.RequestChanges(id),
		{ note },
	);
	if (!OK) fail(Kind, StatusCode, "Could not ask for changes.");
	return (Kind as MainResponse<Submission>).data as Submission;
}

export async function deleteSubmission(id: string) {
	const { OK, Kind, StatusCode } = await del<MainResponse>(
		MAIN_ENDPOINT.Submission.Detail(id),
	);
	if (!OK) fail(Kind, StatusCode, "Could not withdraw your submission.");
}

export type SubmissionDownload = {
	url: string;
	name: string;
	content_type: string;
	inline: boolean;
};

export async function fetchSubmissionDownload(id: string, inline: boolean) {
	const { OK, Kind, StatusCode } = await get<MainResponse<SubmissionDownload>>(
		MAIN_ENDPOINT.Submission.Download(id),
		{ inline },
	);
	if (!OK) fail(Kind, StatusCode, "Could not open the file.");
	return (Kind as MainResponse<SubmissionDownload>).data as SubmissionDownload;
}
