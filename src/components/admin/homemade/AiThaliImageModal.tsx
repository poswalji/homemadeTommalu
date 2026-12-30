'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { toast } from 'sonner';

interface MenuDetails {
  sabji?: string;
  paneerSabji?: string;
  rotiName?: string;
  rotiQty?: number;
  items?: string;
  isSunday?: boolean;
  sundayItem?: string;
}

interface AiThaliImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  thaliId: 'regular' | 'desiSpecial' | 'paneerSpecial' | 'sunday' | 'sundayLunch';
  thaliTitle: string;
  currentImage: string;
  defaultImage: string;
  menuDetails: MenuDetails;
  onApplyImage: (imageUrl: string) => void;
}

export interface ThaliPhotoItem {
  id: string;
  title: string;
  keywords: string[];
  url: string;
  tag: string;
  description: string;
}

export const REAL_THALI_LIBRARY: ThaliPhotoItem[] = [
  {
    id: 'regular',
    title: 'Aloo Pyaj / Seasonal Homely Thali',
    keywords: ['aloo', 'pyaj', 'seasonal', 'mix veg', 'regular', 'homely', 'gobhi', 'matar', 'sabji'],
    url: '/thali-regular.jpg',
    tag: 'Steel Thali • Homely',
    description: 'Seasonal Sabji, Yellow Dal Tadka, 4 Ghee Phulka, Steamed Rice, Fresh Salad',
  },
  {
    id: 'sev-tamatar',
    title: 'Sev Tamatar Authentic Thali',
    keywords: ['sev', 'tamatar', 'sev tamatar', 'shev', 'tomato'],
    url: '/thali-sev-tamatar.jpg',
    tag: 'Sev Tamatar • Spiced',
    description: 'Rich Sev Tamatar Sabji, Dal Tadka, 4 Phulka Rotis, Rice, Fresh Salad',
  },
  {
    id: 'bhindi',
    title: 'Bhindi Masala Special Thali',
    keywords: ['bhindi', 'okra', 'ladyfinger', 'bhindi masala'],
    url: '/thali-bhindi.jpg',
    tag: 'Bhindi Masala • Homely',
    description: 'Dry Bhindi Masala, Dal Tadka, 4 Soft Ghee Rotis, Rice, Salad',
  },
  {
    id: 'desi',
    title: 'Desi Special Thali (Desi Ghee & Raita)',
    keywords: ['desi', 'ghee', 'raita', 'chutney', 'lahsun', 'desi special'],
    url: '/thali-desi.jpg',
    tag: 'Bronze Thali • Pure Ghee',
    description: 'Seasonal Sabji, Dal, 6 Desi Ghee Rotis, Boondi Raita, Lahsun Chutney, Salad',
  },
  {
    id: 'paneer',
    title: 'Royal Paneer Special Thali (+ Gulab Jamun)',
    keywords: ['paneer', 'butter masala', 'shahi', 'kadai', 'makhani', 'paneer butter masala', 'paneer special'],
    url: '/thali-paneer.jpg',
    tag: 'Royal Feast • Paneer',
    description: 'Paneer Butter Masala, Dal, 4 Ghee Roti, Jeera Rice, Boondi Raita, Gulab Jamun',
  },
  {
    id: 'chole-bhature',
    title: 'Sunday Special: Chole Bhature Feast',
    keywords: ['chole', 'bhature', 'chhole', 'punjabi chole', 'sunday'],
    url: '/thali-chole-bhature.jpg',
    tag: 'Sunday Feast',
    description: '2 Golden Puffed Bhature, Dark Spicy Punjabi Chole, Pickled Onions, Lemon, Chutney',
  },
  {
    id: 'dal-baati',
    title: 'Sunday Special: Rajasthani Dal Baati Churma',
    keywords: ['baati', 'churma', 'dal baati', 'bati', 'rajasthani'],
    url: '/thali-dal-baati.jpg',
    tag: 'Rajasthani Special',
    description: '4 Desi Ghee Baatis, Spicy Panchmel Dal, Sweet Churma, Lahsun Chutney, Salad',
  },
  {
    id: 'paratha',
    title: 'Sunday Special: Stuffed Paratha Brunch',
    keywords: ['paratha', 'aloo paratha', 'paneer paratha', 'pyaj paratha', 'gobhi paratha', 'butter', 'dahi'],
    url: '/thali-enhanced.jpg',
    tag: 'Sunday Lunch • Paratha',
    description: 'Hot Crispy Stuffed Parathas, Fresh Thick Dahi/Curd, Melting White Butter, Hari Chutney, Pickle',
  },
  {
    id: 'enhanced',
    title: 'Tommalu Signature Thali Plate',
    keywords: ['signature', 'enhanced', 'special'],
    url: '/thali-enhanced.jpg',
    tag: 'Signature',
    description: 'Traditional North Indian Feast with Dal, Sabji, Roti, Rice, and Accompaniments',
  },
];

export function matchAiImageForMenu(dishText: string, thaliType: string): ThaliPhotoItem {
  const text = (dishText || '').toLowerCase().trim();

  if (text.includes('paratha') || thaliType === 'sundayLunch') {
    return REAL_THALI_LIBRARY.find((p) => p.id === 'paratha')!;
  }
  if (text.includes('chole') || text.includes('bhature')) {
    return REAL_THALI_LIBRARY.find((p) => p.id === 'chole-bhature')!;
  }
  if (text.includes('baati') || text.includes('churma') || text.includes('bati')) {
    return REAL_THALI_LIBRARY.find((p) => p.id === 'dal-baati')!;
  }
  if (text.includes('sev') || text.includes('tamatar')) {
    return REAL_THALI_LIBRARY.find((p) => p.id === 'sev-tamatar')!;
  }
  if (text.includes('bhindi') || text.includes('okra')) {
    return REAL_THALI_LIBRARY.find((p) => p.id === 'bhindi')!;
  }
  if (text.includes('paneer')) {
    return REAL_THALI_LIBRARY.find((p) => p.id === 'paneer')!;
  }

  // Default based on thali type
  if (thaliType === 'paneerSpecial') {
    return REAL_THALI_LIBRARY.find((p) => p.id === 'paneer')!;
  }
  if (thaliType === 'desiSpecial') {
    return REAL_THALI_LIBRARY.find((p) => p.id === 'desi')!;
  }
  if (thaliType === 'sunday') {
    return REAL_THALI_LIBRARY.find((p) => p.id === 'chole-bhature')!;
  }

  return REAL_THALI_LIBRARY.find((p) => p.id === 'regular')!;
}

export function AiThaliImageModal({
  isOpen,
  onClose,
  thaliId,
  thaliTitle,
  currentImage,
  defaultImage,
  menuDetails,
  onApplyImage,
}: AiThaliImageModalProps) {
  const [preview, setPreview] = useState(currentImage || defaultImage);
  const [url, setUrl] = useState('');
  const [mode, setMode] = useState('Upload');
  const [busy, setBusy] = useState(false);
  const [dish, setDish] = useState(
    (thaliId.startsWith('sunday')
      ? menuDetails.sundayItem
      : thaliId === 'paneerSpecial'
        ? menuDetails.paneerSabji
        : menuDetails.sabji) || '',
  );
  const upload = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Choose a photo');
    setBusy(true);
    const src = URL.createObjectURL(file);
    try {
      const img = new window.Image();
      img.src = src;
      await img.decode();
      const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error();
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setPreview(canvas.toDataURL('image/jpeg', 0.8));
      setUrl('');
    } catch {
      toast.error('Cannot open photo. Try a JPG or PNG.');
    } finally {
      URL.revokeObjectURL(src);
      setBusy(false);
    }
  };
  const button = 'min-h-11 font-bold rounded-xl px-2 text-sm disabled:opacity-50';
  const input = 'min-w-0 w-full h-11 rounded-xl bg-white px-3 text-base border border-stone-200';
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex flex-col max-h-[94dvh] w-[calc(100%-1rem)] max-w-lg gap-0 rounded-2xl bg-white p-0 overflow-hidden">
        <DialogHeader className="p-4 pr-10 text-left">
          <DialogTitle>{thaliTitle}</DialogTitle>
          <DialogDescription>Apply the photo, then save the menu.</DialogDescription>
        </DialogHeader>
        <div className="overflow-y-auto min-h-0 p-3 pt-0 space-y-3">
          <Image
            src={preview}
            alt="Photo preview"
            unoptimized
            width={500}
            height={300}
            className="w-full h-[24dvh] max-h-60 rounded-xl object-cover"
          />
          <fieldset disabled={busy} className="space-y-3 min-w-0">
            <div className="grid grid-cols-3 p-1 rounded-xl bg-stone-100">
              {['Upload', 'Gallery', 'Match'].map((tab) => (
                <button
                  key={tab}
                  aria-pressed={mode === tab}
                  className={button + ' aria-pressed:bg-white aria-pressed:text-orange-800 aria-pressed:shadow-sm'}
                  onClick={() => setMode(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>
            {mode === 'Upload' ? (
              <>
                <label className="relative flex min-h-16 items-center justify-center rounded-xl border border-dashed border-orange-400 bg-orange-50 text-orange-800 font-bold focus-within:ring-2">
                  {busy ? 'Preparing…' : 'Choose photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                    onChange={(e) => {
                      void upload(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                <div className="flex gap-2">
                  <input
                    aria-label="Image URL"
                    placeholder="Or paste image URL"
                    className={input}
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                  <button
                    className={button + ' bg-stone-100'}
                    onClick={() => {
                      try {
                        const parsed = new URL(url.trim());
                        if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
                        setPreview(parsed.href);
                      } catch {
                        toast.error('Enter a valid image URL');
                      }
                    }}
                  >
                    Preview
                  </button>
                </div>
              </>
            ) : mode === 'Gallery' ? (
              <div className="grid grid-cols-2 gap-2">
                {REAL_THALI_LIBRARY.map((pic) => (
                  <button
                    className="overflow-hidden rounded-xl border-2 border-transparent text-sm font-bold aria-pressed:border-orange-600"
                    aria-pressed={preview === pic.url}
                    key={pic.id}
                    onClick={() => setPreview(pic.url)}
                  >
                    <Image
                      src={pic.url}
                      width={200}
                      height={110}
                      alt=""
                      unoptimized
                      className="h-24 w-full object-cover"
                    />
                    <span className="block p-2">{pic.title}</span>
                  </button>
                ))}
              </div>
            ) : (
              <>
                <label className="text-sm font-bold">
                  Find a gallery photo by dish
                  <input value={dish} onChange={(e) => setDish(e.target.value)} className={input + ' mt-1'} />
                </label>
                <button
                  className={button + ' w-full bg-orange-50 text-orange-800'}
                  onClick={() => setPreview(matchAiImageForMenu(dish, thaliId).url)}
                >
                  Match dish
                </button>
              </>
            )}
          </fieldset>
        </div>
        <div className="flex justify-between gap-1 border-t border-stone-200 p-3">
          <button className={button} disabled={busy} onClick={() => setPreview(defaultImage)}>
            Default
          </button>
          <button className={button + ' ml-auto'} onClick={onClose}>
            Cancel
          </button>
          <button
            className={button + ' bg-orange-700 text-white'}
            disabled={busy || !preview}
            onClick={() => {
              onApplyImage(preview);
              onClose();
            }}
          >
            Apply photo
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
