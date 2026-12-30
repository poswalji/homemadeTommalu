import { dateInput } from "@/components/admin/homemade/subscription-ui";
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";


interface EditSubscriptionPeriodModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (startDate: string, endDate: string) => Promise<void>;
    currentStartDate: string | Date;
    currentEndDate: string | Date;
}

export function EditSubscriptionPeriodModal({
    isOpen,
    onClose,
    onSave,
    currentStartDate,
    currentEndDate
}: EditSubscriptionPeriodModalProps) {
    const [startDate, setStartDate] = useState<string>("");
    const [endDate, setEndDate] = useState<string>("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setStartDate(dateInput(currentStartDate));
            setEndDate(dateInput(currentEndDate));
        }
    }, [isOpen, currentStartDate, currentEndDate]);

    const handleSave = async () => {
        try {
            setLoading(true);
            await onSave(startDate, endDate);
            onClose();
        } catch (error) {
            console.error("Failed to save period", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-h-[94dvh] overflow-y-auto overscroll-contain [overflow-wrap:anywhere] [&_input]:min-h-11 [&_input]:min-w-0 [&_input]:text-base [&_select]:min-h-11 [&_select]:text-base [&_textarea]:text-base [&_button]:min-h-11 [&>button]:w-11 [&>button]:grid [&>button]:place-items-center [&>button]:top-1 [&>button]:right-1 w-[calc(100%-1rem)] rounded-2xl p-4 sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="pr-8 text-left">Update Subscription Validity</DialogTitle>
                    <DialogDescription>
                        Extend or reduce the subscription duration. Changes apply to future deliveries.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid items-center gap-2">
                        <Label htmlFor="start-date" className="text-left">
                            Start Date
                        </Label>
                        <Input
                            id="start-date"
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full"
                        />
                    </div>
                    <div className="grid items-center gap-2">
                        <Label htmlFor="end-date" className="text-left">
                            End Date
                        </Label>
                        <Input
                            id="end-date" min={startDate}
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full"
                        />
                    </div>
                </div>
                {endDate && startDate && endDate < startDate && <p role="alert" className="text-sm text-red-700">End date must be on or after start date.</p>}
                <DialogFooter>
                    <Button variant="secondary" onClick={onClose} disabled={loading}>
                        Cancel
                    </Button>
                    <Button onClick={handleSave} disabled={loading || !startDate || !endDate || endDate < startDate}>
                        {loading ? "Saving..." : "Save Changes"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
