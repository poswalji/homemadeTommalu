import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface EditSubscriptionPriceModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (newPrice: number) => Promise<void>;
    currentPrice: number;
}

export function EditSubscriptionPriceModal({
    isOpen,
    onClose,
    onSave,
    currentPrice
}: EditSubscriptionPriceModalProps) {
    const [price, setPrice] = useState<number | string>("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setPrice(currentPrice);
        }
    }, [isOpen, currentPrice]);

    const handleSave = async () => {
        try {
            setLoading(true);
            await onSave(Number(price));
            onClose();
        } catch (error) {
            console.error("Failed to save price", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-h-[94dvh] overflow-y-auto overscroll-contain [overflow-wrap:anywhere] [&_input]:min-h-11 [&_input]:min-w-0 [&_input]:text-base [&_select]:min-h-11 [&_select]:text-base [&_textarea]:text-base [&_button]:min-h-11 [&>button]:w-11 [&>button]:grid [&>button]:place-items-center [&>button]:top-1 [&>button]:right-1 w-[calc(100%-1rem)] rounded-2xl p-4 sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="pr-8 text-left">Update Subscription Price</DialogTitle>
                    <DialogDescription>
                        Update the subscription price. This change will be logged.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid items-center gap-2">
                        <Label htmlFor="price" className="text-left">
                            Price (₹)
                        </Label>
                        <Input
                            id="price" min="0"
                            type="number"
                            value={price}
                            onChange={(e) => setPrice(e.target.value)}
                            className="w-full"
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="secondary" onClick={onClose} disabled={loading}>
                        Cancel
                    </Button>
                    <Button onClick={handleSave} disabled={loading || String(price).trim()==='' || !Number.isFinite(Number(price)) || Number(price)<0}>
                        {loading ? "Saving..." : "Update Price"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
