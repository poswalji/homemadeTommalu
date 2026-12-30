import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface AdminPauseModalProps {
    minDate?: string;
    maxDate?: string;
    unavailable?: string[];
    isOpen: boolean;
    onClose: () => void;
    onSave: (date: string, reason: string) => Promise<void>;
}

export function AdminPauseModal({
    minDate, maxDate, unavailable,
    isOpen,
    onClose,
    onSave
}: AdminPauseModalProps) {
    const [date, setDate] = useState<string>("");
    const [reason, setReason] = useState<string>("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setDate("");
            setReason("");
        }
    }, [isOpen]);

    const invalid = !date || !!(minDate && date < minDate) || !!(maxDate && date > maxDate) || !!unavailable?.includes(date);
    const handleSave = async () => {
        if (invalid || loading) return;
        try {
            setLoading(true);
            await onSave(date, reason);
            onClose();
        } catch (error) {
            console.error("Failed to add pause", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-h-[94dvh] overflow-y-auto overscroll-contain [overflow-wrap:anywhere] [&_input]:min-h-11 [&_input]:min-w-0 [&_input]:text-base [&_select]:min-h-11 [&_select]:text-base [&_textarea]:text-base [&_button]:min-h-11 [&>button]:w-11 [&>button]:grid [&>button]:place-items-center [&>button]:top-1 [&>button]:right-1 w-[calc(100%-1rem)] rounded-2xl p-4 sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="pr-8 text-left">Add Manual Pause Day</DialogTitle>
                    <DialogDescription>
                        Manually pause the subscription for a specific date. This will automatically extend the subscription end date by 1 day.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                        <Label htmlFor="pause-date">Pause Date <span className="text-red-500">*</span></Label>
                        <Input
                            id="pause-date"
                            type="date" min={minDate} max={maxDate}
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="pause-reason">Reason (Optional)</Label>
                        <Textarea
                            id="pause-reason"
                            placeholder="e.g., Customer requested on call"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            rows={3}
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="secondary" onClick={onClose} disabled={loading}>
                        Cancel
                    </Button>
                    {date && invalid && <p role="alert" className="text-sm text-red-700">Choose an unused date within the plan, today or later.</p>}
                    <Button onClick={handleSave} disabled={loading || invalid}>
                        {loading ? "Adding..." : "Add Pause"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
