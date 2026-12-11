export type Meeting = {
	id: string;
	tutorial_id: string;
	title: string;
	/** ISO timestamp; the first 10 characters are the date. */
	date: string;
	youtube_link: string;
	/** ISO timestamp; read the wall time with `timeOf`. */
	time_start: string;
	time_end: string;
	is_done: boolean;
	marks: string;
	has_homework: boolean;
	text_homework: string;
	/** ISO timestamp, or null for no deadline. After it, submissions are locked. */
	homework_deadline: string | null;
	homework_allow_text: boolean;
	homework_allow_file: boolean;
	/** May a student change or withdraw a submission once made. */
	homework_allow_edit: boolean;
	created_at: string;
	updated_at: string;
};

import z from "zod";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export const meetingFormSchema = z
	.object({
		title: z.string().trim().min(1, "Title is required").max(100),
		date: z.string().min(1, "Date is required"),
		time_start: z.string().regex(HHMM, "Start time is required"),
		time_end: z.string().regex(HHMM, "End time is required"),
		youtube_link: z
			.string()
			.max(100, "At most 100 characters")
			.refine(
				(v) => v === "" || /^https?:\/\/\S+$/.test(v),
				"Enter a full link, starting with https://",
			),
		marks: z.string().max(255, "At most 255 characters"),
		has_homework: z.boolean(),
		text_homework: z.string().max(255, "At most 255 characters"),
		/** Local "YYYY-MM-DDTHH:mm" from a datetime-local input; empty for no deadline. */
		homework_deadline: z.string(),
		homework_allow_text: z.boolean(),
		homework_allow_file: z.boolean(),
		homework_allow_edit: z.boolean(),
		is_done: z.boolean(),
	})
	.refine(
		(d) => !d.has_homework || d.homework_allow_text || d.homework_allow_file,
		{
			path: ["homework_allow_text"],
			message: "Allow a text answer, a file, or both",
		},
	)
	.refine(
		(d) =>
			!HHMM.test(d.time_start) ||
			!HHMM.test(d.time_end) ||
			d.time_end > d.time_start,
		{
			path: ["time_end"],
			message: "End time must be after the start time",
		},
	);

export type MeetingFormValues = z.infer<typeof meetingFormSchema>;

/** The body the API takes: the deadline as an ISO timestamp, empty for none. */
export const toMeetingPayload = (v: MeetingFormValues) => ({
	...v,
	text_homework: v.has_homework ? v.text_homework : "",
	homework_deadline:
		v.has_homework && v.homework_deadline
			? new Date(v.homework_deadline).toISOString()
			: "",
});

/** ISO timestamp -> value for a datetime-local input, in the browser's time zone. */
export const toLocalInput = (iso: string | null) => {
	if (!iso) return "";
	const d = new Date(iso);
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
