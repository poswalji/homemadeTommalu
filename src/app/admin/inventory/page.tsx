'use client';
import {useState,useRef,useEffect} from 'react';
import {X, Pencil, Trash2, RefreshCw} from 'lucide-react';
import {inventoryApi,type InventoryCategory,type InventoryItemData} from '@/services/api/inventory.api';
import {Button} from '@/components/ui/button';
export default function AdminInventoryPage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Inventory items & stats state
  const [items, setItems] = useState<InventoryItemData[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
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
      alert('Please enter item name and unit');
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
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err?.response?.data?.message || 'Error saving inventory item');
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
      alert('Please enter a valid quantity greater than 0');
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
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err?.response?.data?.message || 'Failed to adjust stock');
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
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err?.response?.data?.message || 'Failed to delete item');
    }
  };


  const filtered=items.filter(i=>(categoryFilter==='all'||i.category===categoryFilter)&&
    (!lowStockOnly||i.currentStock<=i.minThreshold)&&i.name.toLowerCase().includes(searchQuery.trim().toLowerCase()));
  return <div className="mx-auto max-w-5xl p-3 sm:p-6 space-y-4 text-stone-900">
    <header className="flex items-center justify-between gap-2 flex-wrap">
      <h1 className="text-2xl font-bold tracking-tight">Kitchen stock</h1>
      <div className="flex gap-2">
        <button aria-label="Refresh stock" className="rounded-xl bg-white p-3 border" disabled={refreshing} onClick={()=>fetchOverview(true)}><RefreshCw size={18} className={refreshing?'animate-spin':''}/></button>
        <button className="bg-orange-700 rounded-xl px-4 text-white font-semibold" onClick={()=>handleOpenAddModal()}>+ Add item</button>
      </div>
    </header>
    {successMessage&&<p role="status" className="text-emerald-800">{successMessage}</p>}
    {error&&<p role="alert" className="text-red-700">{error}</p>}
    <div className="rounded-2xl bg-stone-900 text-white p-4 grid grid-cols-3 gap-2">
      {[['Items',stats?.totalItemsCount],['Low or out',stats?.lowStockCount],['Out of stock',stats?.outOfStockCount]].map(([name,count])=>
        <div key={name}><p className="text-xs text-stone-300">{name}</p><strong className="text-2xl">{count??'—'}</strong></div>)}
    </div>
    <div className="flex flex-wrap gap-2 items-center">
      <input aria-label="Search stock" placeholder="Search ingredients or supplies" className="w-full sm:w-auto flex-auto rounded-xl border px-3 py-3" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)}/>
      <select aria-label="Category" className="rounded-xl border bg-white p-3 text-sm capitalize" value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}>
        <option value="all">All categories</option>
        {Array.from(new Set(items.map(i=>i.category))).map(c=><option key={c} value={c}>{c.replace(/_/g,' ')}</option>)}
      </select>
      <label className="flex gap-2 p-2 items-center text-sm"><input type="checkbox" checked={lowStockOnly} onChange={e=>setLowStockOnly(e.target.checked)}/>Low stock only</label>
    </div>
    {loading?<p>Loading stock…</p>:!error&&!filtered.length?<p>{items.length?'No matching items.':'Add your first item to track stock.'}</p>:null}
    <div className="grid md:grid-cols-2 gap-3 items-start">
      {filtered.map(item=><article key={item._id} className="rounded-2xl border bg-white p-4 space-y-3 min-w-0">
        <div className="flex justify-between items-center gap-1">
          <div className="min-w-0 flex-1"><p className="capitalize text-xs text-stone-500">{item.category.replace(/_/g,' ')}</p><h2 className="font-bold break-words">{item.name}</h2></div>
          <button aria-label={'Edit '+item.name} className="p-3" onClick={()=>handleOpenAddModal(item)}><Pencil size={17}/></button>
          <button aria-label={'Remove '+item.name} className="p-3 text-red-700" onClick={()=>handleDeleteItem(item)}><Trash2 size={17}/></button>
        </div>
        <p className="text-sm"><strong className={item.currentStock<=item.minThreshold?'text-red-700':'text-emerald-800'}>{item.currentStock} {item.unit} {item.currentStock===0?'· Out':item.currentStock<=item.minThreshold?'· Low':''}</strong> · Minimum {item.minThreshold} · ₹{item.costPerUnit||0}/{item.unit}</p>
        <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
          <button className="rounded-xl bg-orange-50 text-orange-800 py-3" onClick={()=>handleOpenAdjustModal(item,'restock')}>+ Restock</button>
          <button className="rounded-xl border py-3 disabled:opacity-40" disabled={!item.currentStock} onClick={()=>handleOpenAdjustModal(item,'usage')}>Record usage</button>
        </div>
        {!!item.recentLogs?.length&&<details className="text-sm"><summary className="cursor-pointer text-stone-600">Recent changes</summary>
          {item.recentLogs.map((log,i)=><p key={log._id||i} className="py-2 border-t break-words">{new Date(log.createdAt).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})} · {log.type} · {log.previousStock} → {log.newStock} {item.unit} {log.note}</p>)}</details>}
      </article>)}
    </div>
      {/* 5. ADD / EDIT ITEM MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white max-h-[90dvh] overflow-y-auto rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 space-y-5 animate-in fade-in">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-lg font-bold text-gray-900">
                {editingItem ? 'Edit Inventory Item' : 'Add New Inventory Item'}
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Item Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 3-Compartment Meal Trays, Basmati Rice"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Category *
                  </label>
                  <select
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value as InventoryCategory })}
                  >
                    <option value="packaging">Packaging Supplies</option>
                    <option value="tiffin_boxes">Tiffin Boxes & Dabbas</option>
                    <option value="raw_grocery">Raw Grocery & Grains</option>
                    <option value="spices_oil">Spices & Cooking Oil</option>
                    <option value="dairy_perishables">Dairy & Perishables</option>
                    <option value="cleaning_other">Cleaning & Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Measurement Unit *
                  </label>
                  <select
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                    disabled={!!editingItem} value={formData.unit}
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

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Current Stock
                  </label>
                  <input
                    type="number"
                    min="0" step="any"
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    disabled={!!editingItem} value={formData.currentStock}
                    onChange={(e) => setFormData({ ...formData, currentStock: Number(e.target.value) })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Low Alert (Min)
                  </label>
                  <input
                    type="number"
                    min="0" step="any"
                    placeholder="10"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    value={formData.minThreshold}
                    onChange={(e) => setFormData({ ...formData, minThreshold: Number(e.target.value) })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Cost/Unit (₹)
                  </label>
                  <input
                    type="number"
                    min="0" step="any"
                    
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    value={formData.costPerUnit}
                    onChange={(e) => setFormData({ ...formData, costPerUnit: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Notes / Supplier Details
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional notes or supplier contact..."
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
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
                  className="bg-[lab(66%_50.34_52.19)] hover:bg-[lab(60%_50.34_52.19)] text-white"
                >
                  {actionLoading ? 'Saving...' : editingItem ? 'Update Item' : 'Add to Inventory'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. QUICK ADJUST STOCK MODAL */}
      {adjustingItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white max-h-[90dvh] overflow-y-auto rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  {adjustType === 'restock' ? '📦 Restock Inventory' : '📉 Record Kitchen Usage'}
                </h3>
                <p className="text-xs text-gray-500">
                  Item: <span className="font-semibold text-gray-800">{adjustingItem.name}</span> (Current: {adjustingItem.currentStock} {adjustingItem.unit})
                </p>
              </div>
              <button
                onClick={() => setAdjustingItem(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600"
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
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Quantity ({adjustingItem.unit}) *
                </label>
                <input
                  type="number"
                  min="0.001" step="any" max={adjustType==="usage"?adjustingItem.currentStock:undefined}
                  required
                  placeholder={`Enter quantity in ${adjustingItem.unit}`}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono font-bold"
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value ? Number(e.target.value) : '')}
                />
              </div>

              {adjustType === 'restock' && (
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Total Purchase Cost (₹, Optional)
                  </label>
                  <input
                    type="number"
                    min="0" step="any"
                    placeholder="Total amount paid to supplier"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    value={adjustCost}
                    onChange={(e) => setAdjustCost(e.target.value ? Number(e.target.value) : '')}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Note / Reason
                </label>
                <input
                  type="text"
                  placeholder={adjustType === 'restock' ? 'e.g. Bought from local wholesaler' : 'e.g. Evening shift packaging'}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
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
                  {actionLoading ? 'Saving...' : adjustType === 'restock' ? 'Confirm Restock' : 'Deduct Usage'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  ;
}
