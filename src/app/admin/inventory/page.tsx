'use client';
import { toast } from "sonner";
import { handleApiError } from "@/lib/axios";
import { Heading, frame, panel, Find, Choose, Feedback, filters, Pill, action, secondary, Sheet } from '@/components/admin/toolkit';
import {useState,useRef,useEffect} from 'react';
import {X, Pencil, Trash2, Boxes} from 'lucide-react';
import {inventoryApi,type InventoryOverviewStats,type InventoryCategory,type InventoryItemData} from '@/services/api/inventory.api';
import {Button} from '@/components/ui/button';
export default function AdminInventoryPage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Inventory items & stats state
  const [items, setItems] = useState<InventoryItemData[]>([]);
  const [stats, setStats] = useState<InventoryOverviewStats | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [stock, setStock] = useState('all');
  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItemData | null>(null);
  const [adjustingItem, setAdjustingItem] = useState<InventoryItemData | null>(null);
  const [adjustType, setAdjustType] = useState<'restock' | 'usage' | 'wastage'>('restock');
  const [adjustQty, setAdjustQty] = useState<number | ''>('');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustCost, setAdjustCost] = useState<number | ''>('');
  const [actionLoading, setActionLoading] = useState(false);

  // Form state for add/edit item
  const [formData, setFormData] = useState({
    name: '',
    category: 'packaging' as InventoryCategory,
    currentStock: 0,
    unit: 'pieces',
    minThreshold: 10,
    costPerUnit: 0,
    notes: '',
  });

  const version=useRef(0);
  async function fetchOverview(refresh=false){
    const id=++version.current;
    if(refresh)setRefreshing(true);
    try{
      const res=await inventoryApi.getOverview();
      if(id!==version.current)return;
      if(!res.success || !res.data)throw Error();
      setError(null);
      setItems(res.data.items);
      setStats(res.data.stats);
    }catch{
      if(id===version.current)setError('Could not update stock. Refresh before making changes.');
    }finally{
      if(id===version.current){setLoading(false);setRefreshing(false)}
    }
  }
  useEffect(()=>{void fetchOverview();return ()=>{version.current++}},[]);
  const showToast = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 3500);
  };

  const handleOpenAddModal = (item?: InventoryItemData) => {
    if (item) {
      setEditingItem(item);
      setFormData({
        name: item.name,
        category: item.category,
        currentStock: item.currentStock,
        unit: item.unit,
        minThreshold: item.minThreshold,
        costPerUnit: item.costPerUnit || 0,
        notes: item.notes || '',
      });
    } else {
      setEditingItem(null);
      setFormData({
        name: '',
        category: 'packaging',
        currentStock: 0,
        unit: 'pieces',
        minThreshold: 10,
        costPerUnit: 0,
        notes: '',
      });
    }
    setIsAddModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.unit) {
      toast.error('Please enter item name and unit');
      return;
    }

    try {
      setActionLoading(true);
      if (editingItem) {
        await inventoryApi.updateItem(editingItem._id, formData);
        showToast(`Updated "${formData.name}" successfully`);
      } else {
        await inventoryApi.createItem(formData);
        showToast(`Added "${formData.name}" to inventory`);
      }
      setIsAddModalOpen(false);
      fetchOverview(true);
    } catch (err: unknown) {
      toast.error(handleApiError(err) || 'Error saving inventory item');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenAdjustModal = (item: InventoryItemData, type: 'restock' | 'usage') => {
    setAdjustingItem(item);
    setAdjustType(type);
    setAdjustQty('');
    setAdjustNote('');
    setAdjustCost('');
  };

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingItem || !adjustQty || Number(adjustQty) <= 0) {
      toast.error('Please enter a valid quantity greater than 0');
      return;
    }

    try {
      setActionLoading(true);
      await inventoryApi.adjustStock(adjustingItem._id, {
        quantity: Number(adjustQty),
        type: adjustType,
        note: adjustNote,
        totalCost: adjustType==='restock' && adjustCost ? Number(adjustCost) : undefined,
      });

      showToast(`Stock updated for ${adjustingItem.name}`);
      setAdjustingItem(null);
      fetchOverview(true);
    } catch (err: unknown) {
      toast.error(handleApiError(err) || 'Failed to adjust stock');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteItem = async (item: InventoryItemData) => {
    if (!confirm(`Are you sure you want to remove "${item.name}" from active inventory tracking?`)) {
      return;
    }

    try {
      await inventoryApi.deleteItem(item._id);
      showToast(`Removed "${item.name}"`);
      fetchOverview(true);
    } catch (err: unknown) {
      toast.error(handleApiError(err) || 'Failed to delete item');
    }
  };

  const filtered=items.filter(i=>(categoryFilter==='all'||i.category===categoryFilter)&&
    (stock === 'all' || (stock === 'out' ? i.currentStock === 0 : i.currentStock <= i.minThreshold))&&i.name.toLowerCase().includes(searchQuery.trim().toLowerCase()));

  const categories = Object.fromEntries(Array.from(new Set(items.map(i => i.category))).map(c =>
    [c, c.replace(/_/g, " ").replace(/^./, first => first.toUpperCase())]));
  return <div className={frame}>
    <Heading title="Kitchen stock" icon={Boxes} refresh={() => fetchOverview(true)} busy={refreshing || loading}
      add="Add item" onAdd={() => handleOpenAddModal()} />
    {successMessage && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{successMessage}</p>}
    <div className="grid grid-cols-3 gap-2">
      {[
        { key: "all", label: "All items", count: stats?.totalItemsCount },
        { key: "low", label: "Low or out", count: stats?.lowStockCount },
        { key: "out", label: "Out of stock", count: stats?.outOfStockCount },
      ].map(({key, label, count}) => (
        <button key={key} aria-pressed={stock === key} onClick={() => setStock(key)}
          className="rounded-2xl border border-stone-200 bg-white p-2.5 text-left text-xs font-medium text-stone-600 aria-pressed:border-orange-600 aria-pressed:bg-orange-50 aria-pressed:text-orange-950 sm:px-4 sm:text-sm">
          {label}<strong className="mt-1 block text-xl text-stone-900">{count ?? "—"}</strong>
        </button>
      ))}
    </div>
    <div className={filters}>
      <Find label="Search stock" value={searchQuery} onChange={setSearchQuery} />
      <Choose label="Category" options={{all: "All categories", ...categories}} value={categoryFilter} onChange={setCategoryFilter} />
    </div>
    <Feedback loading={loading} error={error} retry={() => fetchOverview(true)}
      empty={!filtered.length ? (items.length ? "No matching items." : "Add your first item to track stock.") : undefined} />
    <div className="grid items-start gap-3 lg:grid-cols-2">
      {!error && filtered.map(item => <article key={item._id} className={panel + " space-y-3"}>
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1">
            <p className="text-xs capitalize text-stone-500">{categories[item.category]}</p>
            <h2 className="text-lg font-bold">{item.name}</h2>
          </div>
          <button aria-label={"Edit " + item.name} className="grid size-11 place-items-center rounded-xl hover:bg-stone-100" onClick={() => handleOpenAddModal(item)}><Pencil size={17}/></button>
          <button aria-label={"Remove " + item.name} className="grid size-11 place-items-center rounded-xl text-red-700 hover:bg-red-50" onClick={() => handleDeleteItem(item)}><Trash2 size={17}/></button>
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-xl">{item.currentStock} {item.unit}</strong>
            {item.currentStock === 0 ? <Pill tone="red">Out of stock</Pill> : item.currentStock <= item.minThreshold ? <Pill tone="amber">Low stock</Pill> : <Pill tone="green">In stock</Pill>}
          </div>
          <p className="mt-1 text-sm text-stone-600">Minimum {item.minThreshold} {item.unit} · ₹{item.costPerUnit || 0}/{item.unit}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button className={secondary} onClick={() => handleOpenAdjustModal(item,"restock")}>+ Restock</button>
          <button className={action} disabled={!item.currentStock} onClick={() => handleOpenAdjustModal(item,"usage")}>Record usage</button>
        </div>
        {!!item.recentLogs?.length && <details className="text-sm">
          <summary className="cursor-pointer py-2 text-stone-600">Recent changes</summary>
          {item.recentLogs.map((log,i) => <p key={log._id || i} className="border-t py-2">{new Date(log.createdAt).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})} · {log.type} · {log.previousStock} → {log.newStock} {item.unit} {log.note}</p>)}
        </details>}
      </article>)}
    </div>

      {isAddModalOpen && (
        <Sheet title="Stock item" close={() => setIsAddModalOpen(false)}>
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-lg font-bold text-gray-900">
                {editingItem ? 'Edit stock item' : 'Add stock item'}
              </h3>
              <button
                aria-label="Close" onClick={() => setIsAddModalOpen(false)}
                className="grid size-11 place-items-center rounded-lg text-stone-600 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-4">
              <div>
                <label htmlFor="stock-name" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Item Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 3-Compartment Meal Trays, Basmati Rice"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  id="stock-name" value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="stock-category" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Category *
                  </label>
                  <select
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                    id="stock-category" value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value as InventoryCategory })}
                  >
                    <option value="packaging">Packaging</option>
                    <option value="tiffin_boxes">Tiffin boxes</option>
                    <option value="raw_grocery">Grocery & grains</option>
                    <option value="spices_oil">Spices & Cooking Oil</option>
                    <option value="dairy_perishables">Dairy & Perishables</option>
                    <option value="cleaning_other">Cleaning & Other</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="stock-unit" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Measurement Unit *
                  </label>
                  <select
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                    disabled={!!editingItem} id="stock-unit" value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  >
                    <option value="pieces">pieces</option>
                    <option value="kg">kg</option>
                    <option value="liters">liters</option>
                    <option value="rolls">rolls</option>
                    <option value="kits">kits</option>
                    <option value="boxes">boxes</option>
                    <option value="tins">tins</option>
                    <option value="bags">bags</option>
                    <option value="packets">packets</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="stock-currentStock" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Current Stock
                  </label>
                  <input
                    type="number"
                    min="0" step="any"
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    disabled={!!editingItem} id="stock-currentStock" value={formData.currentStock}
                    onChange={(e) => setFormData({ ...formData, currentStock: Number(e.target.value) })}
                  />
                </div>

                <div>
                  <label htmlFor="stock-minThreshold" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Low Alert (Min)
                  </label>
                  <input
                    type="number"
                    min="0" step="any"
                    placeholder="10"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    id="stock-minThreshold" value={formData.minThreshold}
                    onChange={(e) => setFormData({ ...formData, minThreshold: Number(e.target.value) })}
                  />
                </div>

                <div>
                  <label htmlFor="stock-cost" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Cost/Unit (₹)
                  </label>
                  <input
                    type="number"
                    min="0" step="any"
                    
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    id="stock-cost" value={formData.costPerUnit}
                    onChange={(e) => setFormData({ ...formData, costPerUnit: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="stock-notes" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Notes / Supplier Details
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional notes or supplier contact..."
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  id="stock-notes" value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-gray-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={actionLoading}
                  className="bg-orange-700 hover:bg-orange-800 text-white"
                >
                  {actionLoading ? 'Saving...' : editingItem ? 'Update Item' : 'Add item'}
                </Button>
              </div>
            </form>
          </div>
        </Sheet>
      )}

      {/* 6. QUICK ADJUST STOCK MODAL */}
      {adjustingItem && (
        <Sheet title="Adjust stock" close={() => setAdjustingItem(null)}>
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  {adjustType === 'restock' ? 'Restock' : 'Record usage'}
                </h3>
                <p className="text-xs text-gray-500">
                  Item: <span className="font-semibold text-gray-800">{adjustingItem.name}</span> (Current: {adjustingItem.currentStock} {adjustingItem.unit})
                </p>
              </div>
              <button
                aria-label="Close" onClick={() => setAdjustingItem(null)}
                className="grid size-11 place-items-center rounded-lg text-stone-600 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdjustment} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Adjustment Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustType('restock')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                      adjustType === 'restock'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    + Restock (+ Added)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustType('usage')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                      adjustType === 'usage'
                        ? 'bg-amber-50 text-amber-800 border-amber-300'
                        : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    - Shift Usage (- Deducted)
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="stock-qty" className="block text-sm font-semibold">
                  Quantity ({adjustingItem.unit}) *
                </label>
                <input
                  type="number"
                  min="0.001" step="any" max={adjustType==="usage"?adjustingItem.currentStock:undefined}
                  required
                  placeholder={`Enter quantity in ${adjustingItem.unit}`}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono font-bold"
                  id="stock-qty" value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value ? Number(e.target.value) : '')}
                />
              </div>

              {adjustType === 'restock' && (
                <div>
                  <label htmlFor="stock-amount" className="block text-sm font-semibold">
                    Total Purchase Cost (₹, Optional)
                  </label>
                  <input
                    type="number"
                    min="0" step="any"
                    placeholder="Total amount paid to supplier"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    id="stock-amount" value={adjustCost}
                    onChange={(e) => setAdjustCost(e.target.value ? Number(e.target.value) : '')}
                  />
                </div>
              )}

              <div>
                <label htmlFor="stock-note" className="block text-sm font-semibold">
                  Note / Reason
                </label>
                <input
                  type="text"
                  placeholder={adjustType === 'restock' ? 'e.g. Bought from local wholesaler' : 'e.g. Evening shift packaging'}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  id="stock-note" value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAdjustingItem(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={actionLoading || !adjustQty}
                  className={
                    adjustType === 'restock'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-orange-600 hover:bg-orange-700 text-white'
                  }
                >
                  {actionLoading ? 'Saving...' : adjustType === 'restock' ? 'Save restock' : 'Save usage'}
                </Button>
              </div>
            </form>
          </div>
        </Sheet>
      )}
    </div>
  ;
}
