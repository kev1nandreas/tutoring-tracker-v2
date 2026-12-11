import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/errors";
import {
	fetchMeeting,
	type HomeworkSettingsPatch,
	updateHomeworkSettings,
} from "@/services/api/main/meeting";

export const useMeetingQuery = (meetingId: string) =>
	useQuery({
		queryKey: ["meeting", meetingId],
		queryFn: () => fetchMeeting(meetingId),
		// a missing meeting will not appear on retry
		retry: (count, error) =>
			!(error instanceof ApiError && error.status === 404) && count < 2,
	});

/** Save homework rules from the homework page; refreshes the meeting and its lists. */
export const useHomeworkSettingsMutation = (meetingId: string) => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (patch: HomeworkSettingsPatch) =>
			updateHomeworkSettings(meetingId, patch),
		onSuccess: () => {
			toast.success("Homework settings saved.");
			queryClient.invalidateQueries({ queryKey: ["meeting", meetingId] });
			queryClient.invalidateQueries({ queryKey: ["tutorial"] });
		},
		onError: (e: Error) => toast.error(e.message),
	});
};
