"use client";

import React, { useEffect, useState, useMemo, useRef } from 'react';
import Image from 'next/image';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { format, addDays, subDays } from 'date-fns';
import { 
    Loader2, 
    Save, 
    Utensils, 
    Share2, 
    Sparkles, 
    Edit3, 
    RotateCcw, 
    Calendar as CalendarIcon, 
    Clock, 
    CheckCircle2, 
    AlertCircle, 
    Sun, 
    Moon, 
    ChefHat, 
    Flame,
    Coffee,
    Eye,
    Check,
    ChevronLeft,
    ChevronRight,
    RefreshCw,
    X,
    Plus,
    Info,
    ShieldAlert
} from 'lucide-react';
import { toast } from 'sonner';
import { useDailyMenu, useUpdateDailyMenu } from '@/hooks/api/use-homemade-food';
import { generateMenuShareText } from '@/utils/menuShare';
import { AiThaliImageModal, matchAiImageForMenu } from './AiThaliImageModal';
import { composeThaliItems, parseCommaItems, extractUniqueItems } from '@/utils/menuComposition';

const POPULAR_LUNCH_SABJIS = ["Aloo Pyaj", "Mix Veg", "Dal Palak", "Rajma", "Lauki Chana Dal", "Gajar Matar", "Aloo Matar"];
const POPULAR_DINNER_SABJIS = ["Sev Tamatar", "Kadhi Pakoda", "Baingan Bharta", "Chole Masala", "Dal Tadka", "Aloo Shimla Mirch"];

const sideKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

function dailySides(value: string) {
    const names = new Map<string, string>();
    for (const item of value.split(',')) {
        const key = sideKey(item);
        if (key && !names.has(key)) names.set(key, item.trim());
    }
    return names;
}

function DailySides({ lunch, dinner, onChange }: {
    lunch: string;
    dinner: string;
    onChange: (lunch: string, dinner: string) => void;
}) {
    const [draft, setDraft] = useState('');
    const [target, setTarget] = useState('both');
    const meals = { lunch: dailySides(lunch), dinner: dailySides(dinner) };
    const rows = new Map([...meals.dinner, ...meals.lunch]);
    const groups = [
        { label: 'Both meals', keys: [...meals.lunch.keys()].filter(k => meals.dinner.has(k)) },
        { label: 'Lunch only', keys: [...meals.lunch.keys()].filter(k => !meals.dinner.has(k)) },
        { label: 'Dinner only', keys: [...meals.dinner.keys()].filter(k => !meals.lunch.has(k)) },
    ];
    const emit = () => onChange([...meals.lunch.values()].join(', '), [...meals.dinner.values()].join(', '));
    const add = () => {
        const items = dailySides(draft);
        if (!items.size) return;
        for (const [key, name] of items) {
            if (target !== 'dinner' && !meals.lunch.has(key)) meals.lunch.set(key, name);
            if (target !== 'lunch' && !meals.dinner.has(key)) meals.dinner.set(key, name);
        }
        emit();
        setDraft('');
    };

    return (
        <details className="group rounded-xl border border-stone-200 p-3 sm:p-4">
            <summary className="cursor-pointer list-none">
                <span className="flex items-center justify-between text-sm font-bold">
                    Thali ke saath
                    <span className="text-orange-800 group-open:hidden">Edit items</span>
                    <span className="hidden text-orange-800 group-open:inline">Done</span>
                </span>
                <span className="mt-2 grid gap-1 text-sm group-open:hidden">
                    {groups.map(({ label, keys }) => keys.length > 0 && (
                        <span key={label} className="grid grid-cols-[5rem_1fr] gap-2">
                            <span className="text-xs font-medium leading-5 text-stone-500">{label}</span>
                            <span className="min-w-0 break-words text-stone-800">{keys.map(k => rows.get(k)).join(' · ')}</span>
                        </span>
                    ))}
                    {!rows.size && 'No items added'}
                </span>
            </summary>
            <table className="mt-3 w-full table-fixed text-sm">
                <thead><tr className="text-xs">
                    <th className="text-left text-stone-600">Item</th>
                    <th className="w-16 text-orange-800">Lunch</th>
                    <th className="w-16 text-indigo-800">Dinner</th>
                </tr></thead>
                <tbody>
                    {[...rows].map(([key, name]) => (
                        <tr key={key} className="border-b border-stone-100">
                            <th scope="row" className="break-words text-left font-medium">{name}</th>
                            {(['lunch', 'dinner'] as const).map(slot => (
                                <td key={slot}>
                                    <label className="flex h-11 cursor-pointer items-center justify-center">
                                        <input type="checkbox" aria-label={name + ' ' + slot}
                                            className="h-5 w-5 accent-orange-600"
                                            checked={meals[slot].has(key)}
                                            onChange={event => {
                                                if (event.target.checked) meals[slot].set(key, name);
                                                else meals[slot].delete(key);
                                                emit();
                                            }} />
                                    </label>
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            <div className="mt-3 flex flex-wrap gap-2">
                <input className="h-10 min-w-0 basis-full rounded-lg border px-3 text-sm sm:flex-1"
                    aria-label="New side items" placeholder="Dal, Rice, Salad" value={draft}
                    onChange={e => setDraft(e.target.value)}
                    onKeyDown={e => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            add();
                        }
                    }} />
                <select aria-label="Add to" className="h-10 rounded-lg border px-2 text-sm" value={target} onChange={e => setTarget(e.target.value)}>
                    <option value="both">Both meals</option>
                    <option value="lunch">Lunch only</option>
                    <option value="dinner">Dinner only</option>
                </select>
                <button type="button" disabled={!dailySides(draft).size} onClick={add}
                    className="rounded-lg bg-orange-700 px-4 text-sm font-bold text-white disabled:opacity-50">+ Add</button>
            </div>
        </details>
    );
}

const POPULAR_PANEER_SABJIS = [
    "Paneer Butter Masala",
    "Shahi Paneer",
    "Kadhai Paneer",
    "Matar Paneer",
    "Palak Paneer",
    "Paneer Do Pyaza"
];

// Daily Items Checklist Item model for Admin Review & Verification
export interface ThaliChecklistItem {
    id: string;
    name: string;
    checked: boolean;
    tag?: string;
}

export function deduceTag(name: string): string {
    const l = name.toLowerCase();
    if (l.includes('sabji') || l.includes('paneer') || l.includes('aloo') || l.includes('curry') || l.includes('bhindi') || l.includes('matar') || l.includes('gobhi')) return 'Sabji';
    if (l.includes('roti') || l.includes('phulka') || l.includes('chapati') || l.includes('puri') || l.includes('baati')) return 'Roti';
    if (l.includes('dal')) return 'Dal';
    if (l.includes('rice') || l.includes('chawal')) return 'Rice';
    if (l.includes('raita')) return 'Raita';
    if (l.includes('chutney')) return 'Chutney';
    if (l.includes('chach') || l.includes('chhach') || l.includes('lassi')) return 'Beverage';
    if (l.includes('salad') || l.includes('pyaj')) return 'Salad';
    if (l.includes('jamun') || l.includes('sweet') || l.includes('halwa') || l.includes('ladoo') || l.includes('churma')) return 'Sweet';
    if (l.includes('papad') || l.includes('achar')) return 'Extra';
    return 'Item';
}

export function buildChecklistFromSavedOrDefaults(
    savedItems: any,
    fallbackSabji: string,
    fallbackRoti: string,
    fallbackAcc: string,
    fallbackUnique: string = ""
): ThaliChecklistItem[] {
    // If the database already has saved items for this thali, load them as admin-checked
    if (Array.isArray(savedItems) && savedItems.length > 0) {
        return savedItems.map((name, idx) => ({
            id: `saved-${idx}-${String(name).toLowerCase().replace(/[^a-z0-9]/g, '')}`,
            name: String(name).trim(),
            checked: true,
            tag: deduceTag(String(name))
        }));
    }

    // Otherwise build candidate items from the shared daily setup for the admin to review & check
    const list: ThaliChecklistItem[] = [];
    const seen = new Set<string>();

    const addCand = (itemName: string, tag?: string) => {
        const clean = itemName.trim();
        if (!clean) return;
        const key = clean.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!seen.has(key)) {
            seen.add(key);
            list.push({
                id: `cand-${list.length}-${key}`,
                name: clean,
                checked: true,
                tag: tag || deduceTag(clean)
            });
        }
    };

    if (fallbackSabji) addCand(fallbackSabji, 'Sabji');
    if (fallbackRoti) addCand(fallbackRoti, 'Roti');
    parseCommaItems(fallbackAcc).forEach(acc => addCand(acc));
    parseCommaItems(fallbackUnique).forEach(u => addCand(u, 'Special'));
    return list;
}

// Helper to determine if a date is Sunday in Asia/Kolkata timezone
function isSundayInKolkata(d: Date): boolean {
    try {
        const dayName = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Kolkata',
            weekday: 'long'
        }).format(d);
        return dayName === 'Sunday';
    } catch {
        return d.getDay() === 0;
    }
}

// Get today's date normalized in Asia/Kolkata timezone
function getTodayInKolkata(): Date {
    try {
        const now = new Date();
        const formatter = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Kolkata',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });
        const parts = formatter.formatToParts(now);
        const y = Number(parts.find(p => p.type === 'year')?.value || now.getFullYear());
        const m = Number(parts.find(p => p.type === 'month')?.value || (now.getMonth() + 1));
        const d = Number(parts.find(p => p.type === 'day')?.value || now.getDate());
        return new Date(y, m - 1, d, 12, 0, 0);
    } catch {
        const n = new Date();
        return new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12, 0, 0);
    }
}

function parseSafeDate(str: string): Date {
    const parts = str.split('-');
    if (parts.length === 3) {
        return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12, 0, 0);
    }
    return new Date(str);
}

/**
 * ThaliChecklistEditor
 * Provides interactive checklist for daily review:
 * - Admin checks/unchecks individual items daily
 * - Zero automatic blind additions
 * - Fast "+ Add" dish and delete
 * - 1-Click Sync from Daily Shared Menu
 */
function ThaliChecklistEditor({
    title,
    subtitle = "Admin daily check: Items must be checked to be included.",
    items = [],
    accentColor = 'orange',
    onToggle,
    onRemove,
    onCheckAll,
    onSync,
    newItemValue,
    onNewItemChange,
    onAddNewItem
}: {
    title: string;
    subtitle?: string;
    items: ThaliChecklistItem[];
    accentColor?: 'orange' | 'amber' | 'purple';
    onToggle: (id: string) => void;
    onRemove: (id: string) => void;
    onCheckAll: (checked: boolean) => void;
    onSync: () => void;
    newItemValue: string;
    onNewItemChange: (val: string) => void;
    onAddNewItem: () => void;
}) {
    const checkedCount = items.filter(i => i.checked).length;

    const accentClasses = {
        orange: {
            check: "text-orange-600 focus:ring-orange-500",
            activeItem: "bg-orange-50/50 border-orange-200/90 text-stone-900",
            syncText: "text-orange-600 hover:text-orange-700",
            buttonHover: "hover:bg-orange-50 hover:text-orange-700 hover:border-orange-300"
        },
        amber: {
            check: "text-amber-600 focus:ring-amber-500",
            activeItem: "bg-amber-50/50 border-amber-200/90 text-stone-900",
            syncText: "text-amber-700 hover:text-amber-800",
            buttonHover: "hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300"
        },
        purple: {
            check: "text-purple-600 focus:ring-purple-500",
            activeItem: "bg-purple-50/50 border-purple-200/90 text-stone-900",
            syncText: "text-purple-700 hover:text-purple-800",
            buttonHover: "hover:bg-purple-50 hover:text-purple-800 hover:border-purple-300"
        }
    }[accentColor];

    return (
        <div className="space-y-2 pt-2 border-t border-stone-200/80">
            {/* Header with Admin Verification Status Badge */}
            <div className="flex items-center justify-between gap-1">
                <div>
                    <label className="text-xs font-black text-stone-900 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        {title}
                    </label>
                    <p className="text-[10px] text-stone-500 font-medium">
                        {subtitle}
                    </p>
                </div>
                <Badge className={`text-[10px] font-extrabold px-1.5 py-0.5 shrink-0 ${
                    checkedCount > 0 ? "bg-emerald-100 text-emerald-800 border-emerald-300" : "bg-rose-100 text-rose-800 border-rose-300"
                }`}>
                    {checkedCount > 0 ? `✓ ${checkedCount} Checked` : "⚠️ 0 Checked"}
                </Badge>
            </div>

            {/* Quick Actions Row */}
            <div className="flex items-center justify-between text-[11px] text-stone-500 pb-0.5">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => onCheckAll(true)}
                        className={`font-bold hover:underline cursor-pointer ${accentClasses.syncText}`}
                    >
                        Check All
                    </button>
                    <span>•</span>
                    <button
                        type="button"
                        onClick={() => onCheckAll(false)}
                        className="font-medium text-stone-400 hover:text-stone-700 hover:underline cursor-pointer"
                    >
                        Uncheck All
                    </button>
                </div>
                <button
                    type="button"
                    onClick={onSync}
                    className={`flex items-center gap-1 font-bold hover:underline cursor-pointer ${accentClasses.syncText}`}
                    title="Reset this checklist using lunch items and thali defaults"
                >
                    <RotateCcw className="w-3 h-3" />
                    Reset from lunch
                </button>
            </div>

            {/* Checklist Items Container */}
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {items.length === 0 ? (
                    <div className="text-[11px] text-stone-400 p-3 text-center border border-dashed rounded-lg bg-stone-50">
                        No items in checklist. Click <strong>Reset from lunch</strong> or add items below.
                    </div>
                ) : (
                    items.map((item) => (
                        <div
                            key={item.id}
                            onClick={() => onToggle(item.id)}
                            className={`flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer transition-all select-none ${
                                item.checked
                                    ? `${accentClasses.activeItem} shadow-2xs`
                                    : "bg-stone-50/70 border-dashed border-stone-200 text-stone-400"
                            }`}
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <input
                                    type="checkbox"
                                    checked={item.checked}
                                    onChange={() => onToggle(item.id)}
                                    className={`h-3.5 w-3.5 rounded border-stone-300 ${accentClasses.check} cursor-pointer shrink-0`}
                                />
                                <span className={`truncate ${item.checked ? "font-bold text-stone-900" : "line-through text-stone-400"}`}>
                                    {item.name}
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded ${
                                    item.checked ? "bg-white/80 text-stone-700 border border-stone-200/80" : "bg-stone-200 text-stone-400"
                                }`}>
                                    {item.tag || "Item"}
                                </span>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onRemove(item.id);
                                    }}
                                    className="text-stone-300 hover:text-rose-600 p-0.5 rounded cursor-pointer transition-colors"
                                    title="Delete item"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Add Custom Item Input */}
            <div className="flex items-center gap-1.5 pt-1">
                <Input
                    value={newItemValue}
                    onChange={(e) => onNewItemChange(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            onAddNewItem();
                        }
                    }}
                    placeholder="+ Add dish (e.g. Papad, Achar, Jamun)"
                    className="text-xs h-7.5 bg-stone-50/80 focus:bg-white"
                />
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onAddNewItem}
                    className={`h-7.5 text-xs font-bold px-2.5 shrink-0 border-stone-300 ${accentClasses.buttonHover}`}
                >
                    <Plus className="w-3.5 h-3.5 mr-0.5" />
                    Add
                </Button>
            </div>
        </div>
    );
}

export function DailyMenuEditor() {
    // Current date state
    const [date, setDate] = useState<Date>(() => getTodayInKolkata());
    const dateStr = format(date, 'yyyy-MM-dd');

    // Check if the selected date is Sunday in India
    const isSelectedDateSunday = useMemo(() => isSundayInKolkata(date), [date]);

    // Tab state: 'weekday' | 'sunday'
    const [activeTab, setActiveTab] = useState<'weekday' | 'sunday'>(() => 
        isSundayInKolkata(getTodayInKolkata()) ? 'sunday' : 'weekday'
    );

    // Live Preview slot toggle: 'lunch' | 'dinner'
    const [previewSlot, setPreviewSlot] = useState<'lunch' | 'dinner'>('lunch');

    // Update active tab when date selection switches between Sunday and weekday
    useEffect(() => {
        if (isSelectedDateSunday) {
            setActiveTab('sunday');
        } else {
            setActiveTab('weekday');
        }
    }, [isSelectedDateSunday]);

    // Hooks
    const { data: menuData, isLoading: isMenuLoading } = useDailyMenu(dateStr);
    const updateMenu = useUpdateDailyMenu();

    // Default Form State
    const defaultForm = {
        // Section 1: Shared Daily Menu
        lunchSabji: "Aloo Palak",
        dinnerSabji: "Sev Tamatar",
        lunchItemsList: "Dal Tadka, Steamed Rice, Green Salad, Desi Chach",
        dinnerItemsList: "Dal Tadka, Steamed Rice, Green Salad",
        rotiName: "Ghee Roti",
        rotiType: "Ghee Roti",
        rotiQty: 4,
        extraRotiPrice: 10,

        // Section 2: Weekday Three Thalis
        regularPrice: 99,
        regularAvailable: true,
        regularImage: "/thali-regular.jpg",
        regularDinnerImage: "/thali-regular.jpg",
        regularDescription: "Daily comfort meal with home-style goodness",
        regularUniqueItems: "",
        regularChecklist: [
            { id: 'reg-sabji', name: 'Seasonal Sabji', checked: true, tag: 'Sabji' },
            { id: 'reg-roti', name: '4 Ghee Roti', checked: true, tag: 'Roti' },
            { id: 'reg-dal', name: 'Dal Tadka', checked: true, tag: 'Dal' },
            { id: 'reg-rice', name: 'Steamed Rice', checked: true, tag: 'Rice' },
            { id: 'reg-salad', name: 'Green Salad', checked: true, tag: 'Salad' },
            { id: 'reg-chach', name: 'Desi Chach', checked: true, tag: 'Beverage' },
        ] as ThaliChecklistItem[],

        desiPrice: 119,
        desiAvailable: false,
        desiImage: "/thali-desi.jpg",
        desiDinnerImage: "/thali-desi.jpg",
        desiDescription: "Rich meal with extra roti, raita & garlic chutney",
        desiUniqueItems: "Boondi Raita, Lahsun Chutney, 5 Ghee Roti",
        desiChecklist: [
            { id: 'desi-sabji', name: 'Seasonal Sabji', checked: true, tag: 'Sabji' },
            { id: 'desi-roti', name: '5 Ghee Roti', checked: true, tag: 'Roti' },
            { id: 'desi-dal', name: 'Dal Tadka', checked: true, tag: 'Dal' },
            { id: 'desi-rice', name: 'Steamed Rice', checked: true, tag: 'Rice' },
            { id: 'desi-raita', name: 'Boondi Raita', checked: true, tag: 'Raita' },
            { id: 'desi-chutney', name: 'Lahsun Chutney', checked: true, tag: 'Chutney' },
            { id: 'desi-salad', name: 'Green Salad', checked: true, tag: 'Salad' },
            { id: 'desi-chach', name: 'Desi Chach', checked: true, tag: 'Beverage' },
        ] as ThaliChecklistItem[],

        paneerPrice: 199,
        paneerAvailable: false,
        paneerImage: "/thali-paneer.jpg",
        paneerDinnerImage: "/thali-paneer.jpg",
        paneerSabji: "Paneer Butter Masala",
        paneerDescription: "Premium royal feast with rich paneer delicacy & sweet",
        paneerUniqueItems: "Boondi Raita, 1 Gulab Jamun",
        paneerChecklist: [
            { id: 'paneer-sabji', name: 'Paneer Butter Masala', checked: true, tag: 'Sabji' },
            { id: 'paneer-roti', name: '4 Ghee Roti', checked: true, tag: 'Roti' },
            { id: 'paneer-dal', name: 'Dal Tadka', checked: true, tag: 'Dal' },
            { id: 'paneer-rice', name: 'Jeera Rice', checked: true, tag: 'Rice' },
            { id: 'paneer-raita', name: 'Boondi Raita', checked: true, tag: 'Raita' },
            { id: 'paneer-salad', name: 'Green Salad', checked: true, tag: 'Salad' },
            { id: 'paneer-sweet', name: '1 Gulab Jamun', checked: true, tag: 'Sweet' },
        ] as ThaliChecklistItem[],

        // Section 3: Sunday Special Menu
        // Sunday Lunch (Paratha Special Menu)
        sundayLunchItemName: "Sunday Special Paratha Menu",
        sundayLunchPrice: 99,
        sundayParathas: "Aloo Paratha, Paneer Paratha, Pyaj Paratha, Gobhi Paratha",
        sundayLunchAccompaniments: "Fresh Dahi, Amul Butter, Hari Chutney, Achar",
        sundayLunchImage: "/thali-enhanced.jpg",
        sundayLunchOpen: true,

        // Sunday Dinner (Special Feast)
        sundayItemName: "Rajasthani Dal Baati Churma Special",
        sundayPrice: 149,
        specialSabzi: "Gatta Masala Curry",
        dal: "Panchmel Dal Tadka in Desi Ghee",
        rice: "Jeera Rice",
        rotiPuri: "4 Desi Ghee Baati",
        salad: "Lahsun Chutney & Pyaj Salad",
        dessert: "Desi Ghee Churma Ladoo",
        sundayDescription: "Authentic Rajasthani Dal Baati Churma cooked in pure desi ghee.",
        sundayImage: "/thali-dal-baati.jpg",
        sundayDinnerOpen: true,
        isSundayConfigured: false,

        // Emergency / Operational Switch
        isServiceOff: false
    };

    const [menuForm, setMenuForm] = useState(defaultForm);
    const initialFormRef = useRef<string>(JSON.stringify(defaultForm));

    // Detect unsaved changes (isDirty)
    const isDirty = useMemo(() => {
        return JSON.stringify(menuForm) !== initialFormRef.current;
    }, [menuForm]);

    // Input state for inline "+ Add dish" input in each thali checklist
    const [newChecklistInputs, setNewChecklistInputs] = useState<{
        regular: string;
        desiSpecial: string;
        paneerSpecial: string;
    }>({
        regular: "",
        desiSpecial: "",
        paneerSpecial: ""
    });

    // Checkbox toggling handler for items in a thali checklist
    const toggleItemChecked = (thaliKey: 'regular' | 'desiSpecial' | 'paneerSpecial', itemId: string) => {
        setMenuForm(prev => {
            const listKey = thaliKey === 'regular' ? 'regularChecklist' : thaliKey === 'desiSpecial' ? 'desiChecklist' : 'paneerChecklist';
            const currentList = prev[listKey] || [];
            const updated = currentList.map(item => item.id === itemId ? { ...item, checked: !item.checked } : item);
            return { ...prev, [listKey]: updated };
        });
    };

    // Remove item completely from a thali checklist
    const removeItemFromChecklist = (thaliKey: 'regular' | 'desiSpecial' | 'paneerSpecial', itemId: string) => {
        setMenuForm(prev => {
            const listKey = thaliKey === 'regular' ? 'regularChecklist' : thaliKey === 'desiSpecial' ? 'desiChecklist' : 'paneerChecklist';
            const currentList = prev[listKey] || [];
            const updated = currentList.filter(item => item.id !== itemId);
            return { ...prev, [listKey]: updated };
        });
    };

    // Check all or uncheck all items in a thali checklist
    const setAllChecked = (thaliKey: 'regular' | 'desiSpecial' | 'paneerSpecial', checked: boolean) => {
        setMenuForm(prev => {
            const listKey = thaliKey === 'regular' ? 'regularChecklist' : thaliKey === 'desiSpecial' ? 'desiChecklist' : 'paneerChecklist';
            const currentList = prev[listKey] || [];
            const updated = currentList.map(item => ({ ...item, checked }));
            return { ...prev, [listKey]: updated };
        });
    };

    // Add a new unique item to a thali checklist
    const addNewItemToChecklist = (thaliKey: 'regular' | 'desiSpecial' | 'paneerSpecial') => {
        const rawName = newChecklistInputs[thaliKey]?.trim();
        if (!rawName) return;

        setMenuForm(prev => {
            const listKey = thaliKey === 'regular' ? 'regularChecklist' : thaliKey === 'desiSpecial' ? 'desiChecklist' : 'paneerChecklist';
            const currentList = prev[listKey] || [];
            const key = rawName.toLowerCase().replace(/[^a-z0-9]/g, '');
            if (currentList.some(i => i.name.toLowerCase().replace(/[^a-z0-9]/g, '') === key)) {
                toast.error(`"${rawName}" is already in this checklist!`);
                return prev;
            }
            const newItem: ThaliChecklistItem = {
                id: `user-${Date.now()}-${key}`,
                name: rawName,
                checked: true,
                tag: deduceTag(rawName)
            };
            return { ...prev, [listKey]: [...currentList, newItem] };
        });

        setNewChecklistInputs(prev => ({ ...prev, [thaliKey]: "" }));
        toast.success(`Added "${rawName}" to checklist!`);
    };

    // Re-sync checklist candidate items from Daily Shared Menu setup (Section 1)
    const syncFromSharedMenu = (thaliKey: 'regular' | 'desiSpecial' | 'paneerSpecial') => {
        setMenuForm(prev => {
            const listKey = thaliKey === 'regular' ? 'regularChecklist' : thaliKey === 'desiSpecial' ? 'desiChecklist' : 'paneerChecklist';
            const fallbackSabji = thaliKey === 'paneerSpecial'
                ? (prev.paneerSabji || "Paneer Butter Masala")
                : (prev.lunchSabji || "Seasonal Sabji");
            const fallbackRoti = thaliKey === 'desiSpecial'
                ? `${prev.rotiQty + 1} ${prev.rotiType}`
                : `${prev.rotiQty} ${prev.rotiType}`;
            const fallbackUnique = thaliKey === 'desiSpecial'
                ? ["Boondi Raita", "Lahsun Chutney"]
                : thaliKey === 'paneerSpecial'
                    ? ["Boondi Raita", "1 Gulab Jamun"]
                    : [];

            const synced = buildChecklistFromSavedOrDefaults(
                null,
                fallbackSabji,
                fallbackRoti,
                prev.lunchItemsList,
                fallbackUnique.join(', ')
            );
            return { ...prev, [listKey]: synced };
        });
        toast.success(`Checklist reset using lunch items and thali defaults.`);
    };

    // AI Photo Studio Modal State
    const [activeImageModal, setActiveImageModal] = useState<{
        isOpen: boolean;
        thaliId: "regular" | "desiSpecial" | "paneerSpecial" | "sunday" | "sundayLunch";
        title: string;
        slot?: 'lunch' | 'dinner';
        currentImage: string;
        defaultImage: string;
    } | null>(null);

    // Populate data from API
    useEffect(() => {
        if (menuData?.data) {
            const m = menuData.data;
            const thalis = m.thalis || {};
            const sm = m.sundayMenu || {};
            const wm = m.weekdayMenu || {};
            const prod = m.product || {};

            // Roti settings
            let loadedRotiName = wm.rotiType || prod.rotiType || "Ghee Roti";
            let loadedRotiQty = Number(wm.defaultRotiQty || prod.defaultRotiQty || 4);

            // Extract shared accompaniments
            const parseAccList = (items: any, fallback: string) => {
                if (!items) return fallback;
                if (Array.isArray(items)) {
                    // Filter out roti strings so roti stays cleanly in its dedicated settings
                    const filtered = items.filter(i => !String(i).toLowerCase().includes('roti'));
                    return filtered.join(', ');
                }
                return String(items);
            };

            const lunchAcc = parseAccList(prod.lunchItems || wm.lunchItems, "Dal Tadka, Steamed Rice, Green Salad, Desi Chach");
            const dinnerAcc = parseAccList(prod.dinnerItems || wm.dinnerItems, "Dal Tadka, Steamed Rice, Green Salad");

            // Extract unique thali items
            const defaultRotiStr = `${loadedRotiQty} ${loadedRotiName}`;
            const lunchSabjiStr = wm.lunchSabji || prod.lunchSabji || "";

            const getUniqueItemsString = (thaliKey: 'regular' | 'desiSpecial' | 'paneerSpecial', defaultFallback: string) => {
                const thaliObj = thalis[thaliKey];
                if (thaliObj?.uniqueItems && Array.isArray(thaliObj.uniqueItems) && thaliObj.uniqueItems.length > 0) {
                    return thaliObj.uniqueItems.join(', ');
                }
                if (thaliObj?.items && Array.isArray(thaliObj.items) && thaliObj.items.length > 0) {
                    const extracted = extractUniqueItems(thaliObj.items, lunchSabjiStr, defaultRotiStr, lunchAcc);
                    if (extracted.length > 0) return extracted.join(', ');
                }
                return defaultFallback;
            };

            const regularUnique = getUniqueItemsString('regular', "");
            const desiUnique = getUniqueItemsString('desiSpecial', "Boondi Raita, Lahsun Chutney, 5 Ghee Roti");
            const paneerUnique = getUniqueItemsString('paneerSpecial', "Boondi Raita, 1 Gulab Jamun");

            // Build initial checklists: uses saved thali items if available, or builds from shared setup
            const regChecklist = buildChecklistFromSavedOrDefaults(
                thalis.regular?.items,
                lunchSabjiStr || "Seasonal Sabji",
                defaultRotiStr,
                lunchAcc,
                regularUnique
            );

            const desiChecklist = buildChecklistFromSavedOrDefaults(
                thalis.desiSpecial?.items,
                lunchSabjiStr || "Seasonal Sabji",
                `${loadedRotiQty + 1} ${loadedRotiName}`,
                lunchAcc,
                desiUnique || "Boondi Raita, Lahsun Chutney"
            );

            const paneerChecklist = buildChecklistFromSavedOrDefaults(
                thalis.paneerSpecial?.items,
                wm.paneerSabji || m.paneerSabji || "Paneer Butter Masala",
                defaultRotiStr,
                lunchAcc,
                paneerUnique || "Boondi Raita, 1 Gulab Jamun"
            );

            const configured = Boolean(
                sm.isConfigured || 
                sm.parathaTypes ||
                sm.specialItemName || 
                sm.specialSabzi || 
                sm.dal || 
                (sm.price > 0 && sm.rotiPuri)
            );

            const loadedState = {
                // Section 1: Shared Daily Menu
                lunchSabji: wm.lunchSabji || prod.lunchSabji || "",
                dinnerSabji: wm.dinnerSabji || prod.dinnerSabji || "",
                lunchItemsList: lunchAcc,
                dinnerItemsList: dinnerAcc,
                rotiName: loadedRotiName,
                rotiType: loadedRotiName,
                rotiQty: loadedRotiQty,
                extraRotiPrice: wm.extraRotiPrice || prod.extraRotiPrice || 10,

                // Section 2: Weekday Three Thalis with Daily Checklists
                regularPrice: thalis.regular?.price ?? wm.fixedPrice ?? 99,
                regularAvailable: thalis.regular?.isAvailable !== false,
                regularImage: thalis.regular?.image || "/thali-regular.jpg",
                regularDinnerImage: thalis.regular?.dinnerImage || thalis.regular?.image || "/thali-regular.jpg",
                regularDescription: thalis.regular?.description || "Daily comfort meal with home-style goodness",
                regularUniqueItems: regularUnique,
                regularChecklist: regChecklist,

                desiPrice: thalis.desiSpecial?.price ?? 119,
                desiAvailable: Boolean(thalis.desiSpecial?.isAvailable),
                desiImage: thalis.desiSpecial?.image || "/thali-desi.jpg",
                desiDinnerImage: thalis.desiSpecial?.dinnerImage || thalis.desiSpecial?.image || "/thali-desi.jpg",
                desiDescription: thalis.desiSpecial?.description || "Rich meal with extra roti, raita & garlic chutney",
                desiUniqueItems: desiUnique,
                desiChecklist: desiChecklist,

                paneerPrice: thalis.paneerSpecial?.price ?? 199,
                paneerAvailable: Boolean(thalis.paneerSpecial?.isAvailable),
                paneerImage: thalis.paneerSpecial?.image || "/thali-paneer.jpg",
                paneerDinnerImage: thalis.paneerSpecial?.dinnerImage || thalis.paneerSpecial?.image || "/thali-paneer.jpg",
                paneerSabji: wm.paneerSabji || m.paneerSabji || "Paneer Butter Masala",
                paneerDescription: thalis.paneerSpecial?.description || "Premium royal feast with rich paneer delicacy & sweet",
                paneerUniqueItems: paneerUnique,
                paneerChecklist: paneerChecklist,

                // Section 3: Sunday Special Menu
                sundayLunchItemName: sm.lunchItemName || prod.lunchProduct?.name || "Sunday Special Paratha Menu",
                sundayLunchPrice: sm.lunchPrice || prod.lunchProduct?.price || 99,
                sundayParathas: sm.parathaTypes || prod.lunchProduct?.parathas || "Aloo Paratha, Paneer Paratha, Pyaj Paratha, Gobhi Paratha",
                sundayLunchAccompaniments: sm.lunchAccompaniments || prod.lunchProduct?.accompaniments || "Fresh Dahi, Amul Butter, Hari Chutney, Achar",
                sundayLunchImage: sm.lunchImage || prod.lunchProduct?.image || "/thali-enhanced.jpg",
                sundayLunchOpen: sm.isLunchSlotOpen !== false,

                sundayItemName: sm.specialItemName || prod.dinnerProduct?.name || prod.itemName || "",
                sundayPrice: sm.price || (m.dayOfWeek === 'Sunday' ? prod.price : 149) || 149,
                specialSabzi: sm.specialSabzi || prod.specialSabzi || "",
                dal: sm.dal || prod.dal || "",
                rice: sm.rice || prod.rice || "",
                rotiPuri: sm.rotiPuri || prod.rotiPuri || "",
                salad: sm.salad || prod.salad || "",
                dessert: sm.dessert || prod.dessert || "",
                sundayDescription: sm.description || prod.description || "",
                sundayImage: sm.image || prod.dinnerProduct?.image || prod.image || "/thali-enhanced.jpg",
                sundayDinnerOpen: sm.isDinnerSlotOpen !== false,
                isSundayConfigured: configured,

                isServiceOff: m.isServiceOff || false
            };

            setMenuForm(loadedState);
            initialFormRef.current = JSON.stringify(loadedState);
        }
    }, [menuData, date]);

    // Active Live Preview Sabji
    const activePreviewSabji = previewSlot === 'lunch' ? (menuForm.lunchSabji || "Seasonal Sabji") : (menuForm.dinnerSabji || "Seasonal Sabji");
    const activePreviewAccompaniments = previewSlot === 'lunch' ? menuForm.lunchItemsList : menuForm.dinnerItemsList;

    // Direct Reactive Composed Thalis from Admin Checklist (Only CHECKED items are included!)
    const composedRegular = useMemo(() => {
        return (menuForm.regularChecklist || [])
            .filter(i => i.checked)
            .map(i => i.name.trim())
            .filter(Boolean);
    }, [menuForm.regularChecklist]);

    const composedDesi = useMemo(() => {
        return (menuForm.desiChecklist || [])
            .filter(i => i.checked)
            .map(i => i.name.trim())
            .filter(Boolean);
    }, [menuForm.desiChecklist]);

    const composedPaneer = useMemo(() => {
        return (menuForm.paneerChecklist || [])
            .filter(i => i.checked)
            .map(i => i.name.trim())
            .filter(Boolean);
    }, [menuForm.paneerChecklist]);

    const photoMeal = previewSlot === 'lunch' ? 'Lunch' : 'Dinner';
    const photoSabji = previewSlot === 'lunch' ? menuForm.lunchSabji : menuForm.dinnerSabji;

    // Quick AI image generation based on current menu form dishes
    const quickGenerateAiPhoto = (thaliId: "regular" | "desiSpecial" | "paneerSpecial" | "sunday" | "sundayLunch") => {
        const dishText = thaliId === "paneerSpecial"
            ? (menuForm.paneerSabji || "Paneer Butter Masala")
            : thaliId === "sundayLunch"
                ? (menuForm.sundayParathas || "Paratha")
                : thaliId === "sunday"
                    ? (menuForm.sundayItemName || menuForm.specialSabzi || "Chole Bhature")
                    : (photoSabji || "Seasonal Sabji");

        const matched = matchAiImageForMenu(dishText, thaliId);

        if (thaliId === "regular") {
            setMenuForm(prev => ({ ...prev, [previewSlot === 'dinner' ? 'regularDinnerImage' : 'regularImage']: matched.url }));
        } else if (thaliId === "desiSpecial") {
            setMenuForm(prev => ({ ...prev, [previewSlot === 'dinner' ? 'desiDinnerImage' : 'desiImage']: matched.url }));
        } else if (thaliId === "paneerSpecial") {
            setMenuForm(prev => ({ ...prev, [previewSlot === 'dinner' ? 'paneerDinnerImage' : 'paneerImage']: matched.url }));
        } else if (thaliId === "sundayLunch") {
            setMenuForm(prev => ({ ...prev, sundayLunchImage: matched.url }));
        } else {
            setMenuForm(prev => ({ ...prev, sundayImage: matched.url }));
        }
        toast.success(`✨ Matched photo: "${matched.title}"! Save to apply.`);
    };

    // Save Menu with Admin-Checked Daily Items
    const handleSave = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        try {
            // Take ONLY the items explicitly checked by the admin
            const regularComposed = (menuForm.regularChecklist || [])
                .filter(i => i.checked)
                .map(i => i.name.trim())
                .filter(Boolean);

            const desiComposed = (menuForm.desiChecklist || [])
                .filter(i => i.checked)
                .map(i => i.name.trim())
                .filter(Boolean);

            const paneerComposed = (menuForm.paneerChecklist || [])
                .filter(i => i.checked)
                .map(i => i.name.trim())
                .filter(Boolean);

            const lunchArr = parseCommaItems(menuForm.lunchItemsList);
            const defaultRotiStr = `${menuForm.rotiQty} ${menuForm.rotiName}`;
            if (!lunchArr.some(i => i.toLowerCase().includes('roti'))) {
                lunchArr.unshift(defaultRotiStr);
            }

            const dinnerArr = parseCommaItems(menuForm.dinnerItemsList);
            if (!dinnerArr.some(i => i.toLowerCase().includes('roti'))) {
                dinnerArr.unshift(defaultRotiStr);
            }

            const original = JSON.parse(initialFormRef.current);
            const payload: any = {
                date: dateStr,

                // Section 1: Shared Daily Menu
                lunchSabji: (menuForm.lunchSabji || '').trim(),
                dinnerSabji: (menuForm.dinnerSabji || '').trim(),
                lunchItems: lunchArr,
                dinnerItems: dinnerArr,
                weekdayItems: lunchArr,
                rotiType: (menuForm.rotiType || 'Ghee Roti').trim(),
                defaultRotiQty: Math.max(1, Number(menuForm.rotiQty) || 4),
                extraRotiPrice: Math.max(0, Number(menuForm.extraRotiPrice) || 10),
                weekdayPrice: Math.max(1, Number(menuForm.regularPrice) || 99),
                isServiceOff: Boolean(menuForm.isServiceOff),

                // Section 2: Weekday Three Thalis (Admin-Checked Items)
                regularPrice: Math.max(1, Number(menuForm.regularPrice) || 99),
                regularAvailable: Boolean(menuForm.regularAvailable),
                ...(menuForm.regularImage !== original.regularImage ? { regularImage: menuForm.regularImage } : {}),
                ...(menuForm.regularDinnerImage !== original.regularDinnerImage ? { regularDinnerImage: menuForm.regularDinnerImage } : {}),
                regularDescription: (menuForm.regularDescription || '').trim(),
                regularUniqueItems: extractUniqueItems(regularComposed, menuForm.lunchSabji || '', defaultRotiStr, menuForm.lunchItemsList || ''),
                regularItems: regularComposed,

                desiPrice: Math.max(1, Number(menuForm.desiPrice) || 119),
                desiAvailable: Boolean(menuForm.desiAvailable),
                ...(menuForm.desiImage !== original.desiImage ? { desiImage: menuForm.desiImage } : {}),
                ...(menuForm.desiDinnerImage !== original.desiDinnerImage ? { desiDinnerImage: menuForm.desiDinnerImage } : {}),
                desiDescription: (menuForm.desiDescription || '').trim(),
                desiUniqueItems: extractUniqueItems(desiComposed, menuForm.lunchSabji || '', defaultRotiStr, menuForm.lunchItemsList || ''),
                desiItems: desiComposed,

                paneerPrice: Math.max(1, Number(menuForm.paneerPrice) || 199),
                paneerAvailable: Boolean(menuForm.paneerAvailable),
                ...(menuForm.paneerImage !== original.paneerImage ? { paneerImage: menuForm.paneerImage } : {}),
                ...(menuForm.paneerDinnerImage !== original.paneerDinnerImage ? { paneerDinnerImage: menuForm.paneerDinnerImage } : {}),
                paneerSabji: (menuForm.paneerSabji || 'Paneer Butter Masala').trim(),
                paneerDescription: (menuForm.paneerDescription || '').trim(),
                paneerUniqueItems: extractUniqueItems(paneerComposed, menuForm.paneerSabji || '', defaultRotiStr, menuForm.lunchItemsList || ''),
                paneerItems: paneerComposed,

                // Section 3: Sunday Special Menu
                lunchItemName: (menuForm.sundayLunchItemName || '').trim(),
                sundayLunchItemName: (menuForm.sundayLunchItemName || '').trim(),
                lunchPrice: Math.max(0, Number(menuForm.sundayLunchPrice) || 99),
                sundayLunchPrice: Math.max(0, Number(menuForm.sundayLunchPrice) || 99),
                parathaTypes: (menuForm.sundayParathas || '').trim(),
                sundayParathas: (menuForm.sundayParathas || '').trim(),
                lunchAccompaniments: (menuForm.sundayLunchAccompaniments || '').trim(),
                sundayLunchAccompaniments: (menuForm.sundayLunchAccompaniments || '').trim(),
                sundayLunchImage: menuForm.sundayLunchImage || '/thali-enhanced.jpg',
                sundayLunchOpen: Boolean(menuForm.sundayLunchOpen),

                sundayItemName: (menuForm.sundayItemName || '').trim(),
                sundayPrice: Math.max(0, Number(menuForm.sundayPrice) || 0),
                specialSabzi: (menuForm.specialSabzi || '').trim(),
                dal: (menuForm.dal || '').trim(),
                rice: (menuForm.rice || '').trim(),
                rotiPuri: (menuForm.rotiPuri || '').trim(),
                salad: (menuForm.salad || '').trim(),
                dessert: (menuForm.dessert || '').trim(),
                sundayDescription: (menuForm.sundayDescription || '').trim(),
                sundayImage: menuForm.sundayImage || '/thali-enhanced.jpg',
                sundayDinnerOpen: Boolean(menuForm.sundayDinnerOpen),
                isSundayConfigured: Boolean(
                    menuForm.sundayParathas ||
                    menuForm.sundayItemName || 
                    menuForm.specialSabzi || 
                    menuForm.dal || 
                    (Number(menuForm.sundayPrice) > 0 && menuForm.rotiPuri)
                )
            };

            await updateMenu.mutateAsync(payload);
            initialFormRef.current = JSON.stringify(menuForm);

            toast.success(`Menu successfully updated & published for ${format(date, 'EEE, MMM dd, yyyy')}`);
        } catch (error: any) {
            console.error("Save menu error:", error);
            const errMsg = error?.response?.data?.message || error?.message || "Failed to save menu";
            toast.error(`Save failed: ${errMsg}`);
        }
    };

    return (
        <div className="space-y-6 max-w-6xl mx-auto pb-24">
            {/* ============================================================== */}
            {/* TOP HEADER & DATE CONTROLS BAR                                  */}
            {/* ============================================================== */}
            <div className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                        <span className="p-2 bg-orange-100 text-orange-600 rounded-xl">
                            <ChefHat className="w-6 h-6" />
                        </span>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-black text-stone-900 tracking-tight flex items-center gap-2">
                                Homemade Food Menu Manager
                                {isDirty && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 animate-pulse">
                                        ● Unsaved Changes
                                    </span>
                                )}
                            </h2>
                            <p className="text-xs text-stone-500 font-medium">
                                Set the menu for the selected date, then review each thali before saving.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Date Controls & Quick Navigation */}
                <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-end">
                    {/* Previous Day */}
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDate(prev => subDays(prev, 1))}
                        className="h-9 px-2 text-stone-600 border-stone-300 hover:bg-stone-100"
                        title="Previous day"
                    >
                        <ChevronLeft className="w-4 h-4" />
                    </Button>

                    {/* Date Picker Input */}
                    <div className="flex items-center bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-1 shadow-2xs">
                        <CalendarIcon className="w-4 h-4 text-orange-600 mr-2 shrink-0" />
                        <Input
                            type="date"
                            value={dateStr}
                            onChange={(e) => setDate(parseSafeDate(e.target.value))}
                            className="border-0 h-7 text-xs font-bold focus-visible:ring-0 p-0 w-32 bg-transparent text-stone-800"
                        />
                        {isSelectedDateSunday ? (
                            <Badge className="bg-amber-100 text-amber-900 text-[10px] font-extrabold ml-1 shrink-0">
                                Sunday
                            </Badge>
                        ) : (
                            <Badge variant="secondary" className="bg-stone-200 text-stone-700 text-[10px] font-bold ml-1 shrink-0">
                                Weekday
                            </Badge>
                        )}
                    </div>

                    {/* Next Day */}
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDate(prev => addDays(prev, 1))}
                        className="h-9 px-2 text-stone-600 border-stone-300 hover:bg-stone-100"
                        title="Next day"
                    >
                        <ChevronRight className="w-4 h-4" />
                    </Button>

                    {/* Today Shortcut */}
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDate(getTodayInKolkata())}
                        className="h-9 text-xs font-bold text-stone-700 border-stone-300 hover:bg-stone-100"
                    >
                        Today
                    </Button>

                    {/* Kitchen Service Active/Emergency Off Toggle */}
                    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all ${
                        menuForm.isServiceOff 
                            ? 'bg-rose-50 border-rose-300 text-rose-900' 
                            : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    }`}>
                        <span className="text-[11px] font-black">
                            {menuForm.isServiceOff ? '🚨 Kitchen Off' : 'Active'}
                        </span>
                        <input
                            type="checkbox"
                            checked={menuForm.isServiceOff}
                            onChange={(e) => setMenuForm({ ...menuForm, isServiceOff: e.target.checked })}
                            className="h-4 w-4 rounded border-stone-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                            title="Emergency Service Off"
                        />
                    </div>

                    {/* WhatsApp Share Button */}
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                            const shareText = generateMenuShareText({
                                date: date,
                                lunchSabji: menuForm.lunchSabji,
                                lunchItems: parseCommaItems(menuForm.lunchItemsList),
                                dinnerSabji: menuForm.dinnerSabji,
                                dinnerItems: parseCommaItems(menuForm.dinnerItemsList),
                                lunchPrice: Number(menuForm.regularPrice),
                                dinnerPrice: Number(menuForm.regularPrice),
                                isSunday: isSelectedDateSunday,
                                thalis: {
                                    regularPrice: Number(menuForm.regularPrice),
                                    desiPrice: Number(menuForm.desiPrice),
                                    paneerPrice: Number(menuForm.paneerPrice)
                                }
                            });

                            try {
                                if (navigator.share) {
                                    await navigator.share({ title: 'Tommalu Daily Menu', text: shareText });
                                } else {
                                    await navigator.clipboard.writeText(shareText);
                                    toast.success("Menu copied to clipboard for WhatsApp!");
                                }
                            } catch (err) {
                                console.error("Share failed:", err);
                            }
                        }}
                        className="h-9 text-xs font-bold text-orange-700 border-orange-200 hover:bg-orange-50"
                        title="Share menu on WhatsApp"
                    >
                        <Share2 className="w-3.5 h-3.5 mr-1 text-orange-600" />
                        Share
                    </Button>

                    {/* Save Button */}
                    <Button
                        type="button"
                        onClick={() => handleSave()}
                        disabled={updateMenu.isPending}
                        className="h-9 bg-orange-600 hover:bg-orange-700 text-white font-black text-xs px-4 shadow-sm"
                    >
                        {updateMenu.isPending ? (
                            <>
                                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Saving...
                            </>
                        ) : (
                            <>
                                <Save className="w-3.5 h-3.5 mr-1.5" /> Save Menu
                            </>
                        )}
                    </Button>
                </div>
            </div>

            {/* Navigation Switcher Tabs */}
            <div className="flex items-center gap-2 p-1.5 bg-stone-100 rounded-2xl border border-stone-200/80">
                <button
                    type="button"
                    onClick={() => setActiveTab('weekday')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        activeTab === 'weekday'
                            ? 'bg-white text-stone-900 shadow-sm border border-stone-200'
                            : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
                    }`}
                >
                    <Utensils className="w-3.5 h-3.5 text-orange-600" />
                    <span>Weekday Management (Mon–Sat)</span>
                    {!isSelectedDateSunday && (
                        <span className="text-[10px] bg-orange-100 text-orange-800 font-extrabold px-1.5 py-0.2 rounded">
                            Today Active
                        </span>
                    )}
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('sunday')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        activeTab === 'sunday'
                            ? 'bg-white text-stone-900 shadow-sm border border-stone-200'
                            : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
                    }`}
                >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>Sunday Special Menu</span>
                    {isSelectedDateSunday && (
                        <span className="text-[10px] bg-amber-100 text-amber-900 font-extrabold px-1.5 py-0.2 rounded">
                            Sunday Active
                        </span>
                    )}
                </button>
            </div>

            {/* Loading Skeleton */}
            {isMenuLoading ? (
                <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center space-y-3">
                    <Loader2 className="w-8 h-8 animate-spin text-orange-500 mx-auto" />
                    <p className="text-xs font-bold text-stone-600">Loading menu configuration for {dateStr}...</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* ============================================================== */}
                    {/* VIEW 1: WEEKDAY MANAGEMENT (SECTIONS 1, 2 & LIVE PREVIEW)        */}
                    {/* ============================================================== */}
                    {activeTab === 'weekday' && (
                        <div className="space-y-6 animate-in fade-in-50 duration-200">
                            {/* ========================================================== */}
                            {/* SECTION 1: DAILY MENU SETUP (SHARED DAILY MENU)           */}
                            {/* ========================================================== */}
                            <Card className="border border-stone-200/90 shadow-2xs rounded-2xl overflow-hidden bg-white">
                                <CardHeader className="bg-stone-50/70 border-b border-stone-200/70 py-4 px-4 sm:px-6">
                                    <div className="flex items-center justify-between flex-wrap gap-2">
                                        <div className="flex items-center gap-2">
                                            <span className="p-1.5 bg-orange-100 text-orange-600 rounded-lg">
                                                <Flame className="w-4 h-4" />
                                            </span>
                                            <div>
                                                <CardTitle className="text-base sm:text-lg font-black text-stone-900">
                                                    Daily menu
                                                </CardTitle>
                                            </div>
                                        </div>
                                    </div>
                                </CardHeader>

                                <CardContent className="p-4 sm:p-6 space-y-5">
                                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                        {(['lunch', 'dinner'] as const).map(slot => {
                                            const lunch = slot === 'lunch';
                                            const field = lunch ? 'lunchSabji' : 'dinnerSabji';
                                            const dishes = lunch ? POPULAR_LUNCH_SABJIS : POPULAR_DINNER_SABJIS;
                                            const choose = (dish: string) => setMenuForm(prev => ({ ...prev, [field]: dish }));
                                            return (
                                                <div key={slot} className={lunch
                                                    ? "min-w-0 rounded-xl border border-orange-200 bg-orange-50 p-3 sm:p-4"
                                                    : "min-w-0 rounded-xl border border-indigo-200 bg-indigo-50 p-3 sm:p-4"}>
                                                    <label htmlFor={field} className="flex flex-wrap items-center justify-between gap-1">
                                                        <span className="flex items-center gap-2 text-sm font-bold">
                                                            {lunch ? <Sun size={18} className="text-orange-700" /> : <Moon size={18} className="text-indigo-700" />}
                                                            {lunch ? 'Lunch sabji' : 'Dinner sabji'}
                                                        </span>
                                                        <span className="text-xs font-medium text-stone-600">{lunch ? '11:30 AM–2 PM' : '7:30–10 PM'}</span>
                                                    </label>
                                                    <input id={field} list={field + '-options'} value={menuForm[field]}
                                                        onChange={e => choose(e.target.value)} placeholder={lunch ? 'Aloo Pyaj' : 'Sev Tamatar'}
                                                        className="my-2 h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base font-semibold" />
                                                    <datalist id={field + '-options'}>
                                                        {dishes.map(dish => <option key={dish} value={dish} />)}
                                                    </datalist>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {dishes.slice(0, 3).map(dish => (
                                                            <button key={dish} type="button" onClick={() => choose(dish)}
                                                                aria-pressed={menuForm[field] === dish}
                                                                className="min-h-9 rounded-full border border-stone-200 bg-white px-3 text-xs font-medium hover:border-stone-500 aria-pressed:bg-stone-900 aria-pressed:text-white">
                                                                {dish}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    <DailySides key={dateStr} lunch={menuForm.lunchItemsList} dinner={menuForm.dinnerItemsList}
                                        onChange={(lunchItemsList, dinnerItemsList) => setMenuForm(prev => ({ ...prev, lunchItemsList, dinnerItemsList }))} />

                                    <details className="rounded-xl border border-stone-200 p-3 sm:p-4">
                                        <summary className="cursor-pointer text-sm font-bold">
                                            Roti <span className="ml-2 font-medium text-stone-600">{menuForm.rotiQty} {menuForm.rotiType} · Extra ₹{menuForm.extraRotiPrice}</span>
                                        </summary>
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-stone-700">Roti Type</label>
                                                <Input
                                                    value={menuForm.rotiType}
                                                    onChange={(e) => setMenuForm({ ...menuForm, rotiType: e.target.value, rotiName: e.target.value })}
                                                    placeholder="Ghee Roti / Tawa Roti"
                                                    className="text-xs bg-white font-medium"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-stone-700">Default Roti Quantity</label>
                                                <Input
                                                    type="number"
                                                    value={menuForm.rotiQty}
                                                    onChange={(e) => setMenuForm({ ...menuForm, rotiQty: Math.max(1, Number(e.target.value)) })}
                                                    min={1}
                                                    className="text-xs bg-white font-bold"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-stone-700">Extra Roti Price (₹)</label>
                                                <Input
                                                    type="number"
                                                    value={menuForm.extraRotiPrice}
                                                    onChange={(e) => setMenuForm({ ...menuForm, extraRotiPrice: Number(e.target.value) })}
                                                    min={0}
                                                    className="text-xs bg-white font-bold"
                                                />
                                            </div>
                                        </div>
                                    </details>
                                </CardContent>
                            </Card>

                            {/* ========================================================== */}
                            {/* SECTION 2: WEEKDAY THALI MANAGEMENT (3 CARDS)              */}
                            {/* ========================================================== */}
                            <div className="space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                        <h3 className="text-lg font-black text-stone-900 flex items-center gap-2">
                                            <Utensils className="w-5 h-5 text-orange-600" />
                                            Thalis · Monday to Saturday
                                        </h3>
                                        <p className="text-xs text-stone-500 font-medium">
                                            Choose Lunch or Dinner for photos across all three thalis. Checklists apply to both meals.
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                    {/* ---------------------------------------------------- */}
                                    {/* 1. REGULAR THALI CARD                                */}
                                    {/* ---------------------------------------------------- */}
                                    <div className="bg-white rounded-2xl border border-stone-200 shadow-2xs hover:border-orange-300 transition-all p-4 sm:p-5 flex flex-col justify-between space-y-4">
                                        <div className="space-y-3.5">
                                            {/* Header */}
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <span className="font-black text-base text-stone-900 block">Regular Thali</span>
                                                    <span className="text-[10px] font-extrabold text-orange-600 uppercase tracking-wide">
                                                        Everyday Value
                                                    </span>
                                                </div>
                                                <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={menuForm.regularAvailable}
                                                        onChange={(e) => setMenuForm({ ...menuForm, regularAvailable: e.target.checked })}
                                                        className="h-4 w-4 rounded border-stone-300 text-orange-600 focus:ring-orange-500"
                                                    />
                                                    <span className={menuForm.regularAvailable ? "text-emerald-700" : "text-rose-600"}>
                                                        {menuForm.regularAvailable ? "Active" : "Inactive"}
                                                    </span>
                                                </label>
                                            </div>

                                            {/* Description */}
                                            <Input
                                                value={menuForm.regularDescription}
                                                onChange={(e) => setMenuForm({ ...menuForm, regularDescription: e.target.value })}
                                                placeholder="Short description"
                                                className="text-xs text-stone-600 h-8"
                                            />

                                            <div role="group" aria-label="Photo meal" className="flex gap-1 rounded-xl bg-stone-100 p-1">
                                                {(['lunch', 'dinner'] as const).map(slot => (
                                                    <button key={slot} type="button" aria-pressed={slot === previewSlot}
                                                        onClick={() => setPreviewSlot(slot)}
                                                        className="min-h-10 flex-1 rounded-lg text-xs font-bold text-stone-600 aria-pressed:bg-white aria-pressed:text-orange-800 aria-pressed:shadow-sm">
                                                        {slot === 'lunch' ? 'Lunch photo' : 'Dinner photo'}
                                                    </button>
                                                ))}
                                            </div>
                                            <div className="relative w-full h-36 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 group">
                                                <Image
                                                    src={(previewSlot === 'dinner' ? menuForm.regularDinnerImage : menuForm.regularImage) || "/thali-regular.jpg"}
                                                    alt={`Regular Thali · ${photoMeal}`}
                                                    fill
                                                    unoptimized
                                                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                                                />
                                                <span className="absolute bottom-1.5 right-1.5 bg-black/70 backdrop-blur-xs text-[10px] font-bold text-white px-2 py-0.5 rounded-md truncate max-w-[85%]">
                                                    {photoSabji || "Seasonal Sabji"}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => quickGenerateAiPhoto("regular")}
                                                    className="flex-1 h-8 text-xs font-bold text-orange-700 border-orange-200 hover:bg-orange-50"
                                                >
                                                    <Sparkles className="w-3.5 h-3.5 mr-1 text-orange-600" />
                                                    AI Photo
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => setActiveImageModal({
                                                        isOpen: true,
                                                        thaliId: "regular",
                                                        slot: previewSlot,
                                                        title: `Regular Thali · ${photoMeal}`,
                                                        currentImage: (previewSlot === 'dinner' ? menuForm.regularDinnerImage : menuForm.regularImage) || "/thali-regular.jpg",
                                                        defaultImage: "/thali-regular.jpg"
                                                    })}
                                                    className="h-8 text-xs font-bold text-stone-600 hover:text-stone-900"
                                                >
                                                    <Edit3 className="w-3.5 h-3.5 mr-1" />
                                                    Edit
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => setMenuForm(prev => ({ ...prev, [previewSlot === 'dinner' ? 'regularDinnerImage' : 'regularImage']: "/thali-regular.jpg" }))}
                                                    className="h-8 text-xs text-stone-400 hover:text-stone-700 px-2"
                                                    title={`Reset ${photoMeal} photo`}
                                                >
                                                    <RotateCcw className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>

                                            {/* Price Input */}
                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-stone-700">Price (₹)</label>
                                                <div className="relative">
                                                    <span className="absolute left-3 top-2.5 text-xs font-black text-stone-400">₹</span>
                                                    <Input
                                                        type="number"
                                                        value={menuForm.regularPrice}
                                                        onChange={(e) => setMenuForm({ ...menuForm, regularPrice: Number(e.target.value) })}
                                                        className="font-black text-base pl-7"
                                                    />
                                                </div>
                                            </div>

                                            {/* Daily Items Checklist (Admin Daily Check) */}
                                            <details className="rounded-lg border border-stone-200">
                                                <summary className="cursor-pointer p-3 text-sm font-bold">
                                                    Thali items · {menuForm.regularChecklist.filter(item => item.checked).length} selected
                                                </summary>
                                                <ThaliChecklistEditor
                                                    title="Daily Included Items (Admin Check)"
                                                    subtitle="Check items to include in today's Regular Thali. Unchecked items won't be added."
                                                    items={menuForm.regularChecklist || []}
                                                    accentColor="orange"
                                                    onToggle={(id) => toggleItemChecked('regular', id)}
                                                    onRemove={(id) => removeItemFromChecklist('regular', id)}
                                                    onCheckAll={(checked) => setAllChecked('regular', checked)}
                                                    onSync={() => syncFromSharedMenu('regular')}
                                                    newItemValue={newChecklistInputs.regular}
                                                    onNewItemChange={(val) => setNewChecklistInputs(prev => ({ ...prev, regular: val }))}
                                                    onAddNewItem={() => addNewItemToChecklist('regular')}
                                                />
                                            </details>
                                        </div>
                                    </div>

                                    {/* ---------------------------------------------------- */}
                                    {/* 2. DESI SPECIAL THALI CARD                           */}
                                    {/* ---------------------------------------------------- */}
                                    <div className="bg-white rounded-2xl border border-stone-200 shadow-2xs hover:border-amber-300 transition-all p-4 sm:p-5 flex flex-col justify-between space-y-4">
                                        <div className="space-y-3.5">
                                            {/* Header */}
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <span className="font-black text-base text-stone-900 block">Desi Special Thali</span>
                                                    <span className="text-[10px] font-extrabold text-amber-700 uppercase tracking-wide">
                                                        Desi Ghee & Raita
                                                    </span>
                                                </div>
                                                <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={menuForm.desiAvailable}
                                                        onChange={(e) => setMenuForm({ ...menuForm, desiAvailable: e.target.checked })}
                                                        className="h-4 w-4 rounded border-stone-300 text-orange-600 focus:ring-orange-500"
                                                    />
                                                    <span className={menuForm.desiAvailable ? "text-emerald-700" : "text-rose-600"}>
                                                        {menuForm.desiAvailable ? "Active" : "Inactive"}
                                                    </span>
                                                </label>
                                            </div>

                                            {/* Description */}
                                            <Input
                                                value={menuForm.desiDescription}
                                                onChange={(e) => setMenuForm({ ...menuForm, desiDescription: e.target.value })}
                                                placeholder="Short description"
                                                className="text-xs text-stone-600 h-8"
                                            />

                                            <div role="group" aria-label="Photo meal" className="flex gap-1 rounded-xl bg-stone-100 p-1">
                                                {(['lunch', 'dinner'] as const).map(slot => (
                                                    <button key={slot} type="button" aria-pressed={slot === previewSlot}
                                                        onClick={() => setPreviewSlot(slot)}
                                                        className="min-h-10 flex-1 rounded-lg text-xs font-bold text-stone-600 aria-pressed:bg-white aria-pressed:text-orange-800 aria-pressed:shadow-sm">
                                                        {slot === 'lunch' ? 'Lunch photo' : 'Dinner photo'}
                                                    </button>
                                                ))}
                                            </div>
                                            <div className="relative w-full h-36 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 group">
                                                <Image
                                                    src={(previewSlot === 'dinner' ? menuForm.desiDinnerImage : menuForm.desiImage) || "/thali-desi.jpg"}
                                                    alt={`Desi Special Thali · ${photoMeal}`}
                                                    fill
                                                    unoptimized
                                                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                                                />
                                                <span className="absolute bottom-1.5 right-1.5 bg-black/70 backdrop-blur-xs text-[10px] font-bold text-white px-2 py-0.5 rounded-md truncate max-w-[85%]">
                                                    Desi Ghee & Raita
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => quickGenerateAiPhoto("desiSpecial")}
                                                    className="flex-1 h-8 text-xs font-bold text-amber-800 border-amber-200 hover:bg-amber-50"
                                                >
                                                    <Sparkles className="w-3.5 h-3.5 mr-1 text-amber-600" />
                                                    AI Photo
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => setActiveImageModal({
                                                        isOpen: true,
                                                        thaliId: "desiSpecial",
                                                        slot: previewSlot,
                                                        title: `Desi Special Thali · ${photoMeal}`,
                                                        currentImage: (previewSlot === 'dinner' ? menuForm.desiDinnerImage : menuForm.desiImage) || "/thali-desi.jpg",
                                                        defaultImage: "/thali-desi.jpg"
                                                    })}
                                                    className="h-8 text-xs font-bold text-stone-600 hover:text-stone-900"
                                                >
                                                    <Edit3 className="w-3.5 h-3.5 mr-1" />
                                                    Edit
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => setMenuForm(prev => ({ ...prev, [previewSlot === 'dinner' ? 'desiDinnerImage' : 'desiImage']: "/thali-desi.jpg" }))}
                                                    className="h-8 text-xs text-stone-400 hover:text-stone-700 px-2"
                                                    title={`Reset ${photoMeal} photo`}
                                                >
                                                    <RotateCcw className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>

                                            {/* Price Input */}
                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-stone-700">Price (₹)</label>
                                                <div className="relative">
                                                    <span className="absolute left-3 top-2.5 text-xs font-black text-stone-400">₹</span>
                                                    <Input
                                                        type="number"
                                                        value={menuForm.desiPrice}
                                                        onChange={(e) => setMenuForm({ ...menuForm, desiPrice: Number(e.target.value) })}
                                                        className="font-black text-base pl-7"
                                                    />
                                                </div>
                                            </div>

                                            {/* Daily Items Checklist (Admin Daily Check) */}
                                            <details className="rounded-lg border border-stone-200">
                                                <summary className="cursor-pointer p-3 text-sm font-bold">
                                                    Thali items · {menuForm.desiChecklist.filter(item => item.checked).length} selected
                                                </summary>
                                                <ThaliChecklistEditor
                                                    title="Daily Included Items (Admin Check)"
                                                    subtitle="Check items to include in today's Desi Special Thali. Unchecked items won't be added."
                                                    items={menuForm.desiChecklist || []}
                                                    accentColor="amber"
                                                    onToggle={(id) => toggleItemChecked('desiSpecial', id)}
                                                    onRemove={(id) => removeItemFromChecklist('desiSpecial', id)}
                                                    onCheckAll={(checked) => setAllChecked('desiSpecial', checked)}
                                                    onSync={() => syncFromSharedMenu('desiSpecial')}
                                                    newItemValue={newChecklistInputs.desiSpecial}
                                                    onNewItemChange={(val) => setNewChecklistInputs(prev => ({ ...prev, desiSpecial: val }))}
                                                    onAddNewItem={() => addNewItemToChecklist('desiSpecial')}
                                                />
                                            </details>
                                        </div>
                                    </div>

                                    {/* ---------------------------------------------------- */}
                                    {/* 3. PANEER SPECIAL THALI CARD                         */}
                                    {/* ---------------------------------------------------- */}
                                    <div className="bg-white rounded-2xl border border-stone-200 shadow-2xs hover:border-purple-300 transition-all p-4 sm:p-5 flex flex-col justify-between space-y-4">
                                        <div className="space-y-3.5">
                                            {/* Header */}
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <span className="font-black text-base text-stone-900 block">Paneer Special Thali</span>
                                                    <span className="text-[10px] font-extrabold text-purple-700 uppercase tracking-wide">
                                                        Royal Paneer Feast
                                                    </span>
                                                </div>
                                                <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={menuForm.paneerAvailable}
                                                        onChange={(e) => setMenuForm({ ...menuForm, paneerAvailable: e.target.checked })}
                                                        className="h-4 w-4 rounded border-stone-300 text-orange-600 focus:ring-orange-500"
                                                    />
                                                    <span className={menuForm.paneerAvailable ? "text-emerald-700" : "text-rose-600"}>
                                                        {menuForm.paneerAvailable ? "Active" : "Inactive"}
                                                    </span>
                                                </label>
                                            </div>

                                            {/* Description */}
                                            <Input
                                                value={menuForm.paneerDescription}
                                                onChange={(e) => setMenuForm({ ...menuForm, paneerDescription: e.target.value })}
                                                placeholder="Short description"
                                                className="text-xs text-stone-600 h-8"
                                            />

                                            {/* Paneer Sabji Name Input */}
                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-purple-900">Paneer Sabji Name</label>
                                                <Input
                                                    value={menuForm.paneerSabji}
                                                    onChange={(e) => setMenuForm({ ...menuForm, paneerSabji: e.target.value })}
                                                    placeholder="Paneer Butter Masala"
                                                    className="font-bold text-xs bg-purple-50/40 text-purple-950"
                                                />
                                                <div className="flex items-center gap-1 flex-wrap pt-0.5">
                                                    {POPULAR_PANEER_SABJIS.slice(0, 4).map(dish => (
                                                        <button
                                                            key={dish}
                                                            type="button"
                                                            onClick={() => setMenuForm(prev => ({ ...prev, paneerSabji: dish }))}
                                                            className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-purple-100 hover:bg-purple-200 text-purple-900 transition-colors cursor-pointer"
                                                        >
                                                            {dish}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div role="group" aria-label="Photo meal" className="flex gap-1 rounded-xl bg-stone-100 p-1">
                                                {(['lunch', 'dinner'] as const).map(slot => (
                                                    <button key={slot} type="button" aria-pressed={slot === previewSlot}
                                                        onClick={() => setPreviewSlot(slot)}
                                                        className="min-h-10 flex-1 rounded-lg text-xs font-bold text-stone-600 aria-pressed:bg-white aria-pressed:text-orange-800 aria-pressed:shadow-sm">
                                                        {slot === 'lunch' ? 'Lunch photo' : 'Dinner photo'}
                                                    </button>
                                                ))}
                                            </div>
                                            <div className="relative w-full h-32 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 group">
                                                <Image
                                                    src={(previewSlot === 'dinner' ? menuForm.paneerDinnerImage : menuForm.paneerImage) || "/thali-paneer.jpg"}
                                                    alt={`Paneer Special Thali · ${photoMeal}`}
                                                    fill
                                                    unoptimized
                                                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                                                />
                                                <span className="absolute bottom-1.5 right-1.5 bg-black/70 backdrop-blur-xs text-[10px] font-bold text-white px-2 py-0.5 rounded-md truncate max-w-[85%]">
                                                    {menuForm.paneerSabji || "Paneer"}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => quickGenerateAiPhoto("paneerSpecial")}
                                                    className="flex-1 h-8 text-xs font-bold text-purple-800 border-purple-200 hover:bg-purple-50"
                                                >
                                                    <Sparkles className="w-3.5 h-3.5 mr-1 text-purple-600" />
                                                    AI Photo
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => setActiveImageModal({
                                                        isOpen: true,
                                                        thaliId: "paneerSpecial",
                                                        slot: previewSlot,
                                                        title: `Paneer Special Thali · ${photoMeal}`,
                                                        currentImage: (previewSlot === 'dinner' ? menuForm.paneerDinnerImage : menuForm.paneerImage) || "/thali-paneer.jpg",
                                                        defaultImage: "/thali-paneer.jpg"
                                                    })}
                                                    className="h-8 text-xs font-bold text-stone-600 hover:text-stone-900"
                                                >
                                                    <Edit3 className="w-3.5 h-3.5 mr-1" />
                                                    Edit
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => setMenuForm(prev => ({ ...prev, [previewSlot === 'dinner' ? 'paneerDinnerImage' : 'paneerImage']: "/thali-paneer.jpg" }))}
                                                    className="h-8 text-xs text-stone-400 hover:text-stone-700 px-2"
                                                    title={`Reset ${photoMeal} photo`}
                                                >
                                                    <RotateCcw className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>

                                            {/* Price Input */}
                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-stone-700">Price (₹)</label>
                                                <div className="relative">
                                                    <span className="absolute left-3 top-2.5 text-xs font-black text-stone-400">₹</span>
                                                    <Input
                                                        type="number"
                                                        value={menuForm.paneerPrice}
                                                        onChange={(e) => setMenuForm({ ...menuForm, paneerPrice: Number(e.target.value) })}
                                                        className="font-black text-base pl-7"
                                                    />
                                                </div>
                                            </div>

                                            {/* Daily Items Checklist (Admin Daily Check) */}
                                            <details className="rounded-lg border border-stone-200">
                                                <summary className="cursor-pointer p-3 text-sm font-bold">
                                                    Thali items · {menuForm.paneerChecklist.filter(item => item.checked).length} selected
                                                </summary>
                                                <ThaliChecklistEditor
                                                    title="Daily Included Items (Admin Check)"
                                                    subtitle="Check items to include in today's Paneer Special Thali. Unchecked items won't be added."
                                                    items={menuForm.paneerChecklist || []}
                                                    accentColor="purple"
                                                    onToggle={(id) => toggleItemChecked('paneerSpecial', id)}
                                                    onRemove={(id) => removeItemFromChecklist('paneerSpecial', id)}
                                                    onCheckAll={(checked) => setAllChecked('paneerSpecial', checked)}
                                                    onSync={() => syncFromSharedMenu('paneerSpecial')}
                                                    newItemValue={newChecklistInputs.paneerSpecial}
                                                    onNewItemChange={(val) => setNewChecklistInputs(prev => ({ ...prev, paneerSpecial: val }))}
                                                    onAddNewItem={() => addNewItemToChecklist('paneerSpecial')}
                                                />
                                            </details>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* ========================================================== */}
                            {/* SECTION 4: LIVE CUSTOMER MENU PREVIEW (REAL-TIME REACTIVE) */}
                            {/* ========================================================== */}
                            <Card className="border-2 border-stone-800 shadow-md rounded-2xl overflow-hidden bg-stone-900 text-white">
                                <CardHeader className="bg-stone-950/80 border-b border-stone-800 py-4 px-4 sm:px-6">
                                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <span className="p-2 bg-orange-600 text-white rounded-xl">
                                                <Eye className="w-5 h-5" />
                                            </span>
                                            <div>
                                                <CardTitle className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                                                    Live Customer Menu Preview
                                                    <span className="text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                                                        Real-Time Generated
                                                    </span>
                                                </CardTitle>
                                                <p className="text-xs text-stone-400">
                                                    This preview shows the exact composed items customers will see on Tommalu. As you type above, this updates instantly.
                                                </p>
                                            </div>
                                        </div>

                                        {/* Slot Toggle for Preview */}
                                        <div className="flex items-center bg-stone-800 p-1 rounded-xl border border-stone-700">
                                            <button
                                                type="button"
                                                onClick={() => setPreviewSlot('lunch')}
                                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                                                    previewSlot === 'lunch'
                                                        ? 'bg-orange-600 text-white shadow-sm'
                                                        : 'text-stone-400 hover:text-white'
                                                }`}
                                            >
                                                <Sun className="w-3.5 h-3.5" />
                                                ☀️ Lunch Preview
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setPreviewSlot('dinner')}
                                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                                                    previewSlot === 'dinner'
                                                        ? 'bg-indigo-600 text-white shadow-sm'
                                                        : 'text-stone-400 hover:text-white'
                                                }`}
                                            >
                                                <Moon className="w-3.5 h-3.5" />
                                                🌙 Dinner Preview
                                            </button>
                                        </div>
                                    </div>
                                </CardHeader>

                                <CardContent className="p-4 sm:p-6 space-y-4">
                                    <div className="text-xs text-stone-400 flex items-center justify-between pb-2 border-b border-stone-800">
                                        <span>
                                            Showing composed menu for: <strong className="text-orange-400 uppercase">{previewSlot}</strong> ({previewSlot === 'lunch' ? '11:30 AM–2:00 PM' : '7:30 PM–10:00 PM'})
                                        </span>
                                        <span className="text-stone-500 text-[11px]">
                                            Active Sabji: <strong>{activePreviewSabji}</strong>
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        {/* Preview Card 1: Regular Thali */}
                                        <div className="bg-stone-950/70 border border-stone-800 rounded-xl p-4 space-y-3">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <span className="text-xs font-extrabold text-orange-400 uppercase tracking-wide block">
                                                        Everyday Value
                                                    </span>
                                                    <h4 className="font-black text-sm text-white">Regular Thali</h4>
                                                </div>
                                                <span className="text-base font-black text-white bg-stone-800 px-2.5 py-1 rounded-lg border border-stone-700">
                                                    ₹{menuForm.regularPrice}
                                                </span>
                                            </div>

                                            <div className="space-y-1.5 pt-1">
                                                <span className="text-[11px] font-bold text-stone-400 uppercase block">
                                                    Admin-Checked Items ({composedRegular.length}):
                                                </span>
                                                <div className="space-y-1">
                                                    {composedRegular.length === 0 ? (
                                                        <span className="text-rose-400 italic text-xs block py-1">
                                                            ⚠️ No items checked. Check items in card above to include.
                                                        </span>
                                                    ) : (
                                                        composedRegular.map((item, idx) => (
                                                            <div key={idx} className="flex items-center gap-2 text-xs text-stone-300 font-medium">
                                                                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                                                <span>{item}</span>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Preview Card 2: Desi Special Thali */}
                                        <div className="bg-stone-950/70 border border-amber-900/50 rounded-xl p-4 space-y-3">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <span className="text-xs font-extrabold text-amber-400 uppercase tracking-wide block">
                                                        Desi Ghee & Raita
                                                    </span>
                                                    <h4 className="font-black text-sm text-white">Desi Special Thali</h4>
                                                </div>
                                                <span className="text-base font-black text-white bg-amber-950/80 px-2.5 py-1 rounded-lg border border-amber-800/80">
                                                    ₹{menuForm.desiPrice}
                                                </span>
                                            </div>

                                            <div className="space-y-1.5 pt-1">
                                                <span className="text-[11px] font-bold text-stone-400 uppercase block">
                                                    Admin-Checked Items ({composedDesi.length}):
                                                </span>
                                                <div className="space-y-1">
                                                    {composedDesi.length === 0 ? (
                                                        <span className="text-rose-400 italic text-xs block py-1">
                                                            ⚠️ No items checked. Check items in card above to include.
                                                        </span>
                                                    ) : (
                                                        composedDesi.map((item, idx) => (
                                                            <div key={idx} className="flex items-center gap-2 text-xs text-stone-300 font-medium">
                                                                <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                                                <span>{item}</span>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Preview Card 3: Paneer Special Thali */}
                                        <div className="bg-stone-950/70 border border-purple-900/50 rounded-xl p-4 space-y-3">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <span className="text-xs font-extrabold text-purple-400 uppercase tracking-wide block">
                                                        Royal Paneer Feast
                                                    </span>
                                                    <h4 className="font-black text-sm text-white">Paneer Special Thali</h4>
                                                </div>
                                                <span className="text-base font-black text-white bg-purple-950/80 px-2.5 py-1 rounded-lg border border-purple-800/80">
                                                    ₹{menuForm.paneerPrice}
                                                </span>
                                            </div>

                                            <div className="space-y-1.5 pt-1">
                                                <span className="text-[11px] font-bold text-stone-400 uppercase block">
                                                    Admin-Checked Items ({composedPaneer.length}):
                                                </span>
                                                <div className="space-y-1">
                                                    {composedPaneer.length === 0 ? (
                                                        <span className="text-rose-400 italic text-xs block py-1">
                                                            ⚠️ No items checked. Check items in card above to include.
                                                        </span>
                                                    ) : (
                                                        composedPaneer.map((item, idx) => (
                                                            <div key={idx} className="flex items-center gap-2 text-xs text-stone-300 font-medium">
                                                                <Check className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                                                                <span>{item}</span>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    )}

                    {/* ============================================================== */}
                    {/* VIEW 2: SUNDAY SPECIAL MENU (SECTION 3)                         */}
                    {/* ============================================================== */}
                    {activeTab === 'sunday' && (
                        <div className="space-y-6 animate-in fade-in-50 duration-200">
                            {/* Sunday Policy Banner */}
                            <div className="p-4 bg-amber-500/10 border-2 border-amber-300 rounded-2xl text-xs text-amber-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
                                <div className="flex items-center gap-2.5">
                                    <Sparkles className="w-5 h-5 text-amber-600 shrink-0" />
                                    <div>
                                        <strong className="text-sm font-black block">Sunday Special Menu Mode Active</strong>
                                        <span className="text-stone-600">
                                            Standard weekday 3 thalis are disabled on Sundays. Customer app exclusively displays <strong>Sunday Lunch (Paratha Special)</strong> and <strong>Sunday Dinner (Special Feast)</strong>.
                                        </span>
                                    </div>
                                </div>
                                <Badge className="bg-amber-600 text-white font-extrabold text-xs px-2.5 py-1 shrink-0">
                                    Independent Weekend Menu
                                </Badge>
                            </div>

                            {/* 1. SUNDAY LUNCH: PARATHA SPECIAL MENU */}
                            <Card className="border border-orange-200/90 shadow-2xs rounded-2xl overflow-hidden bg-white">
                                <CardHeader className="bg-gradient-to-r from-orange-50 to-amber-50/50 border-b border-orange-200/80 py-4 px-4 sm:px-6">
                                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <span className="p-2 bg-orange-600 text-white rounded-xl">
                                                <Sun className="w-5 h-5" />
                                            </span>
                                            <div>
                                                <CardTitle className="text-base sm:text-lg font-black text-stone-900">
                                                    ☀️ Sunday Lunch — Paratha Special Menu
                                                </CardTitle>
                                                <p className="text-xs text-stone-500 font-medium">
                                                    Crispy stuffed parathas with fresh dahi, butter, chutney & achar.
                                                </p>
                                            </div>
                                        </div>

                                        <label className="flex items-center gap-2 text-xs font-bold cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-stone-200 shadow-2xs">
                                            <input
                                                type="checkbox"
                                                checked={menuForm.sundayLunchOpen}
                                                onChange={(e) => setMenuForm({ ...menuForm, sundayLunchOpen: e.target.checked })}
                                                className="h-4 w-4 rounded border-stone-300 text-orange-600 focus:ring-orange-500 cursor-pointer"
                                            />
                                            <span className={menuForm.sundayLunchOpen ? "text-emerald-700" : "text-rose-600"}>
                                                {menuForm.sundayLunchOpen ? "Lunch Slot Open" : "Lunch Slot Closed"}
                                            </span>
                                        </label>
                                    </div>
                                </CardHeader>

                                <CardContent className="p-4 sm:p-6 space-y-4">
                                    {/* Quick Presets */}
                                    <div className="flex items-center gap-2 flex-wrap bg-stone-50 p-2.5 rounded-xl border border-stone-200">
                                        <span className="text-[11px] font-black text-stone-600 uppercase">⚡ 1-Click Lunch Presets:</span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setMenuForm(prev => ({
                                                    ...prev,
                                                    sundayLunchItemName: "Sunday Special Paratha Menu",
                                                    sundayLunchPrice: 99,
                                                    sundayParathas: "Aloo Paratha, Paneer Paratha, Pyaj Paratha, Gobhi Paratha",
                                                    sundayLunchAccompaniments: "Fresh Dahi, Amul Butter, Hari Chutney, Achar",
                                                    sundayLunchImage: "/thali-enhanced.jpg"
                                                }));
                                                toast.success("Loaded 'Mix Paratha Platter' preset!");
                                            }}
                                            className="px-2.5 py-1 text-xs font-bold rounded-lg bg-orange-100 hover:bg-orange-200 text-orange-950 border border-orange-300 transition-colors cursor-pointer"
                                        >
                                            🥞 Mix Parathas (Aloo, Paneer, Pyaj, Gobhi)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setMenuForm(prev => ({
                                                    ...prev,
                                                    sundayLunchItemName: "Special Paneer & Aloo Paratha Brunch",
                                                    sundayLunchPrice: 109,
                                                    sundayParathas: "Desi Ghee Paneer Paratha, Spicy Aloo Paratha",
                                                    sundayLunchAccompaniments: "Thick Sweet Lassi / Dahi, Amul Butter, Garlic Dip",
                                                    sundayLunchImage: "/thali-enhanced.jpg"
                                                }));
                                                toast.success("Loaded 'Paneer & Aloo Paratha' preset!");
                                            }}
                                            className="px-2.5 py-1 text-xs font-bold rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 transition-colors cursor-pointer"
                                        >
                                            🧀 Royal Paneer & Aloo Paratha
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-stone-800">Lunch Menu Title</label>
                                            <Input
                                                value={menuForm.sundayLunchItemName}
                                                onChange={(e) => setMenuForm({ ...menuForm, sundayLunchItemName: e.target.value })}
                                                placeholder="e.g. Sunday Special Paratha Menu"
                                                className="font-bold text-sm bg-white"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-stone-800">Sunday Lunch Price (₹)</label>
                                            <Input
                                                type="number"
                                                value={menuForm.sundayLunchPrice}
                                                onChange={(e) => setMenuForm({ ...menuForm, sundayLunchPrice: Number(e.target.value) })}
                                                placeholder="99"
                                                className="font-bold text-sm bg-white"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-stone-800">🥞 Paratha Varieties (Customizable)</label>
                                            <Input
                                                value={menuForm.sundayParathas}
                                                onChange={(e) => setMenuForm({ ...menuForm, sundayParathas: e.target.value })}
                                                placeholder="Aloo Paratha, Paneer Paratha, Pyaj Paratha, Gobhi Paratha"
                                                className="text-xs bg-white"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-stone-800">Accompaniments (Dahi, Butter, Chutney)</label>
                                            <Input
                                                value={menuForm.sundayLunchAccompaniments}
                                                onChange={(e) => setMenuForm({ ...menuForm, sundayLunchAccompaniments: e.target.value })}
                                                placeholder="Fresh Dahi, Amul Butter, Hari Chutney, Achar"
                                                className="text-xs bg-white"
                                            />
                                        </div>
                                    </div>

                                    {/* Photo Row */}
                                    <div className="flex flex-col sm:flex-row items-center gap-3 bg-stone-50 p-3 rounded-xl border border-stone-200">
                                        <div className="relative w-24 h-18 rounded-lg overflow-hidden bg-stone-200 border shrink-0">
                                            <Image
                                                src={menuForm.sundayLunchImage || "/thali-enhanced.jpg"}
                                                alt="Sunday Lunch Parathas"
                                                fill
                                                unoptimized
                                                className="object-cover"
                                            />
                                        </div>
                                        <div className="flex-1 space-y-1 text-center sm:text-left">
                                            <span className="text-xs font-bold text-stone-800 block">Sunday Lunch Photo</span>
                                            <p className="text-[11px] text-stone-500">Displayed on customer lunch card.</p>
                                            <div className="flex items-center gap-2 pt-0.5 justify-center sm:justify-start">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => quickGenerateAiPhoto("sundayLunch")}
                                                    className="h-7 text-xs font-bold text-orange-700 border-orange-200 hover:bg-orange-50"
                                                >
                                                    <Sparkles className="w-3.5 h-3.5 mr-1 text-orange-600" />
                                                    ✨ Match Paratha Photo
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => setActiveImageModal({
                                                        isOpen: true,
                                                        thaliId: "sundayLunch",
                                                        title: "Sunday Lunch: Paratha Menu",
                                                        currentImage: menuForm.sundayLunchImage || "/thali-enhanced.jpg",
                                                        defaultImage: "/thali-enhanced.jpg"
                                                    })}
                                                    className="h-7 text-xs font-bold text-stone-600 hover:text-stone-900"
                                                >
                                                    <Edit3 className="w-3.5 h-3.5 mr-1" />
                                                    Edit Photo
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* 2. SUNDAY DINNER: SPECIAL FEAST */}
                            <Card className="border border-indigo-200/90 shadow-2xs rounded-2xl overflow-hidden bg-white">
                                <CardHeader className="bg-gradient-to-r from-indigo-50 to-purple-50/50 border-b border-indigo-200/80 py-4 px-4 sm:px-6">
                                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <span className="p-2 bg-indigo-600 text-white rounded-xl">
                                                <Moon className="w-5 h-5" />
                                            </span>
                                            <div>
                                                <CardTitle className="text-base sm:text-lg font-black text-stone-900">
                                                    🌙 Sunday Dinner — Special Feast
                                                </CardTitle>
                                                <p className="text-xs text-stone-500 font-medium">
                                                    Royal weekend dinner feast with special dishes, dessert & traditional breads.
                                                </p>
                                            </div>
                                        </div>

                                        <label className="flex items-center gap-2 text-xs font-bold cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-stone-200 shadow-2xs">
                                            <input
                                                type="checkbox"
                                                checked={menuForm.sundayDinnerOpen}
                                                onChange={(e) => setMenuForm({ ...menuForm, sundayDinnerOpen: e.target.checked })}
                                                className="h-4 w-4 rounded border-stone-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                                            />
                                            <span className={menuForm.sundayDinnerOpen ? "text-emerald-700" : "text-rose-600"}>
                                                {menuForm.sundayDinnerOpen ? "Dinner Slot Open" : "Dinner Slot Closed"}
                                            </span>
                                        </label>
                                    </div>
                                </CardHeader>

                                <CardContent className="p-4 sm:p-6 space-y-4">
                                    {/* Quick Presets */}
                                    <div className="flex items-center gap-2 flex-wrap bg-stone-50 p-2.5 rounded-xl border border-stone-200">
                                        <span className="text-[11px] font-black text-stone-600 uppercase">⚡ 1-Click Dinner Presets:</span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setMenuForm(prev => ({
                                                    ...prev,
                                                    sundayItemName: "Rajasthani Dal Baati Churma Special",
                                                    sundayPrice: 149,
                                                    specialSabzi: "Gatta Masala Curry",
                                                    dal: "Panchmel Dal Tadka in Desi Ghee",
                                                    rice: "Jeera Rice",
                                                    rotiPuri: "4 Desi Ghee Baati",
                                                    salad: "Lahsun Chutney & Pyaj Salad",
                                                    dessert: "Desi Ghee Churma Ladoo",
                                                    sundayDescription: "Authentic Rajasthani Dal Baati Churma cooked in pure desi ghee.",
                                                    sundayImage: "/thali-dal-baati.jpg"
                                                }));
                                                toast.success("Loaded 'Dal Baati Churma' preset!");
                                            }}
                                            className="px-2.5 py-1 text-xs font-bold rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-950 border border-indigo-300 transition-colors cursor-pointer"
                                        >
                                            🍲 Dal Baati Churma (₹149)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setMenuForm(prev => ({
                                                    ...prev,
                                                    sundayItemName: "Sunday Special Chole Bhature Feast",
                                                    sundayPrice: 129,
                                                    specialSabzi: "Amritsari Pindi Chole",
                                                    dal: "Boondi Raita",
                                                    rice: "Jeera Rice",
                                                    rotiPuri: "2 Fluffy Paneer Bhature",
                                                    salad: "Sirka Pyaz, Green Chilli & Achar",
                                                    dessert: "1 Hot Gulab Jamun",
                                                    sundayDescription: "Authentic Sunday Chole Bhature with spicy chole, fresh bhature & sweet.",
                                                    sundayImage: "/thali-chole-bhature.jpg"
                                                }));
                                                toast.success("Loaded 'Chole Bhature' preset!");
                                            }}
                                            className="px-2.5 py-1 text-xs font-bold rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 transition-colors cursor-pointer"
                                        >
                                            🥘 Chole Bhature Feast (₹129)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setMenuForm(prev => ({
                                                    ...prev,
                                                    sundayItemName: "Shahi Paneer Royal Sunday Feast",
                                                    sundayPrice: 149,
                                                    specialSabzi: "Shahi Paneer Butter Masala",
                                                    dal: "Dal Makhani Tadka",
                                                    rice: "Matar Pulao",
                                                    rotiPuri: "4 Butter Tawa Roti / Poori",
                                                    salad: "Green Salad & Mint Chutney",
                                                    dessert: "1 Gulab Jamun",
                                                    sundayDescription: "Royal Sunday dinner feast with rich paneer and sweet.",
                                                    sundayImage: "/thali-paneer.jpg"
                                                }));
                                                toast.success("Loaded 'Shahi Paneer Feast' preset!");
                                            }}
                                            className="px-2.5 py-1 text-xs font-bold rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-950 border border-purple-300 transition-colors cursor-pointer"
                                        >
                                            🧀 Shahi Paneer Feast (₹149)
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-stone-800">Feast Title / Special Item</label>
                                            <Input
                                                value={menuForm.sundayItemName}
                                                onChange={(e) => setMenuForm({ ...menuForm, sundayItemName: e.target.value })}
                                                placeholder="e.g. Rajasthani Royal Feast / Dal Baati Churma"
                                                className="font-bold text-sm bg-white"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-stone-800">Sunday Dinner Special Price (₹)</label>
                                            <Input
                                                type="number"
                                                value={menuForm.sundayPrice}
                                                onChange={(e) => setMenuForm({ ...menuForm, sundayPrice: Number(e.target.value) })}
                                                placeholder="149"
                                                className="font-bold text-sm bg-white"
                                            />
                                        </div>
                                    </div>

                                    {/* 6 Structured Dishes */}
                                    <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 space-y-3">
                                        <h5 className="font-extrabold text-xs text-stone-900 uppercase tracking-wide">
                                            🍱 Sunday Dinner Dishes (Configurable)
                                        </h5>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label className="text-[11px] font-bold text-stone-700">1. Sabzi / Special Dish</label>
                                                <Input
                                                    value={menuForm.specialSabzi}
                                                    onChange={(e) => setMenuForm({ ...menuForm, specialSabzi: e.target.value })}
                                                    placeholder="Gatta Masala Curry"
                                                    className="text-xs bg-white"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[11px] font-bold text-stone-700">2. Dal</label>
                                                <Input
                                                    value={menuForm.dal}
                                                    onChange={(e) => setMenuForm({ ...menuForm, dal: e.target.value })}
                                                    placeholder="Panchmel Dal Tadka"
                                                    className="text-xs bg-white"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[11px] font-bold text-stone-700">3. Rice</label>
                                                <Input
                                                    value={menuForm.rice}
                                                    onChange={(e) => setMenuForm({ ...menuForm, rice: e.target.value })}
                                                    placeholder="Jeera Rice"
                                                    className="text-xs bg-white"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[11px] font-bold text-stone-700">4. Breads / Baati / Puri</label>
                                                <Input
                                                    value={menuForm.rotiPuri}
                                                    onChange={(e) => setMenuForm({ ...menuForm, rotiPuri: e.target.value })}
                                                    placeholder="4 Desi Ghee Baati"
                                                    className="text-xs bg-white"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[11px] font-bold text-stone-700">5. Salad</label>
                                                <Input
                                                    value={menuForm.salad}
                                                    onChange={(e) => setMenuForm({ ...menuForm, salad: e.target.value })}
                                                    placeholder="Lahsun Chutney & Salad"
                                                    className="text-xs bg-white"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[11px] font-bold text-stone-700">6. Dessert</label>
                                                <Input
                                                    value={menuForm.dessert}
                                                    onChange={(e) => setMenuForm({ ...menuForm, dessert: e.target.value })}
                                                    placeholder="Churma Ladoo"
                                                    className="text-xs bg-white"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Photo Row */}
                                    <div className="flex flex-col sm:flex-row items-center gap-3 bg-stone-50 p-3 rounded-xl border border-stone-200">
                                        <div className="relative w-24 h-18 rounded-lg overflow-hidden bg-stone-200 border shrink-0">
                                            <Image
                                                src={menuForm.sundayImage || "/thali-enhanced.jpg"}
                                                alt="Sunday Dinner Feast"
                                                fill
                                                unoptimized
                                                className="object-cover"
                                            />
                                        </div>
                                        <div className="flex-1 space-y-1 text-center sm:text-left">
                                            <span className="text-xs font-bold text-stone-800 block">Sunday Dinner Photo</span>
                                            <p className="text-[11px] text-stone-500">Displayed on customer dinner feast card.</p>
                                            <div className="flex items-center gap-2 pt-0.5 justify-center sm:justify-start">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => quickGenerateAiPhoto("sunday")}
                                                    className="h-7 text-xs font-bold text-indigo-700 border-indigo-200 hover:bg-indigo-50"
                                                >
                                                    <Sparkles className="w-3.5 h-3.5 mr-1 text-indigo-600" />
                                                    ✨ Match Feast Photo
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => setActiveImageModal({
                                                        isOpen: true,
                                                        thaliId: "sunday",
                                                        title: "Sunday Dinner: Special Feast",
                                                        currentImage: menuForm.sundayImage || "/thali-enhanced.jpg",
                                                        defaultImage: "/thali-enhanced.jpg"
                                                    })}
                                                    className="h-7 text-xs font-bold text-stone-600 hover:text-stone-900"
                                                >
                                                    <Edit3 className="w-3.5 h-3.5 mr-1" />
                                                    Edit Photo
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    )}
                </div>
            )}

            {/* ============================================================== */}
            {/* FLOATING STICKY ACTION BAR (VISIBLE WHEN UNSAVED CHANGES EXIST) */}
            {/* ============================================================== */}
            {isDirty && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-11/12 max-w-xl bg-stone-900 text-white rounded-2xl shadow-2xl border border-stone-800 p-3 sm:p-4 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-3">
                    <div className="flex items-center gap-2.5">
                        <span className="w-3 h-3 rounded-full bg-amber-400 animate-pulse shrink-0" />
                        <div>
                            <span className="font-extrabold text-xs block text-stone-100">
                                Unsaved Menu Changes
                            </span>
                            <span className="text-[11px] text-stone-400">
                                Click Save & Publish to push changes live to customers.
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                if (confirm("Discard all unsaved edits?")) {
                                    setMenuForm(JSON.parse(initialFormRef.current));
                                }
                            }}
                            className="h-8 text-xs font-bold text-stone-400 hover:text-white"
                        >
                            Discard
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            onClick={() => handleSave()}
                            disabled={updateMenu.isPending}
                            className="h-8 bg-orange-600 hover:bg-orange-700 text-white font-black text-xs px-3 shadow-sm cursor-pointer"
                        >
                            {updateMenu.isPending ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <>
                                    <Save className="w-3.5 h-3.5 mr-1" />
                                    Publish Menu
                                </>
                            )}
                        </Button>
                    </div>
                </div>
            )}

            {/* AI Photo Studio & Prompt Editor Modal */}
            {activeImageModal && (
                <AiThaliImageModal
                    isOpen={activeImageModal.isOpen}
                    onClose={() => setActiveImageModal(null)}
                    thaliId={activeImageModal.thaliId}
                    thaliTitle={activeImageModal.title}
                    currentImage={activeImageModal.currentImage}
                    defaultImage={activeImageModal.defaultImage}
                    menuDetails={{
                        sabji: activeImageModal.slot === 'dinner' ? menuForm.dinnerSabji : menuForm.lunchSabji,
                        paneerSabji: menuForm.paneerSabji,
                        rotiName: menuForm.rotiName,
                        rotiQty: menuForm.rotiQty,
                        items: activeImageModal.slot === 'dinner' ? menuForm.dinnerItemsList : menuForm.lunchItemsList,
                        isSunday: isSelectedDateSunday,
                        sundayItem: activeImageModal.thaliId === "sundayLunch" 
                            ? menuForm.sundayParathas 
                            : (menuForm.sundayItemName || menuForm.specialSabzi)
                    }}
                    onApplyImage={(newUrl) => {
                        if (activeImageModal.thaliId === "regular") {
                            setMenuForm(prev => ({ ...prev, [activeImageModal.slot === 'dinner' ? 'regularDinnerImage' : 'regularImage']: newUrl }));
                        } else if (activeImageModal.thaliId === "desiSpecial") {
                            setMenuForm(prev => ({ ...prev, [activeImageModal.slot === 'dinner' ? 'desiDinnerImage' : 'desiImage']: newUrl }));
                        } else if (activeImageModal.thaliId === "paneerSpecial") {
                            setMenuForm(prev => ({ ...prev, [activeImageModal.slot === 'dinner' ? 'paneerDinnerImage' : 'paneerImage']: newUrl }));
                        } else if (activeImageModal.thaliId === "sundayLunch") {
                            setMenuForm(prev => ({ ...prev, sundayLunchImage: newUrl }));
                        } else {
                            setMenuForm(prev => ({ ...prev, sundayImage: newUrl }));
                        }
                    }}
                />
            )}
        </div>
    );
}
