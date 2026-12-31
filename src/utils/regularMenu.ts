type Items = string | string[] | undefined;

export function menuItems(items: Items) {
  const values = new Map<string, string>();
  for (const part of (Array.isArray(items) ? items.join(',') : items || '').split(',')) {
    const name = part.trim().replace(/\s+/g, ' ');
    const key = name.toLowerCase();
    if (!name || /^(?:1 )?(?:seasonal )?sabji(?: [12])?$/i.test(name)) continue;
    if (!values.has(key)) values.set(key, name);
  }
  return Array.from(values.values());
}

export function sidesOnly(items: Items, bread: string) {
  return menuItems(items).filter(name =>
    !/^(?:\d+\s*)?(?:(?:plain|ghee|tawa|butter|घी)\s+)*(?:rotis?|रोटी)$/i.test(name) &&
    name.replace(/^\d+\s*/, '').toLowerCase() !== bread.trim().toLowerCase()
  );
}

export function regularMenu(sabji: string, items: Items) {
  const names = menuItems([sabji, ...menuItems(items)]);
  return menuItems(sabji).length ? names : ['Seasonal Sabji', ...names];
}
