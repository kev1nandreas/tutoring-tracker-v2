import { addToast } from "@heroui/toast";

/**
 * App-wide toasts, shown by HeroUI from the top right. Keeps the small API the app
 * already uses: `toast("...")`, `toast.success("...")`, `toast.error("...")`.
 */
const show = (
	message: string,
	color: "default" | "success" | "danger",
	timeout: number,
) =>
	addToast({
		title: message,
		color,
		variant: "flat",
		radius: "sm",
		timeout,
		shouldShowTimeoutProgress: true,
	});

const toast = Object.assign(
	(message: string) => show(message, "default", 4000),
	{
		success: (message: string) => show(message, "success", 4000),
		// errors stay a little longer so they can be read
		error: (message: string) => show(message, "danger", 6000),
	},
);

export default toast;
