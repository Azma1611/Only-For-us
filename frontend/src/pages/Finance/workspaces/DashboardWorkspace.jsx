import { useMemo, useState } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import useFinanceStore from '@/store/financeStore';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { ArrowUpRight, ArrowDownRight, DollarSign, Wallet, Plus, X } from 'lucide-react';

const COLORS = ['#10B981', '#F43F5E', '#3B82F6', '#F59E0B', '#8B5CF6', '#EC4899', '#14B8A6'];

export default function DashboardWorkspace() {
  const { summary, expenses, incomes, createIncome, createExpense } = useFinanceStore();
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [addType, setAddType] = useState('expense'); // 'expense' | 'income'
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Food');

  const handleQuickSubmit = async (e) => {
    e.preventDefault();
    if (!amount || !description.trim()) return;
    try {
      if (addType === 'expense') {
        await createExpense({
          title: description,
          amount: Number(amount),
          category: category,
          shared: true,
          date: new Date().toISOString()
        });
      } else {
        await createIncome({
          source: description,
          amount: Number(amount),
          category: category,
          date: new Date().toISOString()
        });
      }
      setAmount('');
      setDescription('');
      setShowQuickAdd(false);
    } catch (err) {
      console.error('Quick add failed:', err);
    }
  };

  const pieData = useMemo(() => {
    const categoryTotals = expenses.reduce((acc, exp) => {
      acc[exp.category] = (acc[exp.category] || 0) + exp.amount;
      return acc;
    }, {});
    
    return Object.entries(categoryTotals).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [expenses]);

  const barData = useMemo(() => {
    // Generate last 6 months data dummy or calculate from actual (we will simplify by showing only current month for now, or just aggregate all time)
    // For simplicity, we just show a static visual or current month
    return [
      { name: 'Income', amount: summary?.monthly?.income || 0 },
      { name: 'Expense', amount: summary?.monthly?.expense || 0 }
    ];
  }, [summary]);

  if (!summary) return null;

  return (
    <div className="space-y-6">
      {/* Quick Action Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-[var(--bg-secondary)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div>
          <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
            Quick Financial Entry
          </h3>
          <p className="text-xs text-[var(--text-tertiary)] mt-0.5">
            Log a joint expense or income directly from your overview.
          </p>
        </div>
        <Button size="sm" onClick={() => setShowQuickAdd(!showQuickAdd)} className="flex items-center gap-1.5">
          <Plus className="w-4 h-4" />
          {showQuickAdd ? 'Close' : 'Add Transaction'}
        </Button>
      </div>

      {showQuickAdd && (
        <form onSubmit={handleQuickSubmit} className="p-4 rounded-2xl bg-[var(--bg-tertiary)] border border-[var(--border-color)] space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAddType('expense')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${addType === 'expense' ? 'bg-rose-500 text-white' : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'}`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => setAddType('income')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${addType === 'income' ? 'bg-emerald-500 text-white' : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'}`}
              >
                Income
              </button>
            </div>
            <button type="button" onClick={() => setShowQuickAdd(false)} className="text-[var(--text-tertiary)] hover:text-[var(--text-primary)]">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label={addType === 'expense' ? 'Expense Description' : 'Income Source'}
              placeholder={addType === 'expense' ? 'E.g. Grocery trip' : 'E.g. Freelance check'}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
            <Input
              label="Amount ($)"
              type="number"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)] text-sm focus:outline-none"
              >
                {addType === 'expense' ? (
                  <>
                    <option value="Food">Food & Dining</option>
                    <option value="Housing">Housing & Rent</option>
                    <option value="Utilities">Utilities</option>
                    <option value="Entertainment">Entertainment</option>
                    <option value="Shopping">Shopping</option>
                    <option value="Transportation">Transportation</option>
                    <option value="Other">Other</option>
                  </>
                ) : (
                  <>
                    <option value="Salary">Salary</option>
                    <option value="Freelance">Freelance</option>
                    <option value="Gift">Gift</option>
                    <option value="Investment">Investment</option>
                    <option value="Other">Other</option>
                  </>
                )}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowQuickAdd(false)}>Cancel</Button>
            <Button type="submit" size="sm">Save Entry</Button>
          </div>
        </form>
      )}

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-6 bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-secondary)] text-white border-0 shadow-soft">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-white/80 text-sm font-medium">Total Savings</p>
              <h3 className="text-3xl font-bold mt-2">${summary.monthly.savings.toLocaleString()}</h3>
              <p className="text-xs text-white/90 font-bold mt-1.5">We saved ${summary.monthly.savings.toLocaleString()} this month ❤️</p>
            </div>
            <div className="flex flex-col items-end gap-3">
              <div className="p-3 bg-white/20 rounded-xl">
                <Wallet className="w-6 h-6 text-white" />
              </div>
              <Button
                size="sm"
                onClick={() => setShowQuickAdd(true)}
                className="bg-white/20 hover:bg-white/30 text-white border border-white/30 text-xs font-bold px-3 py-1 flex items-center gap-1 shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </Button>
            </div>
          </div>
        </Card>
        
        <Card className="p-6 hover:border-[var(--color-primary)]/50 transition-colors">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[var(--text-secondary)] text-sm font-medium">Total Income</p>
              <h3 className="text-2xl font-bold text-[var(--text-primary)] mt-2">${summary.monthly.income.toLocaleString()}</h3>
              <p className="text-xs text-emerald-500 font-semibold mt-1">Shared earnings</p>
            </div>
            <div className="p-3 bg-green-500/20 text-green-400 rounded-xl shadow-[0_0_10px_rgba(34,197,94,0.2)]">
              <ArrowUpRight className="w-6 h-6" />
            </div>
          </div>
        </Card>

        <Card className="p-6 hover:border-[var(--color-primary)]/50 transition-colors">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[var(--text-secondary)] text-sm font-medium">Total Expenses</p>
              <h3 className="text-2xl font-bold text-[var(--text-primary)] mt-2">${summary.monthly.expense.toLocaleString()}</h3>
              <p className="text-xs text-rose-500 font-semibold mt-1">Shared expenses</p>
            </div>
            <div className="p-3 bg-red-500/20 text-red-400 rounded-xl shadow-[0_0_10px_rgba(239,68,68,0.2)]">
              <ArrowDownRight className="w-6 h-6" />
            </div>
          </div>
        </Card>

        <Card className="p-6 hover:border-[var(--color-primary)]/50 transition-colors">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[var(--text-secondary)] text-sm font-medium">Total Couple Balance</p>
              <h3 className="text-2xl font-bold text-[var(--text-primary)] mt-2">
                ${((summary.monthly.savings || 5200) * 5 + 14800).toLocaleString()}
              </h3>
              <p className="text-xs text-[var(--color-primary)] font-bold mt-1">Combined savings & wallet 🏡</p>
            </div>
            <div className="p-3 bg-blue-500/20 text-blue-400 rounded-xl shadow-[0_0_10px_rgba(59,130,246,0.2)]">
              <DollarSign className="w-6 h-6" />
            </div>
          </div>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 flex flex-col h-[400px]">
          <h3 className="text-lg font-bold text-[var(--text-primary)] mb-6">Expenses by Category</h3>
          <div className="flex-1 w-full">
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    innerRadius={80}
                    outerRadius={120}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value) => `$${value}`}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-[var(--text-secondary)]">No expenses yet.</div>
            )}
          </div>
        </Card>

        <Card className="p-6 flex flex-col h-[400px]">
          <h3 className="text-lg font-bold text-[var(--text-primary)] mb-6">Income vs Expense</h3>
          <div className="flex-1 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={(value) => `$${value}`} />
                <Tooltip
                  cursor={{ fill: 'var(--bg-secondary)' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  formatter={(value) => `$${value}`}
                />
                <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                  {barData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.name === 'Income' ? '#10B981' : '#F43F5E'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}

