"use client";

import FormControlLabel from "@mui/material/FormControlLabel";
import Switch from "@mui/material/Switch";
import * as React from "react";
import Button from "@/components/button/Button";
import { type Meeting, toLocalInput } from "@/types/meeting";
import { useHomeworkSettingsMutation } from "../_hooks/useMeetingQuery";

function Toggle({
	label,
	hint,
	checked,
	disabled,
	onChange,
}: {
	label: string;
	hint?: string;
	checked: boolean;
	disabled?: boolean;
	onChange: (value: boolean) => void;
}) {
	return (
		<div>
			<FormControlLabel
				label={label}
				sx={{
					m: 0,
					gap: 1,
					"& .MuiFormControlLabel-label": { fontWeight: 500, fontSize: 14 },
				}}
				control={
					<Switch
						checked={checked}
						disabled={disabled}
						onChange={(e) => onChange(e.target.checked)}
					/>
				}
			/>
			{hint && <p className="ml-14 text-xs text-gray-500">{hint}</p>}
		</div>
	);
}

/** Homework rules the tutor can change in place: deadline, answer types and editing. */
export default function HomeworkSettingsCard({
	meeting,
}: {
	meeting: Meeting;
}) {
	const save = useHomeworkSettingsMutation(meeting.id);
	const saved = toLocalInput(meeting.homework_deadline);
	const [deadline, setDeadline] = React.useState(saved);
	React.useEffect(() => setDeadline(saved), [saved]);

	const text = meeting.homework_allow_text;
	const file = meeting.homework_allow_file;
	const busy = save.isPending;

	return (
		<section className="rounded-xl border border-gray-200 bg-white">
			<h2 className="border-b border-gray-100 px-5 py-4 text-base font-semibold text-gray-900">
				Settings
			</h2>
			<div className="flex flex-col gap-3 px-5 py-4">
				<div>
					<label
						htmlFor="hw-deadline"
						className="mb-1.5 block text-sm font-medium text-gray-800"
					>
						Deadline
					</label>
					<input
						id="hw-deadline"
						type="datetime-local"
						value={deadline}
						onChange={(e) => setDeadline(e.target.value)}
						disabled={busy}
						className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus-visible:outline-2 focus-visible:outline-brand-600"
					/>
					<div className="mt-2 flex flex-wrap justify-end gap-2">
						{saved && (
							<Button
								variant="outline"
								size="sm"
								disabled={busy}
								onClick={() => save.mutate({ homework_deadline: "" })}
							>
								Remove deadline
							</Button>
						)}
						<Button
							variant="brand"
							size="sm"
							disabled={busy || deadline === "" || deadline === saved}
							isLoading={busy}
							onClick={() =>
								save.mutate({
									homework_deadline: new Date(deadline).toISOString(),
								})
							}
						>
							Save deadline
						</Button>
					</div>
					<p className="mt-1 text-xs text-gray-500">
						After it, students can no longer submit or change their work.
					</p>
				</div>

				<Toggle
					label="Text answer"
					checked={text}
					disabled={busy || (text && !file)}
					onChange={(v) => save.mutate({ homework_allow_text: v })}
					hint={text && !file ? "Keep one answer type on." : undefined}
				/>
				<Toggle
					label="File upload"
					checked={file}
					disabled={busy || (file && !text)}
					onChange={(v) => save.mutate({ homework_allow_file: v })}
					hint={file && !text ? "Keep one answer type on." : undefined}
				/>
				<Toggle
					label="Students can edit"
					checked={meeting.homework_allow_edit}
					disabled={busy}
					onChange={(v) => save.mutate({ homework_allow_edit: v })}
					hint="A graded answer is always final, unless you ask for changes."
				/>
			</div>
		</section>
	);
}
