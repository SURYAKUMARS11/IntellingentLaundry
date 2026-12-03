import React, { useState, useEffect } from 'react';
import {
  fetchAccountsSummary,
  fetchExpenses,
  createExpenseApi,
  updateExpenseApi,
  deleteExpenseApi,
  fetchShopIncomes,
  createShopIncomeApi,
  updateShopIncomeApi,
  deleteShopIncomeApi,
  fetchSettings,
  fetchStaffApi,
} from '../services/api';
import {
  Expense,
  ShopIncome,
  AccountsSummary,
  AccountsTransaction,
  Setting,
} from '../types';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import {
  Wallet,
  Building2,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Plus,
  Search,
  Filter,
  RefreshCw,
  Calendar,
  X,
  CreditCard,
  Edit,
  Trash2,
  Receipt,
  ArrowUpRight,
  ArrowDownRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  Tag,
  Users,
  Award,
  FileText,
  Check,
} from 'lucide-react';

import { useToast } from '../context/ToastContext';

export const AccountsPage: React.FC = () => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'orders' | 'shop' | 'salary'>('orders');
  const [setting, setSetting] = useState<Setting | undefined>(undefined);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingExpense, setIsSavingExpense] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [showExpFilterPanel, setShowExpFilterPanel] = useState(false);

  // --- Salary Accounts State ---
  const [salaryTypeFilter, setSalaryTypeFilter] = useState<'All' | 'Staff Salary' | 'Staff Advance'>('All');
  const [salaryStaffFilter, setSalaryStaffFilter] = useState<string>('All');
  const [salarySearch, setSalarySearch] = useState<string>('');
  const [salaryPage, setSalaryPage] = useState(1);
  const [salaryLimit, setSalaryLimit] = useState(10);

  // --- Order Accounts State ---
  const [accountsSummary, setAccountsSummary] = useState<AccountsSummary | null>(null);
  const [transactions, setTransactions] = useState<AccountsTransaction[]>([]);
  const [transPage, setTransPage] = useState(1);
  const [transLimit, setTransLimit] = useState(10);
  const [transPaymentMethod, setTransPaymentMethod] = useState('');
  const [transDateFrom, setTransDateFrom] = useState('');
  const [transDateTo, setTransDateTo] = useState('');

  // --- Shop Accounts (Expenses) State ---
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [allExpensesForSalary, setAllExpensesForSalary] = useState<Expense[]>([]);
  const [expenseSummary, setExpenseSummary] = useState({
    totalExpenseAmount: 0,
    cashExpenses: 0,
    bankExpenses: 0,
  });
  const [expCategoryFilter, setExpCategoryFilter] = useState('');
  const [expPaymentMethodFilter, setExpPaymentMethodFilter] = useState('');
  const [expSearch, setExpSearch] = useState('');
  const [expPage, setExpPage] = useState(1);
  const [expLimit, setExpLimit] = useState(10);
  const [expTotal, setExpTotal] = useState(0);
  const [expTotalPages, setExpTotalPages] = useState(1);

  // --- Shop Accounts (Manual Income) State ---
  const [shopIncomes, setShopIncomes] = useState<ShopIncome[]>([]);
  const [incomeSummary, setIncomeSummary] = useState({
    totalIncomeAmount: 0,
    cashIncome: 0,
    bankIncome: 0,
  });
  const [incPage, setIncPage] = useState(1);
  const [incLimit, setIncLimit] = useState(10);
  const [incTotal, setIncTotal] = useState(0);
  const [incTotalPages, setIncTotalPages] = useState(1);
  const [isSavingIncome, setIsSavingIncome] = useState(false);

  // Expense Modal State
  const [showExpModal, setShowExpModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  // Income Modal State
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [editingIncome, setEditingIncome] = useState<ShopIncome | null>(null);
  const [incomeFormData, setIncomeFormData] = useState({
    source: '',
    amount: '',
    paymentMethod: 'Cash' as 'Cash' | 'Bank / UPI' | 'Card',
    receivedFrom: '',
    incomeDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const [expFormData, setExpFormData] = useState({
    category: '',
    description: '',
    amount: '',
    paymentMethod: 'Cash' as 'Cash' | 'Bank / UPI' | 'Card',
    paidTo: '',
    expenseDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const loadData = async () => {
    if (!accountsSummary) setIsLoading(true);
    try {
      const [setRes, accRes, expRes, incRes, allExpRes, staffRes] = await Promise.all([
        fetchSettings(),
        fetchAccountsSummary({
          dateFrom: transDateFrom,
          dateTo: transDateTo,
          paymentMethod: transPaymentMethod,
        }),
        fetchExpenses({
          category: expCategoryFilter,
          paymentMethod: expPaymentMethodFilter,
          search: expSearch,
          page: expPage,
          limit: expLimit,
        }),
        fetchShopIncomes({
          paymentMethod: expPaymentMethodFilter,
          search: expSearch,
          page: incPage,
          limit: incLimit,
        }),
        fetchExpenses({
          limit: 1000,
        }),
        fetchStaffApi().catch(() => null),
      ]);

      if (setRes.success) setSetting(setRes.setting);

      if (accRes.success) {
        setAccountsSummary(accRes.summary);
        setTransactions(accRes.transactions || []);
      }

      if (expRes.success) {
        setExpenses(expRes.expenses || []);
        if (expRes.summary) setExpenseSummary(expRes.summary);
        if (expRes.pagination) {
          setExpTotal(expRes.pagination.total);
          setExpTotalPages(expRes.pagination.pages || Math.ceil(expRes.pagination.total / expLimit) || 1);
        }
      }

      if (incRes && incRes.success) {
        setShopIncomes(incRes.incomes || []);
        if (incRes.summary) setIncomeSummary(incRes.summary);
        if (incRes.pagination) {
          setIncTotal(incRes.pagination.total);
          setIncTotalPages(incRes.pagination.pages || Math.ceil(incRes.pagination.total / incLimit) || 1);
        }
      }

      if (allExpRes && allExpRes.success) {
        setAllExpensesForSalary(allExpRes.expenses || []);
      }

      if (staffRes && staffRes.success) {
        setStaffList(staffRes.staff || []);
      }
    } catch (err) {
      console.error('Failed to load accounts data', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab, transDateFrom, transDateTo, transPaymentMethod, expCategoryFilter, expPaymentMethodFilter, expSearch, expPage, expLimit, incPage, incLimit]);

  const currencySymbol = setting?.currencySymbol || '₹';

  const handleOpenAddExpense = () => {
    setEditingExpense(null);
    setExpFormData({
      category: '',
      description: '',
      amount: '',
      paymentMethod: 'Cash',
      paidTo: '',
      expenseDate: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setShowExpModal(true);
  };

  const handleOpenAddSalaryExpense = (defaultCat: 'Staff Salary' | 'Staff Advance' = 'Staff Salary') => {
    setEditingExpense(null);
    const firstStaffName = staffList.length > 0 ? staffList[0].name : '';
    setExpFormData({
      category: defaultCat,
      description: `${defaultCat} - ${firstStaffName || 'Staff'}`,
      amount: '',
      paymentMethod: 'Cash',
      paidTo: firstStaffName,
      expenseDate: new Date().toISOString().slice(0, 10),
      notes: `${defaultCat} payout`,
    });
    setShowExpModal(true);
  };

  const handleOpenEditExpense = (exp: Expense) => {
    setEditingExpense(exp);
    setExpFormData({
      category: exp.category || '',
      description: exp.description || exp.category || '',
      amount: String(exp.amount),
      paymentMethod: exp.paymentMethod,
      paidTo: exp.paidTo || '',
      expenseDate: exp.expenseDate ? new Date(exp.expenseDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
      notes: exp.notes || '',
    });
    setShowExpModal(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();

    const categoryName = expFormData.category.trim();

    if (!categoryName) {
      showToast('Please enter an expense category', 'error');
      return;
    }

    if (!expFormData.amount || Number(expFormData.amount) <= 0) {
      showToast('Please enter a valid expense amount', 'error');
      return;
    }

    const payload = {
      ...expFormData,
      category: categoryName,
      description: categoryName,
    };

    setIsSavingExpense(true);
    try {
      if (editingExpense) {
        await updateExpenseApi(editingExpense._id, payload);
        showToast('✅ Expense record updated successfully!', 'success');
      } else {
        await createExpenseApi(payload);
        showToast('✅ Expense logged successfully!', 'success');
      }
      setShowExpModal(false);
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to save expense record', 'error');
    } finally {
      setIsSavingExpense(false);
    }
  };

  const [deleteExpenseId, setDeleteExpenseId] = useState<string | null>(null);
  const [deleteIncomeId, setDeleteIncomeId] = useState<string | null>(null);

  const handleOpenAddIncome = () => {
    setEditingIncome(null);
    setIncomeFormData({
      source: '',
      amount: '',
      paymentMethod: 'Cash',
      receivedFrom: '',
      incomeDate: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setShowIncomeModal(true);
  };

  const handleOpenEditIncome = (inc: ShopIncome) => {
    setEditingIncome(inc);
    setIncomeFormData({
      source: inc.source || '',
      amount: String(inc.amount),
      paymentMethod: inc.paymentMethod,
      receivedFrom: inc.receivedFrom || '',
      incomeDate: inc.incomeDate ? new Date(inc.incomeDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
      notes: inc.notes || '',
    });
    setShowIncomeModal(true);
  };

  const handleSaveIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    const sourceName = incomeFormData.source.trim();
    if (!sourceName) {
      showToast('Please enter an income title / source', 'error');
      return;
    }
    if (!incomeFormData.amount || Number(incomeFormData.amount) <= 0) {
      showToast('Please enter a valid income amount', 'error');
      return;
    }

    const payload = {
      ...incomeFormData,
      source: sourceName,
    };

    setIsSavingIncome(true);
    try {
      if (editingIncome) {
        await updateShopIncomeApi(editingIncome._id, payload);
        showToast('✅ Income record updated successfully!', 'success');
      } else {
        await createShopIncomeApi(payload);
        showToast('✅ Income added successfully!', 'success');
      }
      setShowIncomeModal(false);
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to save income record', 'error');
    } finally {
      setIsSavingIncome(false);
    }
  };

  const confirmDeleteIncome = async () => {
    if (!deleteIncomeId) return;
    try {
      await deleteShopIncomeApi(deleteIncomeId);
      loadData();
      showToast('✅ Income record deleted successfully!', 'success');
    } catch (err: any) {
      showToast('Could not delete income', 'error');
    } finally {
      setDeleteIncomeId(null);
    }
  };

  const confirmDeleteExpense = async () => {
    if (!deleteExpenseId) return;
    try {
      await deleteExpenseApi(deleteExpenseId);
      loadData();
      showToast('✅ Expense record deleted successfully!', 'success');
    } catch (err: any) {
      showToast('Could not delete expense', 'error');
    } finally {
      setDeleteExpenseId(null);
    }
  };

  // Order Transactions pagination math
  const totalTransCount = transactions.length;
  const totalTransPages = Math.ceil(totalTransCount / transLimit) || 1;
  const paginatedTrans = transactions.slice((transPage - 1) * transLimit, transPage * transLimit);

  return (
    <div className="space-y-6 pb-20">
      {/* Header & Sub-section Tabs Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Wallet className="w-6 h-6 text-brand-600" /> Shop Accounts & Expenses
          </h1>
          <p className="hidden sm:block text-xs text-slate-500">
            Track order accounts, shop expense &amp; manual income sheets, and staff salaries
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            title="Refresh Accounts Data"
            className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          {activeTab === 'shop' && (
            <>
              <button
                onClick={handleOpenAddExpense}
                className="px-4 py-2.5 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-xs shadow-md shadow-brand-600/30 flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Expense</span>
              </button>
              <button
                onClick={handleOpenAddIncome}
                className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md shadow-emerald-600/30 flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Add Income</span>
              </button>
            </>
          )}

          {activeTab === 'salary' && (
            <button
              onClick={() => handleOpenAddSalaryExpense('Staff Salary')}
              className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md shadow-emerald-600/30 flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Log Salary / Advance</span>
            </button>
          )}
        </div>
      </div>

      {/* TABS SWITCHER (Order Accounts vs Shop Accounts vs Salary Accounts) */}
      <div className="flex overflow-x-auto border-b border-slate-200 dark:border-slate-800 gap-2">
        <button
          onClick={() => setActiveTab('orders')}
          className={`px-4 sm:px-5 py-3 font-extrabold text-xs sm:text-sm border-b-2 transition-all flex items-center gap-2 shrink-0 ${
            activeTab === 'orders'
              ? 'border-brand-600 text-brand-600 dark:text-brand-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Order Accounts Ledger</span>
        </button>

        <button
          onClick={() => setActiveTab('shop')}
          className={`px-4 sm:px-5 py-3 font-extrabold text-xs sm:text-sm border-b-2 transition-all flex items-center gap-2 shrink-0 ${
            activeTab === 'shop'
              ? 'border-brand-600 text-brand-600 dark:text-brand-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Shop Expense &amp; Income</span>
        </button>

        <button
          onClick={() => setActiveTab('salary')}
          className={`px-4 sm:px-5 py-3 font-extrabold text-xs sm:text-sm border-b-2 transition-all flex items-center gap-2 shrink-0 ${
            activeTab === 'salary'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Salary & Staff Accounts (Advance & Salary)</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* SUB-SECTION 1: ORDER ACCOUNTS */}
      {/* ========================================================================= */}
      {activeTab === 'orders' && (
        <div className="space-y-6">
          {/* THE 4 DASHBOARD METRICS CARDS */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* Card 1: Total Income */}
            <div className="glass-card p-4 flex flex-col justify-between border-l-4 border-l-emerald-500 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Total Income</span>
                <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600">
                  <ArrowUpRight className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                {isLoading ? (
                  <div className="flex items-center gap-2 py-1">
                    <RefreshCw className="w-4 h-4 animate-spin text-emerald-500" />
                    <span className="text-xs font-semibold text-slate-400">Loading...</span>
                  </div>
                ) : (
                  <>
                    <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                      {currencySymbol}{accountsSummary?.totalIncome || 0}
                    </p>
                    <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Order payments collected</p>
                  </>
                )}
              </div>
            </div>

            {/* Card 2: Total Expenses */}
            <div className="glass-card p-4 flex flex-col justify-between border-l-4 border-l-rose-500 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Total Expenses</span>
                <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-600">
                  <ArrowDownRight className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                {isLoading ? (
                  <div className="flex items-center gap-2 py-1">
                    <RefreshCw className="w-4 h-4 animate-spin text-rose-500" />
                    <span className="text-xs font-semibold text-slate-400">Loading...</span>
                  </div>
                ) : (
                  <>
                    <p className="text-2xl font-black text-rose-600 dark:text-rose-400">
                      {currencySymbol}{accountsSummary?.totalExpenses || 0}
                    </p>
                    <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Shop operating costs</p>
                  </>
                )}
              </div>
            </div>

            {/* Card 3: Cash Balance */}
            <div className="glass-card p-4 flex flex-col justify-between border-l-4 border-l-amber-500 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Cash Balance</span>
                <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                {isLoading ? (
                  <div className="flex items-center gap-2 py-1">
                    <RefreshCw className="w-4 h-4 animate-spin text-amber-500" />
                    <span className="text-xs font-semibold text-slate-400">Loading...</span>
                  </div>
                ) : (
                  <>
                    <p className="text-2xl font-black text-slate-900 dark:text-white">
                      {currencySymbol}{accountsSummary?.cashBalance || 0}
                    </p>
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-0.5">Physical cash drawer</p>
                  </>
                )}
              </div>
            </div>

            {/* Card 4: Bank / UPI Balance */}
            <div className="glass-card p-4 flex flex-col justify-between border-l-4 border-l-blue-500 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Bank / UPI Balance</span>
                <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600">
                  <CreditCard className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                {isLoading ? (
                  <div className="flex items-center gap-2 py-1">
                    <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
                    <span className="text-xs font-semibold text-slate-400">Loading...</span>
                  </div>
                ) : (
                  <>
                    <p className="text-2xl font-black text-blue-600 dark:text-blue-400">
                      {currencySymbol}{accountsSummary?.bankBalance || 0}
                    </p>
                    <p className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold mt-0.5">Digital bank payments</p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Filter Toggle Button */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => setShowFilterPanel(!showFilterPanel)}
              className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 border shadow-sm ${
                showFilterPanel || transPaymentMethod || transDateFrom || transDateTo
                  ? 'bg-brand-50 dark:bg-brand-950/50 border-brand-500 text-brand-600 dark:text-brand-400'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
              }`}
            >
              <Filter className="w-4 h-4 text-brand-500" />
              <span>{showFilterPanel ? 'Hide Filters' : 'Filter Options'}</span>
              {(transPaymentMethod || transDateFrom || transDateTo) && (
                <span className="px-2 py-0.5 rounded-full bg-brand-500 text-white text-[10px] font-extrabold">Active</span>
              )}
            </button>
            {(transPaymentMethod || transDateFrom || transDateTo) && (
              <button
                onClick={() => {
                  setTransPaymentMethod('');
                  setTransDateFrom('');
                  setTransDateTo('');
                }}
                className="text-xs text-slate-400 hover:text-rose-500 font-semibold flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" /> Clear Filters
              </button>
            )}
          </div>

          {/* Collapsible Filter Bar */}
          {showFilterPanel && (
            <div className="glass-card p-4 transition-all">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Payment Method</label>
                  <select
                    value={transPaymentMethod}
                    onChange={(e) => setTransPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                  >
                    <option value="">All Payment Methods</option>
                    <option value="Cash">Cash Only</option>
                    <option value="Bank / UPI">Bank / UPI Only</option>
                    <option value="Card">Card Only</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">From Date</label>
                  <input
                    type="date"
                    value={transDateFrom}
                    onChange={(e) => setTransDateFrom(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">To Date</label>
                  <input
                    type="date"
                    value={transDateTo}
                    onChange={(e) => setTransDateTo(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TRANSACTIONS TABLE LIST */}
          <div className="glass-card overflow-hidden">
            {transactions.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-xs">
                No ledger transactions found matching filters.
              </div>
            ) : (
              <div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4">Date & No.</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Description</th>
                        <th className="py-3 px-4">Payment Method</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                      {paginatedTrans.map((t, idx) => (
                        <tr key={t.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 px-4 font-bold text-brand-600 dark:text-brand-400 whitespace-nowrap">
                            <p className="font-mono">{t.refNumber}</p>
                            <p className="text-[10px] text-slate-400 font-normal">
                              {new Date(t.date).toLocaleString('en-GB')}
                            </p>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                t.type === 'Income'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              }`}
                            >
                              {t.category}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 font-medium">
                            {t.description}
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[11px] font-bold">
                              {t.paymentMethod}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right font-black text-sm whitespace-nowrap">
                            <span className={t.type === 'Income' ? 'text-emerald-600' : 'text-rose-600'}>
                              {t.type === 'Income' ? '+' : '-'}{currencySymbol}{t.amount}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* LIMIT & PAGINATION CONTROLS BAR */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 font-semibold">Rows per page:</span>
                    <select
                      value={transLimit}
                      onChange={(e) => {
                        setTransLimit(Number(e.target.value));
                        setTransPage(1);
                      }}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 outline-none font-bold"
                    >
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </select>
                    <span className="text-slate-500 font-medium ml-2">
                      Showing {Math.min(totalTransCount, (transPage - 1) * transLimit + 1)} - {Math.min(totalTransCount, transPage * transLimit)} of {totalTransCount} transactions
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      disabled={transPage <= 1}
                      onClick={() => setTransPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-1"
                    >
                      <ChevronLeft className="w-4 h-4" /> Previous
                    </button>
                    <span className="px-2 font-bold text-slate-700 dark:text-slate-300">
                      Page {transPage} of {totalTransPages || 1}
                    </span>
                    <button
                      disabled={transPage >= totalTransPages}
                      onClick={() => setTransPage((p) => Math.min(totalTransPages, p + 1))}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-1"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-SECTION 2: SHOP EXPENSE & INCOME (SEPARATE SHEETS) */}
      {/* ========================================================================= */}
      {activeTab === 'shop' && (
        <div className="space-y-6">
          {/* Expense & Income Metric Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="glass-card p-4 border-l-4 border-l-rose-500 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Total Shop Expense</span>
                <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-600">
                  <ArrowDownRight className="w-4 h-4" />
                </div>
              </div>
              {isLoading ? (
                <div className="flex items-center gap-2 mt-2 py-1">
                  <RefreshCw className="w-4 h-4 animate-spin text-rose-500" />
                  <span className="text-xs font-semibold text-slate-400">Loading...</span>
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
                  <p className="text-2xl font-black text-rose-600 dark:text-rose-400">
                    {currencySymbol}{expenseSummary.totalExpenseAmount}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <span className="px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                      Cash: {currencySymbol}{expenseSummary.cashExpenses}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                      Bank/UPI: {currencySymbol}{expenseSummary.bankExpenses}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="glass-card p-4 border-l-4 border-l-emerald-500 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Total Shop Income</span>
                <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </div>
              {isLoading ? (
                <div className="flex items-center gap-2 mt-2 py-1">
                  <RefreshCw className="w-4 h-4 animate-spin text-emerald-500" />
                  <span className="text-xs font-semibold text-slate-400">Loading...</span>
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
                  <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                    {currencySymbol}{incomeSummary.totalIncomeAmount}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <span className="px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                      Cash: {currencySymbol}{incomeSummary.cashIncome}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                      Bank/UPI: {currencySymbol}{incomeSummary.bankIncome}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Filter Toggle & Bar */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => setShowExpFilterPanel(!showExpFilterPanel)}
              className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 border shadow-sm ${
                showExpFilterPanel || expCategoryFilter || expPaymentMethodFilter || expSearch
                  ? 'bg-brand-50 dark:bg-brand-950/50 border-brand-500 text-brand-600 dark:text-brand-400'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
              }`}
            >
              <Filter className="w-4 h-4 text-brand-500" />
              <span>{showExpFilterPanel ? 'Hide Filters' : 'Filter Options'}</span>
              {(expCategoryFilter || expPaymentMethodFilter || expSearch) && (
                <span className="px-2 py-0.5 rounded-full bg-brand-500 text-white text-[10px] font-extrabold">Active</span>
              )}
            </button>
            {(expCategoryFilter || expPaymentMethodFilter || expSearch) && (
              <button
                onClick={() => {
                  setExpCategoryFilter('');
                  setExpPaymentMethodFilter('');
                  setExpSearch('');
                  setExpPage(1);
                  setIncPage(1);
                }}
                className="text-xs text-slate-400 hover:text-rose-500 font-semibold flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" /> Clear Filters
              </button>
            )}
          </div>

          {showExpFilterPanel && (
            <div className="glass-card p-4 space-y-3 transition-all">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search expense or income..."
                    value={expSearch}
                    onChange={(e) => {
                      setExpSearch(e.target.value);
                      setExpPage(1);
                      setIncPage(1);
                    }}
                    className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div>
                  {(() => {
                    const allCategories = Array.from(new Set(expenses.map((e) => e.category).filter(Boolean)));
                    return (
                      <select
                        value={expCategoryFilter}
                        onChange={(e) => {
                          setExpCategoryFilter(e.target.value);
                          setExpPage(1);
                        }}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                      >
                        <option value="">All Expense Categories</option>
                        {allCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    );
                  })()}
                </div>

                <div>
                  <select
                    value={expPaymentMethodFilter}
                    onChange={(e) => {
                      setExpPaymentMethodFilter(e.target.value);
                      setExpPage(1);
                      setIncPage(1);
                    }}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                  >
                    <option value="">All Payment Methods</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank / UPI">Bank / UPI</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* SEPARATE SHEETS: LEFT = EXPENSE, RIGHT = INCOME */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* LEFT SHEET: EXPENSE */}
            <div className="glass-card overflow-hidden border-t-4 border-t-rose-500">
              <div className="flex items-center justify-between px-4 py-3 bg-rose-50/70 dark:bg-rose-950/30 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Expense Sheet</h3>
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                    {expTotal}
                  </span>
                </div>
                <span className="font-black text-xs text-rose-600 dark:text-rose-400">
                  -{currencySymbol}{expenseSummary.totalExpenseAmount}
                </span>
              </div>

              {expenses.length === 0 ? (
                <div className="text-center py-12 px-4 text-slate-500 text-xs">
                  No expenses recorded yet. Click &quot;+ Expense&quot; at the top right to add one.
                </div>
              ) : (
                <div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3">Date &amp; Voucher</th>
                          <th className="py-2.5 px-3">Category / Paid To</th>
                          <th className="py-2.5 px-3">Method</th>
                          <th className="py-2.5 px-3 text-right">Amount</th>
                          <th className="py-2.5 px-3 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                        {expenses.map((exp) => (
                          <tr key={exp._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-3 whitespace-nowrap">
                              <p className="font-mono font-bold text-[11px] text-slate-900 dark:text-white">{exp.voucherNumber}</p>
                              <p className="text-[10px] text-slate-400">
                                {new Date(exp.expenseDate).toLocaleDateString('en-GB')}
                              </p>
                            </td>

                            <td className="py-3 px-3">
                              <span className="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-bold text-[10px] inline-flex items-center gap-1 w-fit">
                                <Tag className="w-3 h-3 text-rose-500" />
                                <span>{exp.category}</span>
                              </span>
                              {exp.paidTo && (
                                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mt-0.5">
                                  Paid to: {exp.paidTo}
                                </p>
                              )}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[10px]">
                                {exp.paymentMethod}
                              </span>
                            </td>

                            <td className="py-3 px-3 text-right font-black text-rose-600 dark:text-rose-400 text-xs whitespace-nowrap">
                              -{currencySymbol}{exp.amount}
                            </td>

                            <td className="py-3 px-3 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  onClick={() => handleOpenEditExpense(exp)}
                                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                                  title="Edit Expense"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setDeleteExpenseId(exp._id)}
                                  className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500"
                                  title="Delete Expense"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* EXPENSE PAGINATION CONTROLS BAR */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <select
                        value={expLimit}
                        onChange={(e) => {
                          setExpLimit(Number(e.target.value));
                          setExpPage(1);
                        }}
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 outline-none font-bold"
                      >
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                      </select>
                      <span className="text-slate-500 font-medium">
                        {Math.min(expTotal, (expPage - 1) * expLimit + 1)}-{Math.min(expTotal, expPage * expLimit)} of {expTotal}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        disabled={expPage <= 1}
                        onClick={() => setExpPage((p) => Math.max(1, p - 1))}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-0.5"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Prev
                      </button>
                      <span className="px-1.5 font-bold text-slate-700 dark:text-slate-300">
                        {expPage}/{expTotalPages || 1}
                      </span>
                      <button
                        disabled={expPage >= expTotalPages}
                        onClick={() => setExpPage((p) => Math.min(expTotalPages, p + 1))}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-0.5"
                      >
                        Next <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT SHEET: INCOME */}
            <div className="glass-card overflow-hidden border-t-4 border-t-emerald-500">
              <div className="flex items-center justify-between px-4 py-3 bg-emerald-50/70 dark:bg-emerald-950/30 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Income Sheet</h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                    {incTotal}
                  </span>
                </div>
                <span className="font-black text-xs text-emerald-600 dark:text-emerald-400">
                  +{currencySymbol}{incomeSummary.totalIncomeAmount}
                </span>
              </div>

              {shopIncomes.length === 0 ? (
                <div className="text-center py-12 px-4 text-slate-500 text-xs">
                  No manual income recorded yet. Click &quot;+ Add Income&quot; at the top right to add one.
                </div>
              ) : (
                <div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3">Date &amp; Ref</th>
                          <th className="py-2.5 px-3">Source / Details</th>
                          <th className="py-2.5 px-3">Method</th>
                          <th className="py-2.5 px-3 text-right">Amount</th>
                          <th className="py-2.5 px-3 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                        {shopIncomes.map((inc) => (
                          <tr key={inc._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-3 whitespace-nowrap">
                              <p className="font-mono font-bold text-[11px] text-slate-900 dark:text-white">{inc.refNumber}</p>
                              <p className="text-[10px] text-slate-400">
                                {new Date(inc.incomeDate).toLocaleDateString('en-GB')}
                              </p>
                            </td>

                            <td className="py-3 px-3">
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] inline-flex items-center gap-1 w-fit">
                                <Tag className="w-3 h-3 text-emerald-500" />
                                <span>{inc.source}</span>
                              </span>
                              {(inc.receivedFrom || inc.notes) && (
                                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mt-0.5">
                                  {inc.receivedFrom ? `From: ${inc.receivedFrom}` : ''}
                                  {inc.receivedFrom && inc.notes ? ' · ' : ''}
                                  {inc.notes || ''}
                                </p>
                              )}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[10px]">
                                {inc.paymentMethod}
                              </span>
                            </td>

                            <td className="py-3 px-3 text-right font-black text-emerald-600 dark:text-emerald-400 text-xs whitespace-nowrap">
                              +{currencySymbol}{inc.amount}
                            </td>

                            <td className="py-3 px-3 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  onClick={() => handleOpenEditIncome(inc)}
                                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                                  title="Edit Income"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setDeleteIncomeId(inc._id)}
                                  className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500"
                                  title="Delete Income"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* INCOME PAGINATION CONTROLS BAR */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <select
                        value={incLimit}
                        onChange={(e) => {
                          setIncLimit(Number(e.target.value));
                          setIncPage(1);
                        }}
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 outline-none font-bold"
                      >
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                      </select>
                      <span className="text-slate-500 font-medium">
                        {Math.min(incTotal, (incPage - 1) * incLimit + 1)}-{Math.min(incTotal, incPage * incLimit)} of {incTotal}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        disabled={incPage <= 1}
                        onClick={() => setIncPage((p) => Math.max(1, p - 1))}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-0.5"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Prev
                      </button>
                      <span className="px-1.5 font-bold text-slate-700 dark:text-slate-300">
                        {incPage}/{incTotalPages || 1}
                      </span>
                      <button
                        disabled={incPage >= incTotalPages}
                        onClick={() => setIncPage((p) => Math.min(incTotalPages, p + 1))}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-0.5"
                      >
                        Next <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-SECTION 3: STAFF SALARY & ADVANCE ACCOUNTS LEDGER */}
      {/* ========================================================================= */}
      {activeTab === 'salary' && (() => {
        const salaryExpensesList = allExpensesForSalary.filter((e) => {
          const cat = (e.category || '').toLowerCase();
          const desc = (e.description || '').toLowerCase();
          const notes = (e.notes || '').toLowerCase();
          const paidTo = (e.paidTo || '').toLowerCase();

          const isSalaryRelated =
            cat.includes('salary') ||
            cat.includes('salaries') ||
            cat.includes('advance') ||
            cat.includes('wage') ||
            cat.includes('labour') ||
            desc.includes('salary') ||
            desc.includes('advance') ||
            desc.includes('wage') ||
            notes.includes('salary') ||
            notes.includes('advance');

          if (!isSalaryRelated) return false;

          if (salaryTypeFilter === 'Staff Salary' && !(cat.includes('salary') || cat.includes('salaries') || cat.includes('wage') || desc.includes('salary') || desc.includes('wage') || notes.includes('salary'))) return false;
          if (salaryTypeFilter === 'Staff Advance' && !(cat.includes('advance') || desc.includes('advance') || notes.includes('advance'))) return false;

          if (salaryStaffFilter !== 'All' && e.paidTo !== salaryStaffFilter) return false;

          if (salarySearch) {
            const q = salarySearch.toLowerCase();
            const matchName = paidTo.includes(q);
            const matchDesc = desc.includes(q);
            const matchNotes = notes.includes(q);
            const matchCat = cat.includes(q);
            if (!matchName && !matchDesc && !matchNotes && !matchCat) return false;
          }

          return true;
        });

        const totalSalaryPaid = allExpensesForSalary
          .filter((e) => {
            const c = (e.category || '').toLowerCase();
            const d = (e.description || '').toLowerCase();
            return (
              (c.includes('salary') || c === 'salaries' || c.includes('wage') || d.includes('salary') || d.includes('wage')) &&
              !c.includes('advance') &&
              !d.includes('advance')
            );
          })
          .reduce((sum, e) => sum + Number(e.amount || 0), 0);

        const totalAdvancesGiven = allExpensesForSalary
          .filter((e) => {
            const c = (e.category || '').toLowerCase();
            const d = (e.description || '').toLowerCase();
            const n = (e.notes || '').toLowerCase();
            return c.includes('advance') || d.includes('advance') || n.includes('advance');
          })
          .reduce((sum, e) => sum + Number(e.amount || 0), 0);

        const totalStaffOutflow = totalSalaryPaid + totalAdvancesGiven;

        const totalSalaryCount = salaryExpensesList.length;
        const totalSalaryPages = Math.ceil(totalSalaryCount / salaryLimit) || 1;
        const paginatedSalaryList = salaryExpensesList.slice(
          (salaryPage - 1) * salaryLimit,
          salaryPage * salaryLimit
        );

        return (
          <div className="space-y-6">
            {/* Salary Accounts KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="glass-card p-4 border-l-4 border-l-emerald-500 relative overflow-hidden">
                <span className="text-xs font-bold text-slate-500">Total Staff Salary Paid</span>
                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-2">
                  {currencySymbol}{totalSalaryPaid}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Net monthly salary payouts disbursed</p>
              </div>

              <div className="glass-card p-4 border-l-4 border-l-amber-500 relative overflow-hidden">
                <span className="text-xs font-bold text-slate-500">Total Salary Advances Given</span>
                <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-2">
                  {currencySymbol}{totalAdvancesGiven}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Salary advances disbursed to staff</p>
              </div>

              <div className="glass-card p-4 border-l-4 border-l-brand-500 relative overflow-hidden">
                <span className="text-xs font-bold text-slate-500">Total Staff Net Outflow</span>
                <p className="text-2xl font-black text-brand-600 dark:text-brand-400 mt-2">
                  {currencySymbol}{totalStaffOutflow}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Combined Salaries + Advances</p>
              </div>
            </div>

            {/* Salary & Advance Filter & Action Bar */}
            <div className="glass-card p-4 space-y-3">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by staff name, pay period or notes..."
                    value={salarySearch}
                    onChange={(e) => {
                      setSalarySearch(e.target.value);
                      setSalaryPage(1);
                    }}
                    className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500 font-medium"
                  />
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                  {/* Account Type Filter */}
                  <select
                    value={salaryTypeFilter}
                    onChange={(e) => {
                      setSalaryTypeFilter(e.target.value as any);
                      setSalaryPage(1);
                    }}
                    className="px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 outline-none"
                  >
                    <option value="All">All Record Types</option>
                    <option value="Staff Salary">🟢 Staff Salary Payouts</option>
                    <option value="Staff Advance">🟡 Staff Advance Payments</option>
                  </select>

                  {/* Staff Member Filter */}
                  <select
                    value={salaryStaffFilter}
                    onChange={(e) => {
                      setSalaryStaffFilter(e.target.value);
                      setSalaryPage(1);
                    }}
                    className="px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 outline-none"
                  >
                    <option value="All">All Staff Members</option>
                    {staffList.map((st) => (
                      <option key={st._id} value={st.name}>
                        {st.name} ({st.role || 'Staff'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Salary & Advance Transactions Register Table */}
            <div className="glass-card p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-600" /> Salary & Advance Accounts Register ({salaryExpensesList.length} Records)
                </h3>

                <button
                  onClick={() => handleOpenAddSalaryExpense('Staff Salary')}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center gap-1 shadow-xs transition-all"
                >
                  <Plus className="w-3.5 h-3.5" /> Log Payout / Advance
                </button>
              </div>

              {salaryExpensesList.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <Users className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="text-xs text-slate-500 font-bold">No staff salary or advance records found.</p>
                  <button
                    onClick={() => handleOpenAddSalaryExpense('Staff Salary')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-extrabold text-xs inline-flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4" /> Log First Salary / Advance Record
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-extrabold uppercase tracking-wider bg-slate-50/50 dark:bg-slate-800/40">
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4">Staff Member</th>
                          <th className="py-3 px-4">Account Type</th>
                          <th className="py-3 px-4">Payment Mode</th>
                          <th className="py-3 px-4 text-right">Amount</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                        {paginatedSalaryList.map((exp) => {
                          const isAdvance = (exp.category || '').toLowerCase().includes('advance');
                          return (
                            <tr key={exp._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-all">
                              <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                {exp.expenseDate ? new Date(exp.expenseDate).toLocaleDateString('en-GB') : '-'}
                              </td>
                              <td className="py-3.5 px-4">
                                <p className="font-extrabold text-slate-900 dark:text-white">{exp.paidTo || exp.description || 'Staff'}</p>
                                {exp.notes && <p className="text-[10px] text-slate-400 mt-0.5">{exp.notes}</p>}
                              </td>
                              <td className="py-3.5 px-4">
                                {isAdvance ? (
                                  <span className="px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 font-extrabold text-[11px] inline-flex items-center gap-1">
                                    🟡 Staff Advance
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 font-extrabold text-[11px] inline-flex items-center gap-1">
                                    🟢 Staff Salary Payout
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 font-semibold text-slate-600 dark:text-slate-300">
                                {exp.paymentMethod || 'Cash'}
                              </td>
                              <td className="py-3.5 px-4 text-right font-black text-sm text-rose-600">
                                -{currencySymbol}{exp.amount}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    onClick={() => handleOpenEditExpense(exp)}
                                    className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-all"
                                    title="Edit Record"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => setDeleteExpenseId(exp._id)}
                                    className="p-1.5 rounded-lg bg-rose-50 text-rose-500 hover:bg-rose-100 transition-all"
                                    title="Delete Record"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* LIMIT & PAGINATION CONTROLS BAR */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 font-semibold">Rows per page:</span>
                      <select
                        value={salaryLimit}
                        onChange={(e) => {
                          setSalaryLimit(Number(e.target.value));
                          setSalaryPage(1);
                        }}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 outline-none font-bold"
                      >
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                      </select>
                      <span className="text-slate-500 font-medium ml-2">
                        Showing {totalSalaryCount === 0 ? 0 : (salaryPage - 1) * salaryLimit + 1} - {Math.min(totalSalaryCount, salaryPage * salaryLimit)} of {totalSalaryCount} records
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        disabled={salaryPage <= 1}
                        onClick={() => setSalaryPage((p) => Math.max(1, p - 1))}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-1"
                      >
                        <ChevronLeft className="w-4 h-4" /> Previous
                      </button>
                      <span className="px-2 font-bold text-slate-700 dark:text-slate-300">
                        Page {salaryPage} of {totalSalaryPages || 1}
                      </span>
                      <button
                        disabled={salaryPage >= totalSalaryPages}
                        onClick={() => setSalaryPage((p) => Math.min(totalSalaryPages, p + 1))}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-1"
                      >
                        Next <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ADD / EDIT SHOP EXPENSE MODAL WITH CUSTOM CATEGORY OPTION */}
      {showExpModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                {editingExpense
                  ? 'Edit Expense / Salary Record'
                  : activeTab === 'salary'
                  ? 'Record Staff Salary / Advance Payment'
                  : 'Record Shop Expense'}
              </h3>
              <button onClick={() => setShowExpModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-3">
              {/* Category Options Bar */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Expense Category *
                </label>
                {(() => {
                  const isSalaryContext =
                    activeTab === 'salary' ||
                    expFormData.category.toLowerCase().includes('salary') ||
                    expFormData.category.toLowerCase().includes('advance');

                  const categoryChips = isSalaryContext
                    ? ['Staff Salary', 'Staff Advance']
                    : ['Shop Rent', 'Electricity Bill', 'Detergent & Solvents', 'Tea & Refreshments'];

                  return (
                    <>
                      <div className="flex gap-1.5 mb-1.5 overflow-x-auto pb-1">
                        {categoryChips.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() =>
                              setExpFormData({
                                ...expFormData,
                                category: cat,
                                description: expFormData.paidTo ? `${cat} - ${expFormData.paidTo}` : cat,
                              })
                            }
                            className={`px-2.5 py-1 rounded-xl text-[10px] font-bold shrink-0 transition-all ${
                              expFormData.category === cat
                                ? 'bg-brand-600 text-white shadow-xs'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>

                      <input
                        type="text"
                        required
                        value={expFormData.category}
                        onChange={(e) => setExpFormData({ ...expFormData, category: e.target.value })}
                        placeholder={
                          isSalaryContext
                            ? 'Enter category (e.g. Staff Salary, Staff Advance)'
                            : 'Enter category (e.g. Shop Rent, Electricity Bill)'
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500 font-bold"
                      />
                    </>
                  );
                })()}
              </div>

              {/* Staff Member Selection (for Salary/Advance or Paid To) */}
              {staffList.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Select Staff Member
                  </label>
                  <select
                    value={expFormData.paidTo}
                    onChange={(e) => {
                      const staffName = e.target.value;
                      setExpFormData({
                        ...expFormData,
                        paidTo: staffName,
                        description: expFormData.category ? `${expFormData.category} - ${staffName}` : staffName,
                      });
                    }}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none font-bold"
                  >
                    <option value="">-- Choose Staff Member --</option>
                    {staffList.map((st) => (
                      <option key={st._id} value={st.name}>
                        {st.name} ({st.role || 'Staff'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Amount ({currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={expFormData.amount}
                    onChange={(e) => setExpFormData({ ...expFormData, amount: e.target.value })}
                    placeholder="e.g. 1500"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={expFormData.paymentMethod}
                    onChange={(e) => setExpFormData({ ...expFormData, paymentMethod: e.target.value as any })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank / UPI">Bank / UPI</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Paid To / Staff Name
                </label>
                <input
                  type="text"
                  value={expFormData.paidTo}
                  onChange={(e) => setExpFormData({ ...expFormData, paidTo: e.target.value })}
                  placeholder="e.g. Ram (Ironing Master)"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Expense / Payment Date
                </label>
                <input
                  type="date"
                  value={expFormData.expenseDate}
                  onChange={(e) => setExpFormData({ ...expFormData, expenseDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowExpModal(false)}
                  className="flex-1 py-2 rounded-xl border text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingExpense}
                  className="flex-1 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isSavingExpense ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving Expense...</span>
                    </>
                  ) : (
                    <span>Save Expense</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT MANUAL INCOME MODAL */}
      {showIncomeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                {editingIncome ? 'Edit Income Record' : 'Add Income'}
              </h3>
              <button onClick={() => setShowIncomeModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveIncome} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Income Title / Source *
                </label>
                <div className="flex gap-1.5 mb-1.5 overflow-x-auto pb-1">
                  {['Walk-in Cash', 'Extra Service', 'Other Income'].map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setIncomeFormData({ ...incomeFormData, source: src })}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-bold shrink-0 transition-all ${
                        incomeFormData.source === src
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {src}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  value={incomeFormData.source}
                  onChange={(e) => setIncomeFormData({ ...incomeFormData, source: e.target.value })}
                  placeholder="e.g. Cash counter, Extra service, Scrap sale"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Amount ({currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={incomeFormData.amount}
                    onChange={(e) => setIncomeFormData({ ...incomeFormData, amount: e.target.value })}
                    placeholder="e.g. 500"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={incomeFormData.paymentMethod}
                    onChange={(e) => setIncomeFormData({ ...incomeFormData, paymentMethod: e.target.value as any })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank / UPI">Bank / UPI</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Received From
                  </label>
                  <input
                    type="text"
                    value={incomeFormData.receivedFrom}
                    onChange={(e) => setIncomeFormData({ ...incomeFormData, receivedFrom: e.target.value })}
                    placeholder="Optional name"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Income Date
                  </label>
                  <input
                    type="date"
                    value={incomeFormData.incomeDate}
                    onChange={(e) => setIncomeFormData({ ...incomeFormData, incomeDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={incomeFormData.notes}
                  onChange={(e) => setIncomeFormData({ ...incomeFormData, notes: e.target.value })}
                  placeholder="Optional remarks"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowIncomeModal(false)}
                  className="flex-1 py-2 rounded-xl border text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingIncome}
                  className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isSavingIncome ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving Income...</span>
                    </>
                  ) : (
                    <span>Save Income</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Expense Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deleteExpenseId}
        title="Delete Expense Record"
        message="Are you sure you want to delete this expense record?"
        confirmText="Delete Expense"
        variant="danger"
        onConfirm={confirmDeleteExpense}
        onCancel={() => setDeleteExpenseId(null)}
      />

      {/* Delete Income Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deleteIncomeId}
        title="Delete Income Record"
        message="Are you sure you want to delete this income record?"
        confirmText="Delete Income"
        variant="danger"
        onConfirm={confirmDeleteIncome}
        onCancel={() => setDeleteIncomeId(null)}
      />
    </div>
  );
};
