"use client";

import * as React from "react";
import toast from "react-hot-toast";
import { openInNewTab } from "@/lib/openInTab";
import { fetchAttachmentDownload } from "@/services/api/main/attachment";
import type { Attachment } from "@/types/attachment";

/**
 * Opens any attachment in a new tab (never a download). A type the browser cannot show
 * (for example a presentation) is handed to the browser as is.
 */
export function useAttachmentOpener() {
	const [busyId, setBusyId] = React.useState<string | null>(null);

	const open = React.useCallback(async (a: Attachment) => {
		setBusyId(a.id);
		try {
			await openInNewTab(
				async () => (await fetchAttachmentDownload(a.id, true)).url,
			);
		} catch (e) {
			toast.error(e instanceof Error ? e.message : "Could not open the file.");
		} finally {
			setBusyId(null);
		}
	}, []);

	return { open, busyId };
}
