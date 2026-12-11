import type { Metadata } from "next";
import FeedbackOverview from "./_components/FeedbackOverview";

export const metadata: Metadata = {
	title: "Feedback",
	description: "What students said about your tutorials.",
};

export default function FeedbackPage() {
	return <FeedbackOverview />;
}
