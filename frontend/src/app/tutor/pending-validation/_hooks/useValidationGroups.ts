import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
	fetchValidationGroups,
	type ValidationGroupParams,
} from "@/services/api/main/validation";

/** How often the page checks for new enrollment requests (the sidebar badge polls too). */
const POLL_MS = 10_000;

export const useValidationGroups = (params: ValidationGroupParams) =>
	useQuery({
		queryKey: ["pending-validations", params],
		queryFn: () => fetchValidationGroups(params),
		placeholderData: keepPreviousData,
		refetchInterval: POLL_MS,
	});
