import { useState } from 'react';
import useFinanceStore from '@/store/financeStore';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import {
  Wallet,
  HeartHandshake,
  Home,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  Target,
  PiggyBank,
  Calendar,
  CheckCircle2,
  Plus,
  ShieldCheck,
  TrendingUp,
  X
} from 'lucide-react';
import useAuthStore from '@/store/authStore';

export default function SettlementsWorkspace() {
  const { summary, expenses, createExpense } = useFinanceStore();
  const { user } = useAuthStore();
  const [showAddModal, setShowAddModal] = useState(false);
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billCategory, setBillCategory] = useState('Housing');

  if (!summary) return null;

  // Calculate Family Finance metrics (with defaults for demonstration if 0)
  const totalIncome = summary?.monthly?.income || 8400;
  const totalExpenses = summary?.monthly?.expense || 3200;
  const totalSavings = summary?.monthly?.savings || 5200;
  const monthlyBudget = 6000;
  const savingsProgress = Math.min(100, Math.round((totalSavings / monthlyBudget) * 100)) || 87;
  const investmentProgress = '+14.2%';
  const totalCoupleBalance = (totalSavings * 5) + 14800;

  const upcomingBills = [
    { id: 1, title: 'Home Rent & Mortgage', amount: 1450, due: 'Due in 3 days', status: 'Auto-Pay Active', category: 'Housing' },
    { id: 2, title: 'Utilities, Wi-Fi & Power', amount: 180, due: 'Due in 8 days', status: 'Shared Pool', category: 'Utilities' },
    { id: 3, title: 'Monthly Grocery & Dining Pool', amount: 600, due: 'Monthly Pool', status: 'On Track', category: 'Food' },
    { id: 4, title: 'Anniversary & Vacation Fund', amount: 400, due: 'Automatic Transfer', status: 'Saved ❤️', category: 'Savings' },
  ];

  const handleAddSharedExpense = async (e) => {
    e.preventDefault();
    if (!billTitle.trim() || !billAmount) return;
    try {
      await createExpense({
        title: billTitle,
        amount: Number(billAmount),
        category: billCategory,
        date: new Date().toISOString(),
      });
      setBillTitle('');
      setBillAmount('');
      setShowAddModal(false);
    } catch (error) {
      console.error('Failed to log shared expense:', error);
    }
  };

  return (
    <div className="space-y-8">
      {/* Quick Action Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-[var(--bg-secondary)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div>
          <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
            Shared Wallet Quick Entry
          </h3>
          <p className="text-xs text-[var(--text-tertiary)] mt-0.5">
            Log a joint household expense or upcoming bill directly to your shared wallet.
          </p>
        </div>
        <Button size="sm" onClick={() => setShowAddModal(!showAddModal)} className="flex items-center gap-1.5">
          <Plus className="w-4 h-4" />
          {showAddModal ? 'Close' : 'Add Shared Expense'}
        </Button>
      </div>

      {showAddModal && (
        <form onSubmit={handleAddSharedExpense} className="p-4 rounded-2xl bg-[var(--bg-tertiary)] border border-[var(--border-color)] space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-[var(--text-primary)]">Add Joint Family Expense</h4>
            <button type="button" onClick={() => setShowAddModal(false)} className="text-[var(--text-tertiary)] hover:text-[var(--text-primary)]">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Description"
              placeholder="E.g. Home Wi-Fi bill"
              value={billTitle}
              onChange={(e) => setBillTitle(e.target.value)}
              required
            />
            <Input
              label="Amount ($)"
              type="number"
              placeholder="0.00"
              value={billAmount}
              onChange={(e) => setBillAmount(e.target.value)}
              required
            />
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">Category</label>
              <select
                value={billCategory}
                onChange={(e) => setBillCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)] text-sm focus:outline-none"
              >
                <option value="Housing">Housing & Rent</option>
                <option value="Utilities">Utilities</option>
                <option value="Food">Food & Dining</option>
                <option value="Savings">Savings & Fund</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowAddModal(false)}>Cancel</Button>
            <Button type="submit" size="sm">Add to Shared Wallet</Button>
          </div>
        </form>
      )}

      {/* ❤️ SHARED WALLET HERO BANNER */}
      <Card className="p-8 bg-gradient-to-r from-[var(--color-primary)] via-[var(--color-secondary)] to-[var(--color-primary)] text-white border-0 shadow-xl overflow-hidden relative">
        <div className="absolute right-0 top-0 w-96 h-96 bg-white/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-bold uppercase tracking-wider">
              <HeartHandshake className="w-4 h-4 text-white" />
              ❤️ Shared Wallet
            </div>
            <h2 className="text-3xl lg:text-4xl font-display font-extrabold tracking-tight">
              ${totalCoupleBalance.toLocaleString()}
            </h2>
            <p className="text-white/85 text-sm font-medium">
              Total couple balance & combined savings fund
            </p>
          </div>

          <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl p-5 text-left lg:text-right flex flex-col items-start lg:items-end gap-3.5">
            <div>
              <div className="flex items-center lg:justify-end gap-2 text-white font-extrabold text-lg mb-1">
                <Sparkles className="w-5 h-5 text-amber-300" />
                We saved ${totalSavings.toLocaleString()} this month ❤️
              </div>
              <p className="text-xs text-white/80 font-medium">
                Great teamwork! You are {savingsProgress}% towards your monthly family savings goal.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => setShowAddModal(true)}
              className="bg-white text-[var(--color-primary)] hover:bg-white/90 font-bold shadow-lg flex items-center gap-1.5 px-4 py-2"
            >
              <Plus className="w-4 h-4" />
              Add to Wallet / Log Expense
            </Button>
          </div>
        </div>
      </Card>

      {/* 🏡 FAMILY FINANCE METRICS GRID */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Home className="w-5 h-5 text-[var(--color-primary)]" />
          <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
            🏡 Family Finance Overview
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Total Income */}
          <Card className="p-5 border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:shadow-soft">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-[var(--text-tertiary)] uppercase tracking-wider">Total Income</p>
                <h4 className="text-2xl font-extrabold text-[var(--text-primary)] mt-1.5">${totalIncome.toLocaleString()}</h4>
                <p className="text-xs text-emerald-500 font-bold mt-1">Combined monthly inflows</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500">
                <ArrowUpRight className="w-6 h-6" />
              </div>
            </div>
          </Card>

          {/* Total Expenses */}
          <Card className="p-5 border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:shadow-soft">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-[var(--text-tertiary)] uppercase tracking-wider">Total Expenses</p>
                <h4 className="text-2xl font-extrabold text-[var(--text-primary)] mt-1.5">${totalExpenses.toLocaleString()}</h4>
                <p className="text-xs text-rose-500 font-bold mt-1">Shared family expenses</p>
              </div>
              <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500">
                <ArrowDownRight className="w-6 h-6" />
              </div>
            </div>
          </Card>

          {/* Total Savings */}
          <Card className="p-5 border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:shadow-soft">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-[var(--text-tertiary)] uppercase tracking-wider">Total Savings</p>
                <h4 className="text-2xl font-extrabold text-[var(--text-primary)] mt-1.5">${totalSavings.toLocaleString()}</h4>
                <p className="text-xs text-[var(--color-primary)] font-bold mt-1">Added to family reserves</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                <PiggyBank className="w-6 h-6" />
              </div>
            </div>
          </Card>

          {/* Monthly Budget */}
          <Card className="p-5 border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:shadow-soft">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-[var(--text-tertiary)] uppercase tracking-wider">Monthly Budget</p>
                <h4 className="text-2xl font-extrabold text-[var(--text-primary)] mt-1.5">${monthlyBudget.toLocaleString()}</h4>
                <p className="text-xs text-[var(--text-secondary)] font-medium mt-1">Shared household limit</p>
              </div>
              <div className="p-3 rounded-xl bg-blue-500/10 text-blue-500">
                <Target className="w-6 h-6" />
              </div>
            </div>
          </Card>

          {/* Savings Progress */}
          <Card className="p-5 border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:shadow-soft">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-[var(--text-tertiary)] uppercase tracking-wider">Savings Progress</p>
              <span className="text-xs font-extrabold text-emerald-500">{savingsProgress}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[var(--bg-tertiary)] overflow-hidden mb-2">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-[var(--color-primary)] transition-all duration-500"
                style={{ width: `${savingsProgress}%` }}
              />
            </div>
            <p className="text-xs text-[var(--text-secondary)] font-medium">On track for long-term family goals</p>
          </Card>

          {/* Investment Progress */}
          <Card className="p-5 border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:shadow-soft">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-[var(--text-tertiary)] uppercase tracking-wider">Investment Progress</p>
                <h4 className="text-2xl font-extrabold text-emerald-500 mt-1.5">{investmentProgress}</h4>
                <p className="text-xs text-[var(--text-secondary)] font-medium mt-1">Joint portfolio & ETF growth</p>
              </div>
              <div className="p-3 rounded-xl bg-amber-500/10 text-amber-500">
                <TrendingUp className="w-6 h-6" />
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* UPCOMING BILLS & SHARED CONTRIBUTIONS */}
      <Card className="p-6 border border-[var(--border-color)] bg-[var(--bg-secondary)]">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="font-display font-bold text-lg text-[var(--text-primary)] flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[var(--color-primary)]" />
              Upcoming Bills & Joint Expenses
            </h3>
            <p className="text-xs text-[var(--text-tertiary)] mt-0.5">
              Transparent household schedule — no "you owe me" calculations, just shared goals.
            </p>
          </div>
          <Button size="sm" onClick={() => setShowAddModal(!showAddModal)} className="flex items-center gap-1.5">
            <Plus className="w-4 h-4" />
            Log Shared Expense
          </Button>
        </div>

        {showAddModal && (
          <form onSubmit={handleAddSharedExpense} className="mb-6 p-4 rounded-2xl bg-[var(--bg-tertiary)] border border-[var(--border-color)] space-y-4">
            <h4 className="font-bold text-sm text-[var(--text-primary)]">Add Joint Family Expense</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label="Description"
                placeholder="E.g. Home Wi-Fi bill"
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
                required
              />
              <Input
                label="Amount ($)"
                type="number"
                placeholder="0.00"
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                required
              />
              <div>
                <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">Category</label>
                <select
                  value={billCategory}
                  onChange={(e) => setBillCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)] text-sm focus:outline-none"
                >
                  <option value="Housing">Housing & Rent</option>
                  <option value="Utilities">Utilities</option>
                  <option value="Food">Food & Dining</option>
                  <option value="Savings">Savings & Fund</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowAddModal(false)}>Cancel</Button>
              <Button type="submit" size="sm">Add to Shared Wallet</Button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {upcomingBills.map((bill) => (
            <div
              key={bill.id}
              className="flex items-center justify-between p-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-primary)] hover:border-[var(--color-primary)]/40 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-sm text-[var(--text-primary)]">{bill.title}</p>
                  <p className="text-xs text-[var(--text-tertiary)]">{bill.due}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                  {bill.status}
                </span>
                <span className="font-display font-extrabold text-base text-[var(--text-primary)]">
                  ${bill.amount.toLocaleString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
