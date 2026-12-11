import { ApiError } from "@/lib/errors";
import { get } from "@/services/api/main/call";
import { MAIN_ENDPOINT } from "@/services/api/main/endpoint";
import type { PaginatedMainResponse } from "@/types/api";
import type { Job } from "@/types/job";

export type JobListParams = { page: number; pageSize: number };

/** Background job runs, newest first. Admins only. */
export async function fetchJobs({ page, pageSize }: JobListParams) {
	const { OK, Kind, StatusCode } = await get<PaginatedMainResponse<Job>>(
		MAIN_ENDPOINT.Job.List,
		{ page, page_size: pageSize, sort: "created_at", order: "desc" },
	);
	const response = Kind as PaginatedMainResponse<Job>;
	if (!OK) {
		throw new ApiError(
			response?.error || response?.message || "Failed to load jobs.",
			StatusCode,
		);
	}
	return { items: response.data ?? [], meta: response.meta };
}
