import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { productsApi } from '../api/products';
import { Product, ProductCreate, ProductUpdate, StockAdjustmentRequest } from '../types';
import { getProductCatalogMeta, getCategoryThumbUrl } from '../utils/productCatalogMeta';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Sliders,
  X,
  RefreshCw,
  HelpCircle,
  Sparkles,
  Package,
  ArrowUpDown,
} from 'lucide-react';

type StockFilter = 'all' | 'in_stock' | 'low_stock' | 'ai_sku' | 'manual';
type SortOption = 'default' | 'price_asc' | 'price_desc' | 'stock_asc' | 'name_asc';

export const AdminProductsPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('default');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);

  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  // Form states
  const [formData, setFormData] = useState<Partial<ProductCreate>>({
    sku: '',
    name: '',
    category: 'Fruits',
    price_paise: 5000,
    gst_rate: 0,
    stock: 20,
    reorder_level: 5,
    detector_class: '',
  });

  const [adjustData, setAdjustData] = useState<StockAdjustmentRequest>({
    action: 'ADD',
    quantity: 10,
    reason: 'RESTOCK_SHIPMENT',
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchProducts = async () => {
    setIsLoading(true);
    try {
      const data = await productsApi.list({ limit: 100 });
      setProducts(data);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
  };

  // Open Edit Modal
  const openEditModal = (prod: Product) => {
    setActiveProduct(prod);
    setFormData({
      sku: prod.sku,
      name: prod.name,
      category: prod.category,
      price_paise: prod.price_paise,
      gst_rate: prod.gst_rate,
      stock: prod.stock,
      reorder_level: prod.reorder_level,
      detector_class: prod.detector_class || '',
    });
    setFormError(null);
    setIsEditModalOpen(true);
  };

  // Open Adjust Modal
  const openAdjustModal = (prod: Product) => {
    setActiveProduct(prod);
    setAdjustData({ action: 'ADD', quantity: 10, reason: 'RESTOCK_SHIPMENT' });
    setFormError(null);
    setIsAdjustModalOpen(true);
  };

  // Create Product Submit
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);
    try {
      await productsApi.create({
        sku: formData.sku!,
        name: formData.name!,
        category: formData.category,
        price_paise: Number(formData.price_paise),
        gst_rate: Number(formData.gst_rate),
        stock: Number(formData.stock),
        reorder_level: Number(formData.reorder_level),
        detector_class: formData.detector_class || null,
      });
      setIsAddModalOpen(false);
      fetchProducts();
    } catch (err: any) {
      setFormError(err.response?.data?.detail || 'Failed to create product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Update Product Submit
  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProduct) return;
    setIsSubmitting(true);
    setFormError(null);
    try {
      const updatePayload: ProductUpdate = {
        name: formData.name,
        category: formData.category,
        price_paise: Number(formData.price_paise),
        gst_rate: Number(formData.gst_rate),
        reorder_level: Number(formData.reorder_level),
        detector_class: formData.detector_class || null,
      };
      await productsApi.update(activeProduct.id, updatePayload);
      setIsEditModalOpen(false);
      fetchProducts();
    } catch (err: any) {
      setFormError(err.response?.data?.detail || 'Failed to update product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Adjust Stock Submit
  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProduct) return;
    setIsSubmitting(true);
    setFormError(null);
    try {
      await productsApi.adjustStock(activeProduct.id, {
        action: adjustData.action,
        quantity: Number(adjustData.quantity),
        reason: adjustData.reason,
      });
      setIsAdjustModalOpen(false);
      fetchProducts();
    } catch (err: any) {
      setFormError(err.response?.data?.detail || 'Failed to adjust stock.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete / Deactivate
  const handleDeleteProduct = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete/deactivate this product?')) return;
    try {
      await productsApi.delete(id);
      fetchProducts();
    } catch (err) {
      console.error('Failed to delete product:', err);
      alert('Failed to delete product.');
    }
  };

  const formatRupees = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    });
  };

  const baseCategories = [
    'Dairy',
    'Snacks',
    'Beverages',
    'Biscuits',
    'Packaged Foods',
    'Personal Care',
    'Home Care',
    'Fruits',
    'Bakery',
    'Pantry',
    'General',
  ];

  const sidebarCategories = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => {
      const cat = p.category || 'General';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    const dynamicCats = Array.from(counts.keys()).sort();
    return [
      { key: '', label: 'All Items', count: products.length },
      ...dynamicCats.map((cat) => ({
        key: cat,
        label: cat,
        count: counts.get(cat) || 0,
      })),
    ];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory && (p.category || 'General') !== selectedCategory) return false;
      if (stockFilter === 'in_stock' && p.stock <= p.reorder_level) return false;
      if (stockFilter === 'low_stock' && p.stock > p.reorder_level) return false;
      if (stockFilter === 'ai_sku' && !p.detector_class) return false;
      if (stockFilter === 'manual' && !!p.detector_class) return false;
      if (q) {
        const meta = getProductCatalogMeta(p);
        const hay = `${p.name} ${p.sku} ${p.category} ${p.detector_class || ''} ${meta.brand} ${meta.context}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.price_paise - b.price_paise);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.price_paise - a.price_paise);
    if (sortBy === 'stock_asc') return [...list].sort((a, b) => a.stock - b.stock);
    if (sortBy === 'name_asc') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [products, selectedCategory, stockFilter, searchQuery, sortBy]);

  const modalCategories = useMemo(() => {
    const set = new Set(baseCategories);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="rv-display-font text-2xl sm:text-3xl font-bold tracking-tight text-[#f7f7f8]">
              Product Catalog & Inventory
            </h1>
            <Link
              to="/guide#guide-6"
              title="View Product & Inventory Guide"
              className="p-1.5 rounded-full text-[#b8b5c0] hover:text-[#c77dff] hover:bg-white/[0.06] transition-colors"
            >
              <HelpCircle className="w-5 h-5" />
            </Link>
          </div>
          <p className="text-xs text-[#b8b5c0] mt-1">
            Browse SKUs by category, inspect pack details & AI mappings, adjust stock, or add new items
          </p>
        </div>

        <button
          onClick={() => {
            setFormData({
              sku: `SKU-${Date.now().toString().slice(-6)}`,
              name: '',
              category: selectedCategory || 'Snacks',
              price_paise: 5000,
              gst_rate: 5,
              stock: 25,
              reorder_level: 5,
              detector_class: '',
            });
            setFormError(null);
            setIsAddModalOpen(true);
          }}
          className="rv-btn-primary px-5 py-2.5 rounded-full text-xs font-semibold flex items-center space-x-2 w-fit"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Product</span>
        </button>
      </div>

      {/* Search, Stock Filter & Sort Bar */}
      <div className="rv-glass rounded-[14px] p-3.5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="w-full lg:w-80 relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#b8b5c0]">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by product, brand, or SKU..."
            className="w-full bg-black/60 border border-white/15 rounded-xl pl-9 pr-3 py-2 text-xs text-[#f7f7f8] placeholder-[#b8b5c0] focus:outline-none focus:border-[#9312ff]"
          />
        </form>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5">
          <div className="flex items-center space-x-1 overflow-x-auto pb-0.5">
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'in_stock', label: 'In Stock' },
                { key: 'low_stock', label: 'Low Stock' },
                { key: 'ai_sku', label: 'AI SKUs' },
                { key: 'manual', label: 'Manual' },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                onClick={() => setStockFilter(f.key)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors ${
                  stockFilter === f.key
                    ? 'rv-btn-primary text-white'
                    : 'bg-white/[0.04] text-[#b8b5c0] hover:text-[#f7f7f8] hover:bg-white/[0.08]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center space-x-2">
            <div className="relative flex items-center">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#b8b5c0] absolute left-2.5 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-black/60 border border-white/15 rounded-full pl-8 pr-3 py-1.5 text-[11px] text-[#f7f7f8] focus:outline-none focus:border-[#9312ff]"
              >
                <option value="default">Sort: Default</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="stock_asc">Stock: Low to High</option>
                <option value="name_asc">Name: A–Z</option>
              </select>
            </div>

            <button
              onClick={fetchProducts}
              disabled={isLoading}
              title="Refresh Catalog"
              className="p-2 bg-black/60 hover:bg-[#191229] border border-white/15 rounded-full text-[#b8b5c0] hover:text-[#f7f7f8] transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Blinkit / Instamart / Zepto Style Split Catalog */}
      <div className="rv-glass rv-top-glow-line rounded-[14px] overflow-hidden flex min-h-[540px]">
        {/* Left Vertical Category Rail */}
        <aside className="w-24 sm:w-48 shrink-0 border-r border-white/10 bg-black/35 py-3 px-2 space-y-1.5 overflow-y-auto">
          {sidebarCategories.map((cat) => {
            const isActive = selectedCategory === cat.key;
            const thumbUrl = cat.key
              ? getCategoryThumbUrl(cat.key, products)
              : null;
            return (
              <button
                key={cat.key || 'all'}
                onClick={() => setSelectedCategory(cat.key)}
                className={`relative w-full flex flex-col sm:flex-row items-center sm:space-x-2.5 px-2 py-2.5 rounded-xl text-left transition-all ${
                  isActive
                    ? 'bg-[#9312ff]/20 border border-[#9312ff]/50 text-[#f7f7f8] shadow-[0_0_20px_rgba(147,18,255,0.18)]'
                    : 'text-[#b8b5c0] hover:bg-white/[0.05] hover:text-[#f7f7f8] border border-transparent'
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#c77dff]" />
                )}
                <div className="w-10 h-10 rounded-xl bg-white/[0.94] border border-white/15 flex items-center justify-center shrink-0 overflow-hidden p-1">
                  {thumbUrl ? (
                    <img src={thumbUrl} alt={cat.label} className="w-full h-full object-contain" />
                  ) : (
                    <Package className="w-5 h-5 text-[#9312ff]" />
                  )}
                </div>
                <div className="min-w-0 flex-1 text-center sm:text-left mt-1 sm:mt-0">
                  <span className="block text-[11px] sm:text-xs font-semibold leading-tight truncate">
                    {cat.label}
                  </span>
                  <span className="hidden sm:block text-[10px] text-[#b8b5c0] mt-0.5">
                    {cat.count} {cat.count === 1 ? 'item' : 'items'}
                  </span>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Right Product Cards Grid */}
        <div className="flex-1 p-4 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/[0.07]">
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-[#f7f7f8]">
                {selectedCategory || 'All Catalog Products'}
              </h2>
              <p className="text-[11px] text-[#b8b5c0]">
                Showing {filteredProducts.length} of {products.length} active SKUs
              </p>
            </div>
            {(selectedCategory || stockFilter !== 'all' || searchQuery) && (
              <button
                onClick={() => {
                  setSelectedCategory('');
                  setStockFilter('all');
                  setSearchQuery('');
                  setSortBy('default');
                }}
                className="text-[11px] text-[#c77dff] hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="flex-1 flex flex-col items-center justify-center py-16 text-[#b8b5c0]">
              <RefreshCw className="w-7 h-7 animate-spin mb-2 text-[#c77dff]" />
              <span className="text-xs">Loading product catalog...</span>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-16 text-[#b8b5c0]">
              <Package className="w-8 h-8 mb-2 opacity-60" />
              <p className="text-sm font-medium text-[#f7f7f8]">No products match your filter</p>
              <p className="text-xs mt-1">Try another category or clear your search query.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredProducts.map((prod) => {
                const meta = getProductCatalogMeta(prod);
                const isOut = prod.stock <= 0;
                const isLow = prod.stock > 0 && prod.stock <= prod.reorder_level;

                return (
                  <div
                    key={prod.id}
                    className="group rv-card rounded-2xl p-3.5 flex flex-col justify-between transition-all hover:border-[#9312ff]/45 hover:shadow-[0_10px_30px_rgba(147,18,255,0.14)]"
                  >
                    <div>
                      {/* Product Image Box */}
                      <div className="relative h-40 rounded-xl bg-white/[0.95] border border-white/15 flex items-center justify-center overflow-hidden p-3">
                        {/* Top-left AI SKU / Manual badge */}
                        {prod.detector_class ? (
                          <span className="absolute top-2 left-2 z-10 inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0b0812]/85 text-[#e9d5ff] border border-[#9312ff]/60 backdrop-blur-sm">
                            <Sparkles className="w-2.5 h-2.5 text-[#c77dff]" />
                            <span>AI SKU</span>
                          </span>
                        ) : (
                          <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#0b0812]/80 text-[#f7f7f8] border border-white/15">
                            Manual
                          </span>
                        )}

                        {/* Top-right Stock Alert */}
                        {isOut ? (
                          <span className="absolute top-2 right-2 z-10 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0b0812]/85 text-[#fca5a5] border border-[#f03b2a]/60">
                            Out of Stock
                          </span>
                        ) : isLow ? (
                          <span className="absolute top-2 right-2 z-10 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0b0812]/85 text-[#fcd34d] border border-[#f59e0b]/60">
                            {prod.stock} left
                          </span>
                        ) : null}

                        <img
                          src={meta.imageUrl}
                          alt={prod.name}
                          onError={(e) => {
                            if (e.currentTarget.src !== meta.fallbackImageUrl) {
                              e.currentTarget.src = meta.fallbackImageUrl;
                            }
                          }}
                          className="h-32 w-32 object-contain transition-transform duration-200 group-hover:scale-105"
                        />

                        {/* Bottom-right Blinkit-style Veg / Care mark */}
                        {meta.dietary === 'veg' ? (
                          <span
                            title="Vegetarian Food / Beverage"
                            className="absolute bottom-2 right-2 w-4 h-4 rounded border border-[#16a34a] bg-white flex items-center justify-center shadow-sm"
                          >
                            <span className="w-2 h-2 rounded-full bg-[#16a34a]" />
                          </span>
                        ) : (
                          <span
                            title="Personal / Home Care"
                            className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-[#0b0812]/85 text-sky-300 border border-sky-400/40"
                          >
                            Care
                          </span>
                        )}
                      </div>

                      {/* Pack Size + Quick Stock Row (Blinkit style) */}
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="flex items-center space-x-1.5 min-w-0">
                          <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] font-medium text-[#f7f7f8]">
                            {meta.packSize}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-md bg-[#9312ff]/15 border border-[#9312ff]/30 text-[10px] font-mono text-[#c77dff]">
                            {prod.gst_rate}% GST
                          </span>
                        </div>

                        <button
                          onClick={() => openAdjustModal(prod)}
                          title="Adjust Stock"
                          className="px-2.5 py-1 rounded-lg bg-[#9312ff]/15 hover:bg-[#9312ff]/30 border border-[#9312ff]/45 text-[#e9d5ff] text-[11px] font-semibold flex items-center space-x-1 transition-colors shrink-0"
                        >
                          <Sliders className="w-3 h-3" />
                          <span>Stock</span>
                        </button>
                      </div>

                      {/* Price & SKU */}
                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <span className="text-base font-bold text-[#f7f7f8] tabular-nums">
                          {formatRupees(prod.price_paise)}
                        </span>
                        <span className="text-[10px] font-mono text-[#b8b5c0] truncate">
                          {prod.sku}
                        </span>
                      </div>

                      {/* Title & Relevant Context */}
                      <h3 className="mt-1 text-sm font-semibold text-[#f7f7f8] leading-snug line-clamp-1">
                        {prod.name}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-[#b8b5c0] leading-snug line-clamp-2 min-h-[30px]">
                        {meta.brand} · {meta.context}
                      </p>

                      {prod.detector_class && (
                        <div className="mt-1.5">
                          <span className="inline-block bg-emerald-950/50 text-emerald-300 px-2 py-0.5 rounded text-[10px] border border-emerald-800/40 font-mono truncate max-w-full">
                            {prod.detector_class}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Card Footer: Stock + Edit/Delete */}
                    <div className="pt-2.5 mt-3 border-t border-white/[0.06] flex items-center justify-between">
                      <div className="text-[11px]">
                        <span
                          className={`font-semibold tabular-nums ${
                            isOut || isLow ? 'text-[#f03b2a]' : 'text-[#45b558]'
                          }`}
                        >
                          {prod.stock} units
                        </span>
                        <span className="text-[#b8b5c0] ml-1.5 text-[10px]">
                          (min {prod.reorder_level})
                        </span>
                      </div>

                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => openEditModal(prod)}
                          title="Edit Product"
                          className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-[#c77dff] transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(prod.id)}
                          title="Delete Product"
                          className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-rose-950/60 text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {(isAddModalOpen || isEditModalOpen) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="rv-glass rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="p-5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-white text-sm">
                {isAddModalOpen ? 'Create New Catalog Product' : `Edit Product: ${activeProduct?.name}`}
              </h3>
              <button
                onClick={() => {
                  setIsAddModalOpen(false);
                  setIsEditModalOpen(false);
                }}
                className="text-[#c4c1cc] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={isAddModalOpen ? handleCreateProduct : handleUpdateProduct} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 bg-rose-950/80 border border-rose-800 rounded-xl text-xs text-rose-200">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#c4c1cc] mb-1">SKU</label>
                  <input
                    type="text"
                    required
                    disabled={isEditModalOpen}
                    value={formData.sku || ''}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#c4c1cc] mb-1">Category</label>
                  <select
                    value={formData.category || 'Fruits'}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    {modalCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#c4c1cc] mb-1">Product Name</label>
                <input
                  type="text"
                  required
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Fresh Cavendish Bananas"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#c4c1cc] mb-1">
                    Price in Paise (e.g. 5000 = ₹50.00)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formData.price_paise ?? 0}
                    onChange={(e) => setFormData({ ...formData, price_paise: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#c4c1cc] mb-1">GST Tax Rate (%)</label>
                  <select
                    value={formData.gst_rate ?? 0}
                    onChange={(e) => setFormData({ ...formData, gst_rate: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    {[0, 5, 12, 18, 28].map((r) => (
                      <option key={r} value={r}>{r}% GST</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#c4c1cc] mb-1">Stock Units</label>
                  <input
                    type="number"
                    required
                    disabled={isEditModalOpen}
                    min={0}
                    value={formData.stock ?? 0}
                    onChange={(e) => setFormData({ ...formData, stock: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-50"
                  />
                  {isEditModalOpen && (
                    <span className="text-[10px] text-[#a5a2b0]">Use Stock Adjustment modal to modify stock.</span>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#c4c1cc] mb-1">Reorder Level</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formData.reorder_level ?? 5}
                    onChange={(e) => setFormData({ ...formData, reorder_level: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#c4c1cc] mb-1">
                  Detector Class Mapping (COCO class, e.g. banana, apple, bottle)
                </label>
                <input
                  type="text"
                  value={formData.detector_class || ''}
                  onChange={(e) => setFormData({ ...formData, detector_class: e.target.value })}
                  placeholder="banana"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setIsEditModalOpen(false);
                  }}
                  className="px-4 py-2 rounded-xl text-xs text-[#c4c1cc] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rv-btn-primary px-5 py-2 rounded-full text-xs font-semibold disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {isAdjustModalOpen && activeProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="rv-glass rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="p-5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-sm">Adjust Stock</h3>
                <p className="text-[11px] text-[#c4c1cc]">{activeProduct.name} ({activeProduct.sku})</p>
              </div>
              <button onClick={() => setIsAdjustModalOpen(false)} className="text-[#c4c1cc] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAdjustStock} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 bg-rose-950/80 border border-rose-800 rounded-xl text-xs text-rose-200">
                  {formError}
                </div>
              )}

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 flex justify-between items-center text-xs">
                <span className="text-[#c4c1cc]">Current Stock:</span>
                <span className="font-bold text-white text-sm">{activeProduct.stock} units</span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#c4c1cc] mb-1">Action</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['ADD', 'DEDUCT', 'SET'] as const).map((act) => (
                    <button
                      key={act}
                      type="button"
                      onClick={() => setAdjustData({ ...adjustData, action: act })}
                      className={`py-2 rounded-xl text-xs font-bold transition-colors ${
                        adjustData.action === act
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'bg-slate-950 text-[#c4c1cc] border border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      {act}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#c4c1cc] mb-1">
                  Quantity ({adjustData.action === 'SET' ? 'New absolute stock' : 'Quantity to change'})
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={adjustData.quantity}
                  onChange={(e) => setAdjustData({ ...adjustData, quantity: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#c4c1cc] mb-1">Reason / Note</label>
                <select
                  value={adjustData.reason}
                  onChange={(e) => setAdjustData({ ...adjustData, reason: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="RESTOCK_SHIPMENT">Restock Shipment</option>
                  <option value="SPOILED_ITEMS">Damaged / Spoiled Items</option>
                  <option value="PHYSICAL_AUDIT_COUNT">Physical Inventory Audit</option>
                  <option value="CUSTOMER_RETURN">Customer Return</option>
                  <option value="INTERNAL_CORRECTION">Internal Correction</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsAdjustModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-[#c4c1cc] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rv-btn-primary px-5 py-2 rounded-full text-xs font-semibold disabled:opacity-50"
                >
                  {isSubmitting ? 'Applying...' : 'Apply Stock Change'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
