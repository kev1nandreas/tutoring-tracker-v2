import type { Metadata } from "next";
import StudentHomeworkPage from "./_components/StudentHomeworkPage";

export const metadata: Metadata = {
	title: "Homework",
	description: "Read the homework and submit your answer.",
};

export default async function HomeworkPage({
	params,
}: {
	params: Promise<{ id: string; meetingId: string }>;
}) {
	const { id, meetingId } = await params;
	return <StudentHomeworkPage tutorialId={id} meetingId={meetingId} />;
}
