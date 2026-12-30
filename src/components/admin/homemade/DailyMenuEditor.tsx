'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { format, addDays, subDays } from 'date-fns';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Share2,
  Sun,
  Moon,
  Camera,
  Check,
  X,
  CalendarDays,
} from 'lucide-react';
import { toast } from 'sonner';
import { useDailyMenu, useUpdateDailyMenu } from '@/hooks/api/use-homemade-food';
import { AiThaliImageModal, matchAiImageForMenu } from './AiThaliImageModal';
import { parseCommaItems, extractUniqueItems } from '@/utils/menuComposition';
const button =
  'inline-flex items-center justify-center gap-1.5 min-h-11 px-3 rounded-xl text-sm font-bold disabled:opacity-50 cursor-pointer';
const outline = button + ' bg-white border border-stone-200 text-stone-800 hover:bg-stone-50';
const field =
  'w-full min-w-0 h-11 rounded-xl border border-stone-200 bg-white px-3 text-base font-medium text-stone-900 focus:outline-orange-700';
const card = 'min-w-0 rounded-2xl border border-stone-200 bg-white p-3.5 sm:p-5 space-y-3';
const meals = ['lunch', 'dinner'] as const;
type Slot = (typeof meals)[number];
const time = { lunch: '11:30 AM–2 PM', dinner: '7:30–10 PM' };
const label = { lunch: 'Lunch', dinner: 'Dinner' };
function Meal({ slot }: { slot: Slot }) {
  const Icon = slot === 'lunch' ? Sun : Moon;
  return (
    <div className="flex items-center gap-2">
      <span
        className={
          'grid size-9 place-items-center rounded-xl ' +
          (slot === 'lunch' ? 'bg-orange-100 text-orange-800' : 'bg-indigo-100 text-indigo-800')
        }
      >
        <Icon size={19} />
      </span>
      <div>
        <h2 className="font-bold leading-5">{label[slot]}</h2>
        <div className="text-xs text-stone-600">{time[slot]}</div>
      </div>
    </div>
  );
}
function Switch({ on, title, change }: { on: boolean; title: string; change: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={title}
      aria-checked={on}
      onClick={change}
      className={button + ' px-1 ' + (on ? 'text-emerald-800' : 'text-stone-600')}
    >
      {on ? 'Open' : 'Closed'}
      <span className={'rounded-full p-1 w-10 ' + (on ? 'bg-emerald-700' : 'bg-stone-400')}>
        <span className={'block size-4 rounded-full bg-white ' + (on ? 'ml-auto' : '')} />
      </span>
    </button>
  );
}
const POPULAR_LUNCH_SABJIS = [
  'Aloo Pyaj',
  'Mix Veg',
  'Dal Palak',
  'Rajma',
  'Lauki Chana Dal',
  'Gajar Matar',
  'Aloo Matar',
];
const POPULAR_DINNER_SABJIS = [
  'Sev Tamatar',
  'Kadhi Pakoda',
  'Baingan Bharta',
  'Chole Masala',
  'Dal Tadka',
  'Aloo Shimla Mirch',
];

const sideKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

function dailySides(value: string) {
  const names = new Map<string, string>();
  for (const item of value.split(',')) {
    const key = sideKey(item);
    if (key && !names.has(key)) names.set(key, item.trim());
  }
  return names;
}

function DailySides({
  lunch,
  dinner,
  onChange,
}: {
  lunch: string;
  dinner: string;
  onChange: (lunch: string, dinner: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const [target, setTarget] = useState('both');
  const meals = { lunch: dailySides(lunch), dinner: dailySides(dinner) };
  const rows = new Map([...meals.dinner, ...meals.lunch]);
  const groups = [
    { label: 'Both meals', keys: [...meals.lunch.keys()].filter((k) => meals.dinner.has(k)) },
    { label: 'Lunch only', keys: [...meals.lunch.keys()].filter((k) => !meals.dinner.has(k)) },
    { label: 'Dinner only', keys: [...meals.dinner.keys()].filter((k) => !meals.lunch.has(k)) },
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
      <summary className="cursor-pointer list-none min-h-11">
        <span className="flex items-center justify-between text-sm font-bold">
          Side dishes
          <span className="text-orange-800 group-open:hidden">Edit items</span>
          <span className="hidden text-orange-800 group-open:inline">Done</span>
        </span>
        <span className="mt-2 grid gap-1 text-sm group-open:hidden">
          {groups.map(
            ({ label, keys }) =>
              keys.length > 0 && (
                <span key={label} className="grid grid-cols-[5rem_1fr] gap-2">
                  <span className="text-xs font-medium leading-5 text-stone-500">{label}</span>
                  <span className="min-w-0 break-words text-stone-800">
                    {keys.map((k) => rows.get(k)).join(' · ')}
                  </span>
                </span>
              ),
          )}
          {!rows.size && 'No items added'}
        </span>
      </summary>
      <table className="mt-3 w-full table-fixed text-sm">
        <thead>
          <tr className="text-xs">
            <th className="text-left text-stone-600">Item</th>
            <th className="w-16 text-orange-800">Lunch</th>
            <th className="w-16 text-indigo-800">Dinner</th>
          </tr>
        </thead>
        <tbody>
          {[...rows].map(([key, name]) => (
            <tr key={key} className="border-b border-stone-100">
              <th scope="row" className="break-words text-left font-medium">
                {name}
              </th>
              {(['lunch', 'dinner'] as const).map((slot) => (
                <td key={slot}>
                  <label className="flex h-11 cursor-pointer items-center justify-center">
                    <input
                      type="checkbox"
                      aria-label={name + ' ' + slot}
                      className="h-5 w-5 accent-orange-600"
                      checked={meals[slot].has(key)}
                      onChange={(event) => {
                        if (event.target.checked) meals[slot].set(key, name);
                        else meals[slot].delete(key);
                        emit();
                      }}
                    />
                  </label>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          className="h-11 min-w-0 basis-full rounded-lg border px-3 text-base sm:flex-1"
          aria-label="New side items"
          placeholder="Dal, Rice, Salad"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              add();
            }
          }}
        />
        <select
          aria-label="Add to"
          className="h-11 rounded-lg border px-2 text-sm"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        >
          <option value="both">Both meals</option>
          <option value="lunch">Lunch only</option>
          <option value="dinner">Dinner only</option>
        </select>
        <button
          type="button"
          disabled={!dailySides(draft).size}
          onClick={add}
          className="rounded-lg bg-orange-700 px-4 text-sm font-bold text-white disabled:opacity-50"
        >
          + Add
        </button>
      </div>
    </details>
  );
}

const POPULAR_PANEER_SABJIS = [
  'Paneer Butter Masala',
  'Shahi Paneer',
  'Kadhai Paneer',
  'Matar Paneer',
  'Palak Paneer',
  'Paneer Do Pyaza',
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
  if (
    l.includes('sabji') ||
    l.includes('paneer') ||
    l.includes('aloo') ||
    l.includes('curry') ||
    l.includes('bhindi') ||
    l.includes('matar') ||
    l.includes('gobhi')
  )
    return 'Sabji';
  if (
    l.includes('roti') ||
    l.includes('phulka') ||
    l.includes('chapati') ||
    l.includes('puri') ||
    l.includes('baati')
  )
    return 'Roti';
  if (l.includes('dal')) return 'Dal';
  if (l.includes('rice') || l.includes('chawal')) return 'Rice';
  if (l.includes('raita')) return 'Raita';
  if (l.includes('chutney')) return 'Chutney';
  if (l.includes('chach') || l.includes('chhach') || l.includes('lassi')) return 'Beverage';
  if (l.includes('salad') || l.includes('pyaj')) return 'Salad';
  if (
    l.includes('jamun') ||
    l.includes('sweet') ||
    l.includes('halwa') ||
    l.includes('ladoo') ||
    l.includes('churma')
  )
    return 'Sweet';
  if (l.includes('papad') || l.includes('achar')) return 'Extra';
  return 'Item';
}

export function buildChecklistFromSavedOrDefaults(
  savedItems: any,
  fallbackSabji: string,
  fallbackRoti: string,
  fallbackAcc: string,
  fallbackUnique: string = '',
): ThaliChecklistItem[] {
  // If the database already has saved items for this thali, load them as admin-checked
  if (Array.isArray(savedItems) && savedItems.length > 0) {
    return savedItems.map((name, idx) => ({
      id: `saved-${idx}-${String(name)
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}]/gu, '')}`,
      name: String(name).trim(),
      checked: true,
      tag: deduceTag(String(name)),
    }));
  }

  // Otherwise build candidate items from the shared daily setup for the admin to review & check
  const list: ThaliChecklistItem[] = [];
  const seen = new Set<string>();

  const addCand = (itemName: string, tag?: string) => {
    const clean = itemName.trim();
    if (!clean) return;
    const key = clean.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
    if (!seen.has(key)) {
      seen.add(key);
      list.push({
        id: `cand-${list.length}-${key}`,
        name: clean,
        checked: true,
        tag: tag || deduceTag(clean),
      });
    }
  };

  if (fallbackSabji) addCand(fallbackSabji, 'Sabji');
  if (fallbackRoti) addCand(fallbackRoti, 'Roti');
  parseCommaItems(fallbackAcc).forEach((acc) => addCand(acc));
  parseCommaItems(fallbackUnique).forEach((u) => addCand(u, 'Special'));
  return list;
}

function getTodayInKolkata(): Date {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(now);
    const y = Number(parts.find((p) => p.type === 'year')?.value || now.getFullYear());
    const m = Number(parts.find((p) => p.type === 'month')?.value || now.getMonth() + 1);
    const d = Number(parts.find((p) => p.type === 'day')?.value || now.getDate());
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
export function DailyMenuEditor() {
  // Current date state
  const [date, setDate] = useState<Date>(() => getTodayInKolkata());
  const dateStr = format(date, 'yyyy-MM-dd');

  return <DatedMenu key={dateStr} date={date} setDate={setDate} dateStr={dateStr} />;
}
function DatedMenu({ date, dateStr, setDate }: { date: Date; dateStr: string; setDate: (date: Date) => void }) {
  const sunday = date.getDay() === 0;
  const [section, setSection] = useState(sunday ? 'Sunday' : 'Daily menu');
  const [previewSlot, setPreviewSlot] = useState<Slot>('lunch');
  const { data: menuData, isLoading: isMenuLoading, refetch } = useDailyMenu(dateStr);
  const [baseline, setBaseline] = useState('');
  const updateMenu = useUpdateDailyMenu();

  // Default Form State
  const defaultForm = {
    // Section 1: Shared Daily Menu
    lunchSabji: 'Aloo Palak',
    dinnerSabji: 'Sev Tamatar',
    lunchItemsList: 'Dal Tadka, Steamed Rice, Green Salad, Desi Chach',
    dinnerItemsList: 'Dal Tadka, Steamed Rice, Green Salad',
    rotiName: 'Ghee Roti',
    rotiType: 'Ghee Roti',
    rotiQty: 4,
    extraRotiPrice: 10,

    // Section 2: Weekday Three Thalis
    regularPrice: 99,
    regularAvailable: true,
    regularImage: '/thali-regular.jpg',
    regularDinnerImage: '/thali-regular.jpg',
    regularDescription: 'Daily comfort meal with home-style goodness',
    regularUniqueItems: '',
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
    desiImage: '/thali-desi.jpg',
    desiDinnerImage: '/thali-desi.jpg',
    desiDescription: 'Rich meal with extra roti, raita & garlic chutney',
    desiUniqueItems: 'Boondi Raita, Lahsun Chutney, 5 Ghee Roti',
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
    paneerImage: '/thali-paneer.jpg',
    paneerDinnerImage: '/thali-paneer.jpg',
    paneerSabji: 'Paneer Butter Masala',
    paneerDescription: 'Premium royal feast with rich paneer delicacy & sweet',
    paneerUniqueItems: 'Boondi Raita, 1 Gulab Jamun',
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
    sundayLunchItemName: 'Sunday Special Paratha Menu',
    sundayLunchPrice: 99,
    sundayParathas: 'Aloo Paratha, Paneer Paratha, Pyaj Paratha, Gobhi Paratha',
    sundayLunchAccompaniments: 'Fresh Dahi, Amul Butter, Hari Chutney, Achar',
    sundayLunchImage: '/thali-enhanced.jpg',
    sundayLunchOpen: true,

    // Sunday Dinner (Special Feast)
    sundayItemName: 'Rajasthani Dal Baati Churma Special',
    sundayPrice: 149,
    specialSabzi: 'Gatta Masala Curry',
    dal: 'Panchmel Dal Tadka in Desi Ghee',
    rice: 'Jeera Rice',
    rotiPuri: '4 Desi Ghee Baati',
    salad: 'Lahsun Chutney & Pyaj Salad',
    dessert: 'Desi Ghee Churma Ladoo',
    sundayDescription: 'Authentic Rajasthani Dal Baati Churma cooked in pure desi ghee.',
    sundayImage: '/thali-dal-baati.jpg',
    sundayDinnerOpen: true,
    isSundayConfigured: false,

    // Emergency / Operational Switch
    isServiceOff: false,
  };

  const [menuForm, setMenuForm] = useState(defaultForm);

  const isDirty = !!baseline && JSON.stringify(menuForm) !== baseline;
  useEffect(() => {
    if (!isDirty) return;
    const guard = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [isDirty]);
  const [newChecklistInputs, setNewChecklistInputs] = useState<{
    regular: string;
    desiSpecial: string;
    paneerSpecial: string;
  }>({
    regular: '',
    desiSpecial: '',
    paneerSpecial: '',
  });

  // Checkbox toggling handler for items in a thali checklist
  const toggleItemChecked = (thaliKey: 'regular' | 'desiSpecial' | 'paneerSpecial', itemId: string) => {
    setMenuForm((prev) => {
      const listKey =
        thaliKey === 'regular'
          ? 'regularChecklist'
          : thaliKey === 'desiSpecial'
            ? 'desiChecklist'
            : 'paneerChecklist';
      const currentList = prev[listKey] || [];
      const updated = currentList.map((item) => (item.id === itemId ? { ...item, checked: !item.checked } : item));
      return { ...prev, [listKey]: updated };
    });
  };

  // Remove item completely from a thali checklist
  const removeItemFromChecklist = (thaliKey: 'regular' | 'desiSpecial' | 'paneerSpecial', itemId: string) => {
    setMenuForm((prev) => {
      const listKey =
        thaliKey === 'regular'
          ? 'regularChecklist'
          : thaliKey === 'desiSpecial'
            ? 'desiChecklist'
            : 'paneerChecklist';
      const currentList = prev[listKey] || [];
      const updated = currentList.filter((item) => item.id !== itemId);
      return { ...prev, [listKey]: updated };
    });
  };

  // Check all or uncheck all items in a thali checklist
  const setAllChecked = (thaliKey: 'regular' | 'desiSpecial' | 'paneerSpecial', checked: boolean) => {
    setMenuForm((prev) => {
      const listKey =
        thaliKey === 'regular'
          ? 'regularChecklist'
          : thaliKey === 'desiSpecial'
            ? 'desiChecklist'
            : 'paneerChecklist';
      const currentList = prev[listKey] || [];
      const updated = currentList.map((item) => ({ ...item, checked }));
      return { ...prev, [listKey]: updated };
    });
  };

  // Add a new unique item to a thali checklist
  const addNewItemToChecklist = (thaliKey: 'regular' | 'desiSpecial' | 'paneerSpecial') => {
    const rawName = newChecklistInputs[thaliKey]?.trim();
    if (!rawName) return;

    setMenuForm((prev) => {
      const listKey =
        thaliKey === 'regular'
          ? 'regularChecklist'
          : thaliKey === 'desiSpecial'
            ? 'desiChecklist'
            : 'paneerChecklist';
      const currentList = prev[listKey] || [];
      const key = rawName.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
      if (currentList.some((i) => i.name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '') === key)) {
        toast.error(`"${rawName}" is already in this checklist!`);
        return prev;
      }
      const newItem: ThaliChecklistItem = {
        id: `user-${Date.now()}-${key}`,
        name: rawName,
        checked: true,
        tag: deduceTag(rawName),
      };
      return { ...prev, [listKey]: [...currentList, newItem] };
    });

    setNewChecklistInputs((prev) => ({ ...prev, [thaliKey]: '' }));
    toast.success(`Added "${rawName}" to checklist!`);
  };

  // Re-sync checklist candidate items from Daily Shared Menu setup (Section 1)
  const syncFromSharedMenu = (thaliKey: 'regular' | 'desiSpecial' | 'paneerSpecial') => {
    setMenuForm((prev) => {
      const listKey =
        thaliKey === 'regular'
          ? 'regularChecklist'
          : thaliKey === 'desiSpecial'
            ? 'desiChecklist'
            : 'paneerChecklist';
      const fallbackSabji =
        thaliKey === 'paneerSpecial' ? prev.paneerSabji || 'Paneer Butter Masala' : '1 Seasonal Sabji';
      const fallbackRoti =
        thaliKey === 'desiSpecial' ? `${prev.rotiQty + 1} ${prev.rotiType}` : `${prev.rotiQty} ${prev.rotiType}`;
      const fallbackUnique =
        thaliKey === 'desiSpecial'
          ? ['Boondi Raita', 'Lahsun Chutney']
          : thaliKey === 'paneerSpecial'
            ? ['Boondi Raita', '1 Gulab Jamun']
            : [];

      const synced = buildChecklistFromSavedOrDefaults(
        null,
        fallbackSabji,
        fallbackRoti,
        prev.lunchItemsList,
        fallbackUnique.join(', '),
      );
      return { ...prev, [listKey]: synced };
    });
    toast.success(`Checklist reset using lunch items and thali defaults.`);
  };

  // AI Photo Studio Modal State
  const [activeImageModal, setActiveImageModal] = useState<{
    isOpen: boolean;
    thaliId: 'regular' | 'desiSpecial' | 'paneerSpecial' | 'sunday' | 'sundayLunch';
    title: string;
    slot?: 'lunch' | 'dinner';
    currentImage: string;
    defaultImage: string;
  } | null>(null);

  const lastLoaded = React.useRef<unknown>(null);
  // Populate data from API
  useEffect(() => {
    if (menuData?.data && lastLoaded.current !== menuData && !isDirty) {
      lastLoaded.current = menuData;
      const m = menuData.data;
      const thalis = m.thalis || {};
      const sm = m.sundayMenu || {};
      const wm = m.weekdayMenu || {};
      const prod = m.product || {};

      // Roti settings
      let loadedRotiName = wm.rotiType || prod.rotiType || 'Ghee Roti';
      let loadedRotiQty = Number(wm.defaultRotiQty || prod.defaultRotiQty || 4);

      // Extract shared accompaniments
      const parseAccList = (items: any, fallback: string) => {
        if (!items) return fallback;
        if (Array.isArray(items)) {
          // Filter out roti strings so roti stays cleanly in its dedicated settings
          const filtered = items.filter((i) => !String(i).toLowerCase().includes('roti'));
          return filtered.join(', ');
        }
        return String(items);
      };

      const lunchAcc = parseAccList(
        prod.lunchItems || wm.lunchItems,
        'Dal Tadka, Steamed Rice, Green Salad, Desi Chach',
      );
      const dinnerAcc = parseAccList(prod.dinnerItems || wm.dinnerItems, 'Dal Tadka, Steamed Rice, Green Salad');

      // Extract unique thali items
      const defaultRotiStr = `${loadedRotiQty} ${loadedRotiName}`;
      const lunchSabjiStr = wm.lunchSabji || prod.lunchSabji || '';

      const getUniqueItemsString = (
        thaliKey: 'regular' | 'desiSpecial' | 'paneerSpecial',
        defaultFallback: string,
      ) => {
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

      const regularUnique = getUniqueItemsString('regular', '');
      const desiUnique = getUniqueItemsString('desiSpecial', 'Boondi Raita, Lahsun Chutney, 5 Ghee Roti');
      const paneerUnique = getUniqueItemsString('paneerSpecial', 'Boondi Raita, 1 Gulab Jamun');

      // Build initial checklists: uses saved thali items if available, or builds from shared setup
      const regChecklist = buildChecklistFromSavedOrDefaults(
        thalis.regular?.items,
        '1 Seasonal Sabji',
        defaultRotiStr,
        lunchAcc,
        regularUnique,
      );

      const desiChecklist = buildChecklistFromSavedOrDefaults(
        thalis.desiSpecial?.items,
        '1 Seasonal Sabji',
        `${loadedRotiQty + 1} ${loadedRotiName}`,
        lunchAcc,
        desiUnique || 'Boondi Raita, Lahsun Chutney',
      );

      const paneerChecklist = buildChecklistFromSavedOrDefaults(
        thalis.paneerSpecial?.items,
        wm.paneerSabji || m.paneerSabji || 'Paneer Butter Masala',
        defaultRotiStr,
        lunchAcc,
        paneerUnique || 'Boondi Raita, 1 Gulab Jamun',
      );

      const configured = Boolean(
        sm.isConfigured ||
        sm.parathaTypes ||
        sm.specialItemName ||
        sm.specialSabzi ||
        sm.dal ||
        (sm.price > 0 && sm.rotiPuri),
      );

      const loadedState = {
        // Section 1: Shared Daily Menu
        lunchSabji: wm.lunchSabji || prod.lunchSabji || '',
        dinnerSabji: wm.dinnerSabji || prod.dinnerSabji || '',
        lunchItemsList: lunchAcc,
        dinnerItemsList: dinnerAcc,
        rotiName: loadedRotiName,
        rotiType: loadedRotiName,
        rotiQty: loadedRotiQty,
        extraRotiPrice: wm.extraRotiPrice ?? prod.extraRotiPrice ?? 10,

        // Section 2: Weekday Three Thalis with Daily Checklists
        regularPrice: thalis.regular?.price ?? wm.fixedPrice ?? 99,
        regularAvailable: thalis.regular?.isAvailable !== false,
        regularImage: thalis.regular?.image || '/thali-regular.jpg',
        regularDinnerImage: thalis.regular?.dinnerImage || thalis.regular?.image || '/thali-regular.jpg',
        regularDescription: thalis.regular?.description || 'Daily comfort meal with home-style goodness',
        regularUniqueItems: regularUnique,
        regularChecklist: regChecklist,

        desiPrice: thalis.desiSpecial?.price ?? 119,
        desiAvailable: Boolean(thalis.desiSpecial?.isAvailable),
        desiImage: thalis.desiSpecial?.image || '/thali-desi.jpg',
        desiDinnerImage: thalis.desiSpecial?.dinnerImage || thalis.desiSpecial?.image || '/thali-desi.jpg',
        desiDescription: thalis.desiSpecial?.description || 'Rich meal with extra roti, raita & garlic chutney',
        desiUniqueItems: desiUnique,
        desiChecklist: desiChecklist,

        paneerPrice: thalis.paneerSpecial?.price ?? 199,
        paneerAvailable: Boolean(thalis.paneerSpecial?.isAvailable),
        paneerImage: thalis.paneerSpecial?.image || '/thali-paneer.jpg',
        paneerDinnerImage: thalis.paneerSpecial?.dinnerImage || thalis.paneerSpecial?.image || '/thali-paneer.jpg',
        paneerSabji: wm.paneerSabji || m.paneerSabji || 'Paneer Butter Masala',
        paneerDescription:
          thalis.paneerSpecial?.description || 'Premium royal feast with rich paneer delicacy & sweet',
        paneerUniqueItems: paneerUnique,
        paneerChecklist: paneerChecklist,

        // Section 3: Sunday Special Menu
        sundayLunchItemName: sm.lunchItemName || prod.lunchProduct?.name || 'Sunday Special Paratha Menu',
        sundayLunchPrice: sm.lunchPrice || prod.lunchProduct?.price || 99,
        sundayParathas:
          sm.parathaTypes ||
          prod.lunchProduct?.parathas ||
          'Aloo Paratha, Paneer Paratha, Pyaj Paratha, Gobhi Paratha',
        sundayLunchAccompaniments:
          sm.lunchAccompaniments ||
          prod.lunchProduct?.accompaniments ||
          'Fresh Dahi, Amul Butter, Hari Chutney, Achar',
        sundayLunchImage: sm.lunchImage || prod.lunchProduct?.image || '/thali-enhanced.jpg',
        sundayLunchOpen: sm.isLunchSlotOpen !== false,

        sundayItemName: sm.specialItemName || prod.dinnerProduct?.name || prod.itemName || '',
        sundayPrice: sm.price || (m.dayOfWeek === 'Sunday' ? prod.price : 149) || 149,
        specialSabzi: sm.specialSabzi || prod.specialSabzi || '',
        dal: sm.dal || prod.dal || '',
        rice: sm.rice || prod.rice || '',
        rotiPuri: sm.rotiPuri || prod.rotiPuri || '',
        salad: sm.salad || prod.salad || '',
        dessert: sm.dessert || prod.dessert || '',
        sundayDescription: sm.description || prod.description || '',
        sundayImage: sm.image || prod.dinnerProduct?.image || prod.image || '/thali-enhanced.jpg',
        sundayDinnerOpen: sm.isDinnerSlotOpen !== false,
        isSundayConfigured: configured,

        isServiceOff: m.isServiceOff || false,
      };

      setMenuForm(loadedState);
      setBaseline(JSON.stringify(loadedState));
    }
  }, [menuData, isDirty]);

  const quickGenerateAiPhoto = (
    thaliId: 'regular' | 'desiSpecial' | 'paneerSpecial' | 'sunday' | 'sundayLunch',
    slot: Slot,
  ) => {
    const photoSabji = slot === 'lunch' ? menuForm.lunchSabji : menuForm.dinnerSabji;
    const dishText =
      thaliId === 'paneerSpecial'
        ? menuForm.paneerSabji || 'Paneer Butter Masala'
        : thaliId === 'sundayLunch'
          ? menuForm.sundayParathas || 'Paratha'
          : thaliId === 'sunday'
            ? menuForm.sundayItemName || menuForm.specialSabzi || 'Chole Bhature'
            : photoSabji || 'Seasonal Sabji';

    const matched = matchAiImageForMenu(dishText, thaliId);

    if (thaliId === 'regular') {
      setMenuForm((prev) => ({
        ...prev,
        [slot === 'dinner' ? 'regularDinnerImage' : 'regularImage']: matched.url,
      }));
    } else if (thaliId === 'desiSpecial') {
      setMenuForm((prev) => ({ ...prev, [slot === 'dinner' ? 'desiDinnerImage' : 'desiImage']: matched.url }));
    } else if (thaliId === 'paneerSpecial') {
      setMenuForm((prev) => ({ ...prev, [slot === 'dinner' ? 'paneerDinnerImage' : 'paneerImage']: matched.url }));
    } else if (thaliId === 'sundayLunch') {
      setMenuForm((prev) => ({ ...prev, sundayLunchImage: matched.url }));
    } else {
      setMenuForm((prev) => ({ ...prev, sundayImage: matched.url }));
    }
    toast.success(`✨ Matched photo: "${matched.title}"! Save to apply.`);
  };

  // Save Menu with Admin-Checked Daily Items
  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!valid || updateMenu.isPending) return;
    try {
      // Take ONLY the items explicitly checked by the admin
      const regularComposed = (menuForm.regularChecklist || [])
        .filter((i) => i.checked)
        .map((i) => i.name.trim())
        .filter(Boolean);

      const desiComposed = (menuForm.desiChecklist || [])
        .filter((i) => i.checked)
        .map((i) => i.name.trim())
        .filter(Boolean);

      const paneerComposed = (menuForm.paneerChecklist || [])
        .filter((i) => i.checked)
        .map((i) => i.name.trim())
        .filter(Boolean);

      const lunchArr = parseCommaItems(menuForm.lunchItemsList);
      const defaultRotiStr = `${menuForm.rotiQty} ${menuForm.rotiName}`;
      if (!lunchArr.some((i) => i.toLowerCase().includes('roti'))) {
        lunchArr.unshift(defaultRotiStr);
      }

      const dinnerArr = parseCommaItems(menuForm.dinnerItemsList);
      if (!dinnerArr.some((i) => i.toLowerCase().includes('roti'))) {
        dinnerArr.unshift(defaultRotiStr);
      }

      const original = JSON.parse(baseline);
      if (
        menuForm.isServiceOff &&
        !original.isServiceOff &&
        !window.confirm(
          'Close the kitchen on ' +
            format(date, 'EEE, d MMM yyyy') +
            '? This stops orders and can extend active subscriptions by one day.',
        )
      )
        return;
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
        extraRotiPrice: Math.max(0, Number(menuForm.extraRotiPrice)),
        weekdayPrice: Math.max(1, Number(menuForm.regularPrice) || 99),
        isServiceOff: Boolean(menuForm.isServiceOff),

        // Section 2: Weekday Three Thalis (Admin-Checked Items)
        regularPrice: Math.max(1, Number(menuForm.regularPrice) || 99),
        regularAvailable: Boolean(menuForm.regularAvailable),
        ...(menuForm.regularImage !== original.regularImage ? { regularImage: menuForm.regularImage } : {}),
        ...(menuForm.regularDinnerImage !== original.regularDinnerImage
          ? { regularDinnerImage: menuForm.regularDinnerImage }
          : {}),
        regularDescription: (menuForm.regularDescription || '').trim(),
        regularUniqueItems: extractUniqueItems(
          regularComposed,
          menuForm.lunchSabji || '',
          defaultRotiStr,
          menuForm.lunchItemsList || '',
        ),
        regularItems: regularComposed,

        desiPrice: Math.max(1, Number(menuForm.desiPrice) || 119),
        desiAvailable: Boolean(menuForm.desiAvailable),
        ...(menuForm.desiImage !== original.desiImage ? { desiImage: menuForm.desiImage } : {}),
        ...(menuForm.desiDinnerImage !== original.desiDinnerImage
          ? { desiDinnerImage: menuForm.desiDinnerImage }
          : {}),
        desiDescription: (menuForm.desiDescription || '').trim(),
        desiUniqueItems: extractUniqueItems(
          desiComposed,
          menuForm.lunchSabji || '',
          defaultRotiStr,
          menuForm.lunchItemsList || '',
        ),
        desiItems: desiComposed,

        paneerPrice: Math.max(1, Number(menuForm.paneerPrice) || 199),
        paneerAvailable: Boolean(menuForm.paneerAvailable),
        ...(menuForm.paneerImage !== original.paneerImage ? { paneerImage: menuForm.paneerImage } : {}),
        ...(menuForm.paneerDinnerImage !== original.paneerDinnerImage
          ? { paneerDinnerImage: menuForm.paneerDinnerImage }
          : {}),
        paneerSabji: (menuForm.paneerSabji || 'Paneer Butter Masala').trim(),
        paneerDescription: (menuForm.paneerDescription || '').trim(),
        paneerUniqueItems: extractUniqueItems(
          paneerComposed,
          menuForm.paneerSabji || '',
          defaultRotiStr,
          menuForm.lunchItemsList || '',
        ),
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
          (Number(menuForm.sundayPrice) > 0 && menuForm.rotiPuri),
        ),
      };

      // Only publish fields for the selected calendar day.
      const { date: day, isServiceOff, ...rest } = payload;
      const sundayKeys = new Set([
        'lunchItemName',
        'lunchPrice',
        'parathaTypes',
        'lunchAccompaniments',
        'specialSabzi',
        'dal',
        'rice',
        'rotiPuri',
        'salad',
        'dessert',
        'isSundayConfigured',
      ]);
      const changes = Object.fromEntries(
        Object.entries(rest).filter(([key]) => sunday === (key.startsWith('sunday') || sundayKeys.has(key))),
      );
      await updateMenu.mutateAsync({ date: day, isServiceOff, ...changes });
      lastLoaded.current = menuData;
      setBaseline(JSON.stringify(menuForm));

      toast.success(`Menu successfully updated & published for ${format(date, 'EEE, MMM dd, yyyy')}`);
    } catch (error: any) {
      console.error('Save menu error:', error);
      const errMsg = error?.response?.data?.message || error?.message || 'Failed to save menu';
      toast.error(`Save failed: ${errMsg}`);
    }
  };
  const lunchPresets = [
    {
      sundayLunchItemName: 'Sunday Special Paratha Menu',
      sundayLunchPrice: 99,
      sundayParathas: 'Aloo Paratha, Paneer Paratha, Pyaj Paratha, Gobhi Paratha',
      sundayLunchAccompaniments: 'Fresh Dahi, Amul Butter, Hari Chutney, Achar',
      sundayLunchImage: '/thali-enhanced.jpg',
    },
    {
      sundayLunchItemName: 'Special Paneer & Aloo Paratha Brunch',
      sundayLunchPrice: 109,
      sundayParathas: 'Desi Ghee Paneer Paratha, Spicy Aloo Paratha',
      sundayLunchAccompaniments: 'Thick Sweet Lassi / Dahi, Amul Butter, Garlic Dip',
      sundayLunchImage: '/thali-enhanced.jpg',
    },
  ];
  const dinnerPresets = [
    {
      sundayItemName: 'Rajasthani Dal Baati Churma Special',
      sundayPrice: 149,
      specialSabzi: 'Gatta Masala Curry',
      dal: 'Panchmel Dal Tadka in Desi Ghee',
      rice: 'Jeera Rice',
      rotiPuri: '4 Desi Ghee Baati',
      salad: 'Lahsun Chutney & Pyaj Salad',
      dessert: 'Desi Ghee Churma Ladoo',
      sundayDescription: 'Authentic Rajasthani Dal Baati Churma cooked in pure desi ghee.',
      sundayImage: '/thali-dal-baati.jpg',
    },
    {
      sundayItemName: 'Sunday Special Chole Bhature Feast',
      sundayPrice: 129,
      specialSabzi: 'Amritsari Pindi Chole',
      dal: 'Boondi Raita',
      rice: 'Jeera Rice',
      rotiPuri: '2 Fluffy Paneer Bhature',
      salad: 'Sirka Pyaz, Green Chilli & Achar',
      dessert: '1 Hot Gulab Jamun',
      sundayDescription: 'Authentic Sunday Chole Bhature with spicy chole, fresh bhature & sweet.',
      sundayImage: '/thali-chole-bhature.jpg',
    },
    {
      sundayItemName: 'Shahi Paneer Royal Sunday Feast',
      sundayPrice: 149,
      specialSabzi: 'Shahi Paneer Butter Masala',
      dal: 'Dal Makhani Tadka',
      rice: 'Matar Pulao',
      rotiPuri: '4 Butter Tawa Roti / Poori',
      salad: 'Green Salad & Mint Chutney',
      dessert: '1 Gulab Jamun',
      sundayDescription: 'Royal Sunday dinner feast with rich paneer and sweet.',
      sundayImage: '/thali-paneer.jpg',
    },
  ];
  const f = menuForm;
  const apply = (changes: Partial<typeof f>) => setMenuForm((prev) => ({ ...prev, ...changes }));
  const today = getTodayInKolkata();
  const go = (next: Date) => {
    if (!Number.isFinite(next.getTime()) || format(next, 'yyyy-MM-dd') === dateStr) return;
    if (!isDirty || window.confirm('Discard unsaved changes for ' + format(date, 'd MMM') + '?')) setDate(next);
  };
  const thalis = [
    { id: 'regular', name: 'Regular Thali', prefix: 'regular', fallback: '/thali-regular.jpg' },
    { id: 'desiSpecial', name: 'Desi Special', prefix: 'desi', fallback: '/thali-desi.jpg' },
    { id: 'paneerSpecial', name: 'Paneer Special', prefix: 'paneer', fallback: '/thali-paneer.jpg' },
  ] as const;
  type Thali = (typeof thalis)[number];
  const items = (t: Thali) => f[`${t.prefix}Checklist`].filter((i) => i.checked).map((i) => i.name);
  const pictures = (t: Thali, slot: Slot) =>
    slot === 'lunch' ? f[`${t.prefix}Image`] : f[`${t.prefix}DinnerImage`];
  const photo = (slot: Slot, t?: Thali) => {
    const lunch = slot === 'lunch';
    const url = t ? pictures(t, slot) : lunch ? f.sundayLunchImage : f.sundayImage;
    const title = (t?.name || 'Sunday') + ' · ' + label[slot];
    const thaliId = t?.id ?? (lunch ? 'sundayLunch' : 'sunday');
    return (
      <div key={slot} className="min-w-0 rounded-xl border border-stone-200 overflow-hidden">
        <button
          className="block w-full"
          aria-label={'Edit ' + title}
          onClick={() =>
            setActiveImageModal({
              slot,
              thaliId,
              title,
              isOpen: true,
              currentImage: url,
              defaultImage: t?.fallback || '/thali-enhanced.jpg',
            })
          }
        >
          <Image
            src={url}
            alt={title}
            width={340}
            height={200}
            unoptimized
            className="h-24 w-full object-cover sm:h-36"
          />
          <span className="flex min-h-11 items-center justify-center gap-1.5 text-sm font-bold text-orange-800">
            <Camera size={16} />
            {label[slot]}
          </span>
        </button>
        <button
          className="w-full min-h-11 border-t border-stone-100 text-xs font-bold text-stone-600"
          onClick={() => quickGenerateAiPhoto(thaliId, slot)}
        >
          Match dish
        </button>
      </div>
    );
  };
  const textField = (
    key: { [K in keyof typeof f]: (typeof f)[K] extends string ? K : never }[keyof typeof f],
    title: string,
    choices?: readonly string[],
  ) => {
    return (
      <label className="block min-w-0 text-sm font-semibold">
        {title}
        <input
          className={field + ' mt-1'}
          value={f[key]}
          list={choices ? key + 'List' : undefined}
          onChange={(e) => apply({ [key]: e.target.value })}
        />
        {choices && (
          <datalist id={key + 'List'}>
            {choices.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        )}
      </label>
    );
  };
  const amount = (
    key:
      | 'rotiQty'
      | 'extraRotiPrice'
      | 'sundayLunchPrice'
      | 'sundayPrice'
      | 'regularPrice'
      | 'desiPrice'
      | 'paneerPrice',
    title: string,
  ) => (
    <label className="block min-w-0 text-sm font-semibold">
      {title}
      <input
        type="number"
        inputMode="numeric"
        className={field + ' mt-1'}
        min={1}
        value={Number.isFinite(f[key]) ? f[key] : ''}
        onChange={(e) => apply({ [key]: e.target.valueAsNumber })}
      />
    </label>
  );
  const validNumber = (n: number, min = 1) => Number.isFinite(n) && n >= min;
  const problem = sunday
    ? !validNumber(f.sundayLunchPrice) || !validNumber(f.sundayPrice)
      ? 'Check Sunday prices'
      : f.sundayLunchOpen && !f.sundayLunchItemName.trim()
        ? 'Enter lunch name'
        : f.sundayDinnerOpen && !f.sundayItemName.trim()
          ? 'Enter dinner name'
          : ''
    : !f.rotiType.trim() || !Number.isInteger(f.rotiQty) || f.rotiQty < 1 || !validNumber(f.extraRotiPrice)
      ? 'Check roti settings · minimum extra price ₹1'
      : thalis.some((t) => !validNumber(f[`${t.prefix}Price`]))
        ? 'Check thali prices'
        : thalis.some((t) => f[`${t.prefix}Available`] && !items(t).length)
          ? 'Check thali items'
          : '';
  const valid = !!baseline && !problem;
  const specials = meals.map((slot) =>
    slot === 'lunch'
      ? {
          slot,
          name: f.sundayLunchItemName,
          open: f.sundayLunchOpen,
          price: f.sundayLunchPrice,
          details: [f.sundayParathas, f.sundayLunchAccompaniments],
          image: f.sundayLunchImage,
        }
      : {
          slot,
          name: f.sundayItemName,
          open: f.sundayDinnerOpen,
          price: f.sundayPrice,
          details: [f.specialSabzi, f.dal, f.rice, f.rotiPuri, f.salad, f.dessert],
          image: f.sundayImage,
        },
  );
  const share = async () => {
    const lines = ['*Tommalu · ' + format(date, 'EEE, d MMM') + '*'];
    if (f.isServiceOff) lines.push('Kitchen closed');
    else if (sunday)
      for (const m of specials)
        lines.push(
          label[m.slot] + ' · ' + time[m.slot],
          m.open ? [m.name + ' — ₹' + m.price, ...m.details].filter(Boolean).join(' · ') : 'Closed',
        );
    else {
      for (const slot of meals)
        lines.push(
          label[slot] + ' · ' + time[slot],
          [f[`${slot}Sabji`], f[`${slot}ItemsList`]].filter(Boolean).join(' · '),
        );
      for (const t of thalis)
        if (f[`${t.prefix}Available`]) lines.push(t.name + ' — ₹' + f[`${t.prefix}Price`], items(t).join(' · '));
    }
    lines.push('https://tommalu.com/homemade', 'Call / WhatsApp 7742892352');
    const text = lines.join('\n');
    try {
      if (navigator.share) await navigator.share({ title: 'Tommalu menu', text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success('Menu copied');
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') toast.error('Could not share this menu');
    }
  };
  const dateTitle =
    dateStr === format(today, 'yyyy-MM-dd')
      ? 'Today'
      : dateStr === format(addDays(today, 1), 'yyyy-MM-dd')
        ? 'Tomorrow'
        : format(date, 'EEEE');
  return (
    <div className="mx-auto max-w-5xl text-stone-900">
      <fieldset disabled={updateMenu.isPending} className="min-w-0 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-black tracking-tight">Homemade food</h1>
          {baseline && (
            <Switch
              title="Kitchen service"
              on={!f.isServiceOff}
              change={() => apply({ isServiceOff: !f.isServiceOff })}
            />
          )}
        </div>
        <div className="flex items-center rounded-2xl bg-[#24231f] p-1.5 text-white">
          <button className={button} aria-label="Previous day" onClick={() => go(subDays(date, 1))}>
            <ChevronLeft size={18} />
          </button>
          <label className="relative flex flex-1 min-h-11 items-center justify-center gap-2 text-sm font-bold">
            <CalendarDays size={17} className="shrink-0 text-orange-300" />
            {dateTitle} · {format(date, 'd MMM yy')}
            <input
              type="date"
              aria-label="Menu date"
              value={dateStr}
              onChange={(e) => {
                if (e.target.value) go(parseSafeDate(e.target.value));
              }}
              className="absolute inset-0 w-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full"
            />
          </label>
          <button className={button} aria-label="Next day" onClick={() => go(addDays(date, 1))}>
            <ChevronRight size={18} />
          </button>
        </div>
        {dateTitle !== 'Today' && (
          <div className="flex items-center justify-between text-sm font-bold">
            <span>{format(date, 'EEEE, d MMMM')}</span>
            <button className={outline} onClick={() => go(today)}>
              Today
            </button>
          </div>
        )}
        {!baseline ? (
          isMenuLoading || menuData?.data ? (
            <p role="status">Loading menu…</p>
          ) : (
            <div role="alert" className={card}>
              Couldn’t load this menu.{' '}
              <button className={outline} onClick={() => refetch()}>
                Retry
              </button>
            </div>
          )
        ) : (
          <>
            {f.isServiceOff && (
              <p className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-800">
                Kitchen closed for {format(date, 'd MMM')}. Orders will be off after saving.
              </p>
            )}
            <div className="flex rounded-xl bg-stone-200/80 p-1">
              {(sunday ? ['Sunday', 'Preview'] : ['Daily menu', 'Thalis', 'Preview']).map((name) => (
                <button
                  key={name}
                  className={
                    button +
                    ' flex-1 px-1 text-xs sm:text-sm ' +
                    (section === name ? 'bg-white shadow-sm text-orange-800' : 'text-stone-600')
                  }
                  aria-pressed={section === name}
                  onClick={() => setSection(name)}
                >
                  {name}
                </button>
              ))}
            </div>
            {section === 'Daily menu' && (
              <>
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
                  {meals.map((slot) => {
                    const key = slot === 'lunch' ? 'lunchSabji' : 'dinnerSabji';
                    const choices = slot === 'lunch' ? POPULAR_LUNCH_SABJIS : POPULAR_DINNER_SABJIS;
                    return (
                      <section key={slot} className={card}>
                        <Meal slot={slot} />
                        <input
                          className={field + ' font-bold'}
                          aria-label={label[slot] + ' sabji'}
                          placeholder="Enter sabji"
                          value={f[key]}
                          list={key + 'List'}
                          onChange={(e) => apply({ [key]: e.target.value })}
                        />
                        <datalist id={key + 'List'}>
                          {choices.map((n) => (
                            <option key={n} value={n} />
                          ))}
                        </datalist>
                        <div className="flex flex-wrap gap-1.5">
                          {choices.slice(0, 3).map((n) => (
                            <button
                              key={n}
                              aria-pressed={n === f[key]}
                              className="min-h-10 rounded-xl bg-stone-100 px-2.5 text-xs font-semibold text-stone-700 aria-pressed:bg-orange-100 aria-pressed:text-orange-900"
                              onClick={() => apply({ [key]: n })}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      </section>
                    );
                  })}
                </div>
                <div className="rounded-xl bg-white">
                  <DailySides
                    lunch={f.lunchItemsList}
                    dinner={f.dinnerItemsList}
                    onChange={(lunchItemsList, dinnerItemsList) => apply({ lunchItemsList, dinnerItemsList })}
                  />
                </div>
                <details className={card}>
                  <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold">
                    <span className="flex-1">Roti settings</span>
                    <span className="max-w-[60%] break-words text-stone-600">
                      {f.rotiQty} {f.rotiType} · ₹{f.extraRotiPrice} extra
                    </span>
                    <ChevronDown size={16} />
                  </summary>
                  <label className="text-sm font-bold">
                    Roti type
                    <input
                      value={f.rotiType}
                      className={field}
                      onChange={(e) => apply({ rotiType: e.target.value, rotiName: e.target.value })}
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {amount('rotiQty', 'Quantity')}
                    {amount('extraRotiPrice', 'Extra roti (₹)')}
                  </div>
                </details>
                <button className={outline + ' w-full'} onClick={() => setSection('Thalis')}>
                  Thali items & photos <ChevronRight size={16} />
                </button>
              </>
            )}
            {section === 'Thalis' && (
              <div className="space-y-3">
                {thalis.map((t) => {
                  const key = t.id;
                  const available = `${t.prefix}Available` as const;
                  const list = f[`${t.prefix}Checklist`];
                  return (
                    <details key={key} className={card + ' group'}>
                      <summary className="flex min-h-11 cursor-pointer items-center gap-2">
                        <Image
                          alt=""
                          src={pictures(t, 'lunch')}
                          width={52}
                          height={52}
                          unoptimized
                          className="size-12 rounded-xl object-cover"
                        />
                        <span className="flex-1 text-sm font-bold">
                          {t.name}
                          <span
                            className={'block text-xs ' + (f[available] ? 'text-emerald-800' : 'text-stone-500')}
                          >
                            {f[available] ? 'Open' : 'Closed'} · {items(t).length} items
                          </span>
                        </span>
                        <b>₹{f[`${t.prefix}Price`]}</b>
                        <ChevronDown className="group-open:rotate-180" size={18} />
                      </summary>
                      <div className="grid gap-4 lg:grid-cols-2">
                        <div className="min-w-0 space-y-3">
                          <div className="flex items-end justify-between gap-3">
                            {amount(`${t.prefix}Price`, 'Price (₹)')}
                            <Switch
                              title={t.name}
                              on={f[available]}
                              change={() => apply({ [available]: !f[available] })}
                            />
                          </div>
                          {key === 'paneerSpecial' &&
                            textField('paneerSabji', 'Paneer sabji', POPULAR_PANEER_SABJIS)}
                          {textField(`${t.prefix}Description`, 'Description')}
                          <div className="grid grid-cols-2 gap-2">{meals.map((slot) => photo(slot, t))}</div>
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold">Thali items</h3>
                          <p className="text-xs text-stone-600">
                            Checked items apply to both meals. Reset uses lunch sides and thali defaults.
                          </p>
                          <div className="flex flex-wrap gap-3 text-xs font-bold text-orange-800">
                            <button className="min-h-11" onClick={() => setAllChecked(key, true)}>
                              Select all
                            </button>
                            <button onClick={() => setAllChecked(key, false)}>Clear</button>
                            <button
                              onClick={() => {
                                if (confirm('Replace this checklist with lunch sides and defaults?'))
                                  syncFromSharedMenu(key);
                              }}
                            >
                              Reset items
                            </button>
                          </div>
                          {list.map((item) => (
                            <div className="flex items-center border-t border-stone-100" key={item.id}>
                              <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 break-words text-sm">
                                <input
                                  type="checkbox"
                                  checked={item.checked}
                                  onChange={() => toggleItemChecked(key, item.id)}
                                  className="size-5 shrink-0 accent-orange-700"
                                />
                                <span className="min-w-0">{item.name}</span>
                              </label>
                              <button
                                className={button}
                                aria-label={'Remove ' + item.name}
                                onClick={() => removeItemFromChecklist(key, item.id)}
                              >
                                <X size={16} />
                              </button>
                            </div>
                          ))}
                          <form
                            className="flex gap-2"
                            onSubmit={(e) => {
                              e.preventDefault();
                              addNewItemToChecklist(key);
                            }}
                          >
                            <input
                              aria-label="New thali item"
                              className={field}
                              value={newChecklistInputs[key]}
                              onChange={(e) =>
                                setNewChecklistInputs({ ...newChecklistInputs, [key]: e.target.value })
                              }
                              placeholder="Add dish"
                            />
                            <button className={outline}>Add</button>
                          </form>
                        </div>
                      </div>
                    </details>
                  );
                })}
              </div>
            )}
            {section === 'Sunday' && (
              <div className="grid gap-3 lg:grid-cols-2">
                {specials.map((m) => {
                  const lunch = m.slot === 'lunch';
                  return (
                    <section className={card} key={m.slot}>
                      <div className="flex items-center justify-between">
                        <Meal slot={m.slot} />
                        <Switch
                          title={label[m.slot]}
                          on={m.open}
                          change={() =>
                            apply(lunch ? { sundayLunchOpen: !m.open } : { sundayDinnerOpen: !m.open })
                          }
                        />
                      </div>
                      <select
                        className={field}
                        aria-label={label[m.slot] + ' preset'}
                        value=""
                        onChange={(e) => {
                          if (
                            e.target.value &&
                            confirm('Replace this meal with the preset, including price and photo?')
                          )
                            apply((lunch ? lunchPresets : dinnerPresets)[Number(e.target.value)]);
                        }}
                      >
                        <option value="">Use a preset…</option>
                        {(lunch
                          ? ['Mix parathas', 'Paneer & aloo paratha']
                          : ['Dal baati churma', 'Chole bhature', 'Shahi paneer']
                        ).map((n, i) => (
                          <option key={n} value={i}>
                            {n}
                          </option>
                        ))}
                      </select>
                      {textField(lunch ? 'sundayLunchItemName' : 'sundayItemName', 'Meal name')}
                      {amount(lunch ? 'sundayLunchPrice' : 'sundayPrice', 'Price (₹)')}
                      {lunch ? (
                        <>
                          {textField('sundayParathas', 'Parathas')}
                          {textField('sundayLunchAccompaniments', 'Side dishes')}
                        </>
                      ) : (
                        <>
                          {textField('specialSabzi', 'Special sabji')}
                          {textField('dal', 'Dal')}
                          {textField('rice', 'Rice')}
                          {textField('rotiPuri', 'Roti / puri')}
                          {textField('salad', 'Salad')}
                          {textField('dessert', 'Dessert')}
                          {textField('sundayDescription', 'Description')}
                        </>
                      )}
                      {photo(m.slot)}
                    </section>
                  );
                })}
              </div>
            )}
            {section === 'Preview' && (
              <>
                {!sunday && (
                  <div className="grid grid-cols-2 gap-2">
                    {meals.map((slot) => (
                      <button
                        key={slot}
                        aria-pressed={previewSlot === slot}
                        className={outline + ' aria-pressed:border-orange-600 aria-pressed:bg-orange-50'}
                        onClick={() => setPreviewSlot(slot)}
                      >
                        {label[slot]}
                      </button>
                    ))}
                  </div>
                )}
                {!sunday && (
                  <div className={card}>
                    <Meal slot={previewSlot} />
                    <p className="break-words font-bold">{f[`${previewSlot}Sabji`]}</p>
                    <p className="break-words text-sm">{f[`${previewSlot}ItemsList`]}</p>
                  </div>
                )}
                {(sunday
                  ? specials.map((m) => ({ ...m, name: label[m.slot] + ' · ' + m.name }))
                  : thalis.map((t) => ({
                      name: t.name,
                      price: f[`${t.prefix}Price`],
                      details: items(t),
                      image: pictures(t, previewSlot),
                      open: f[`${t.prefix}Available`],
                    }))
                ).map((m) => (
                  <article key={m.name} className={card + ' flex gap-3'}>
                    <Image
                      className="size-20 rounded-xl object-cover"
                      width={80}
                      height={80}
                      src={m.image}
                      alt={m.name}
                      unoptimized
                    />
                    <div className="min-w-0 flex-1 break-words">
                      <h3 className="font-bold">{m.name}</h3>
                      <strong className="text-orange-800">
                        ₹{m.price} {(!m.open || f.isServiceOff) && '· Closed'}
                      </strong>
                      <p className="text-sm text-stone-600">{m.details.filter(Boolean).join(' · ')}</p>
                    </div>
                  </article>
                ))}
              </>
            )}
          </>
        )}
      </fieldset>
      {baseline && (
        <div className="sticky bottom-0 z-20 mt-3 flex flex-wrap items-center gap-2 rounded-t-2xl border border-stone-200 bg-white p-2 pb-[max(.5rem,env(safe-area-inset-bottom))] shadow-[0_-3px_14px_#00000009]">
          {problem && (
            <p role="alert" className="w-full text-sm font-bold text-red-800">
              {problem}
            </p>
          )}
          <button className={outline} disabled={!valid || updateMenu.isPending} onClick={share}>
            <Share2 size={16} />
            Share
          </button>
          <span role="status" className="flex-1 text-center text-xs font-bold text-stone-600">
            {isDirty ? 'Unsaved' : format(date, 'd MMM')}
          </span>
          <button
            className={button + ' bg-orange-700 text-white'}
            disabled={!valid || updateMenu.isPending}
            onClick={() => handleSave()}
          >
            <Check size={16} />
            {updateMenu.isPending ? 'Saving…' : 'Save menu'}
          </button>
        </div>
      )}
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
            isSunday: sunday,
            sundayItem:
              activeImageModal.thaliId === 'sundayLunch'
                ? menuForm.sundayParathas
                : menuForm.sundayItemName || menuForm.specialSabzi,
          }}
          onApplyImage={(newUrl) => {
            if (activeImageModal.thaliId === 'regular') {
              setMenuForm((prev) => ({
                ...prev,
                [activeImageModal.slot === 'dinner' ? 'regularDinnerImage' : 'regularImage']: newUrl,
              }));
            } else if (activeImageModal.thaliId === 'desiSpecial') {
              setMenuForm((prev) => ({
                ...prev,
                [activeImageModal.slot === 'dinner' ? 'desiDinnerImage' : 'desiImage']: newUrl,
              }));
            } else if (activeImageModal.thaliId === 'paneerSpecial') {
              setMenuForm((prev) => ({
                ...prev,
                [activeImageModal.slot === 'dinner' ? 'paneerDinnerImage' : 'paneerImage']: newUrl,
              }));
            } else if (activeImageModal.thaliId === 'sundayLunch') {
              setMenuForm((prev) => ({ ...prev, sundayLunchImage: newUrl }));
            } else {
              setMenuForm((prev) => ({ ...prev, sundayImage: newUrl }));
            }
          }}
        />
      )}
    </div>
  );
}
