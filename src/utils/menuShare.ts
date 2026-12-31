import { regularMenu } from './regularMenu';
import { format } from "date-fns";

interface MenuShareData {
    date: string | Date;
    lunchSabji: string;
    lunchItems?: string[];
    dinnerSabji: string;
    dinnerItems?: string[];
    lunchPrice?: number;
    dinnerPrice?: number;
    isSunday?: boolean;
    sundayItem?: string;
    sundayLunchName?: string;
    sundayDinnerName?: string;
    regularAvailable?: boolean;
    specials?: {name: string; price: number}[];
}

export const generateMenuShareText = (data: MenuShareData): string => {
    const date = typeof data.date === 'string' ? new Date(data.date.slice(0, 10) + 'T12:00:00') : data.date;
    const lines = [`*Tommalu · ${format(date, 'EEE, MMM do')}*`];
    if (data.isSunday || data.regularAvailable !== false) {
        if (!data.isSunday) lines.push('*Regular Thali*');
        for (const slot of ['lunch', 'dinner'] as const) {
            const lunch = slot === 'lunch';
            const title = lunch ? 'Lunch · 11:30 AM–2 PM' : 'Dinner · 7:30–10 PM';
            const name = lunch ? data.sundayLunchName : data.sundayDinnerName;
            const price = lunch ? data.lunchPrice : data.dinnerPrice;
            const items = lunch ? data.lunchItems : data.dinnerItems;
            lines.push('', title + (data.isSunday && name ? ' · ' + name : '') + (price ? ' — ₹' + price : ''));
            lines.push((data.isSunday ? items || [] : regularMenu(lunch ? data.lunchSabji : data.dinnerSabji, items)).join(' · '));
        }
    }
    if (!data.isSunday) for (const t of data.specials || []) lines.push('', t.name + ' — ₹' + t.price);
    return [...lines, '', 'Order: https://tommalu.com/homemade', 'Call / WhatsApp 7742892352'].join('\n');
};
