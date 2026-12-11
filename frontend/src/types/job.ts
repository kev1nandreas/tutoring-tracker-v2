export type Job = {
	id: string;
	is_success: boolean;
	messages: string;
	/** ISO timestamp of when the run started. */
	start_time: string;
	/** Duration of the run in milliseconds. */
	end_time: number;
	created_at: string;
};
