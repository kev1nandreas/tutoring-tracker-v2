/**
 * Opens a file in a new browser tab, never as a download. The tab is opened inside the
 * click, before the link is fetched, so popup blockers allow it; then it is pointed at the
 * link. If the link cannot be fetched the empty tab is closed and the error is rethrown.
 */
export async function openInNewTab(getUrl: () => Promise<string>) {
	const tab = window.open("", "_blank");
	if (tab) tab.opener = null;
	try {
		const url = await getUrl();
		if (tab) tab.location.href = url;
		else window.open(url, "_blank", "noopener,noreferrer");
	} catch (e) {
		tab?.close();
		throw e;
	}
}
