import Dialog from "@mui/material/Dialog";
import { AlertTriangle, HelpCircle, X } from "lucide-react";
import Button from "@/components/button/Button";

export default function ConfirmationDialog({
	isOpen,
	setIsOpen,
	message,
	onConfirm,
	confirmLabel = "Confirm",
	cancelLabel = "Cancel",
	confirmVariant = "brand",
}: {
	isOpen: boolean;
	setIsOpen: (open: boolean) => void;
	message: string;
	onConfirm: () => void;
	confirmLabel?: string;
	cancelLabel?: string;
	confirmVariant?: "brand" | "red";
}) {
	const danger = confirmVariant === "red";
	const Icon = danger ? AlertTriangle : HelpCircle;

	return (
		<Dialog
			open={isOpen}
			onClose={() => setIsOpen(false)}
			maxWidth="xs"
			fullWidth
		>
			<button
				type="button"
				onClick={() => setIsOpen(false)}
				aria-label="Close"
				className="absolute top-3 right-3 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-brand-600"
			>
				<X size={18} aria-hidden />
			</button>

			<div className="flex flex-col items-center px-6 pt-8 pb-2 text-center">
				<span
					aria-hidden
					className={
						danger
							? "flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600 ring-8 ring-red-50/60"
							: "flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-8 ring-brand-50/60"
					}
				>
					<Icon size={26} />
				</span>
				<p className="mt-5 text-base leading-relaxed font-medium break-words text-gray-900">
					{message}
				</p>
			</div>

			<div className="grid grid-cols-2 gap-3 px-6 pt-4 pb-6">
				<Button onClick={() => setIsOpen(false)} variant="outline">
					{cancelLabel}
				</Button>
				<Button
					onClick={() => {
						onConfirm();
						setIsOpen(false);
					}}
					variant={confirmVariant}
				>
					{confirmLabel}
				</Button>
			</div>
		</Dialog>
	);
}
