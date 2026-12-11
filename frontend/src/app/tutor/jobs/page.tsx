import type { Metadata } from "next";
import JobsView from "./_components/JobsView";

export const metadata: Metadata = {
	title: "Jobs",
	description: "Background job runs.",
};

export default function JobsPage() {
	return <JobsView />;
}
