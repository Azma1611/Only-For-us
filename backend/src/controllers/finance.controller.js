import prisma from '../database/connection.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { emitToCouple } from '../socket/socket.js';

/* ===================================================================
   SUMMARY & DASHBOARD
   =================================================================== */
export const getFinanceSummary = async (req, res, next) => {
  try {
    const relationshipId = req.user.relationshipId;
    if (!relationshipId) return sendError(res, 'Relationship not found.', 400);

    const rel = await prisma.relationship.findUnique({
      where: { id: relationshipId }
    });

    if (!rel) return sendError(res, 'Relationship not found.', 404);

    // Get current month boundaries
    const date = new Date();
    const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59);

    // Month stats
    const expenses = await prisma.expense.findMany({
      where: {
        relationshipId,
        date: { gte: firstDay, lte: lastDay }
      }
    });

    const incomes = await prisma.income.findMany({
      where: {
        relationshipId,
        date: { gte: firstDay, lte: lastDay }
      }
    });

    const totalIncome = incomes.reduce((acc, val) => acc + val.amount, 0);
    const totalExpense = expenses.reduce((acc, val) => acc + val.amount, 0);
    const savings = totalIncome - totalExpense;

    // All-time shared expenses for Settlement logic
    const allSharedExpenses = await prisma.expense.findMany({
      where: { relationshipId, shared: true }
    });
    
    let p1Total = 0;
    let p2Total = 0;

    for (const exp of allSharedExpenses) {
      if (exp.paidById === rel.partnerOneId) p1Total += exp.amount;
      else if (rel.partnerTwoId && exp.paidById === rel.partnerTwoId) p2Total += exp.amount;
    }

    const allSettlements = await prisma.settlement.findMany({
      where: { relationshipId, status: 'completed' }
    });
    
    let p1Settled = 0;
    let p2Settled = 0;

    for (const s of allSettlements) {
      if (s.fromUserId === rel.partnerOneId) p1Settled += s.amount;
      else if (rel.partnerTwoId && s.fromUserId === rel.partnerTwoId) p2Settled += s.amount;
    }

    const totalShared = p1Total + p2Total;
    const halfShare = totalShared / 2;
    // p1Owes = halfShare - (what p1 paid + what p1 settled/sent) + what p2 settled/sent to p1
    const p1Balance = (p1Total + p1Settled) - (halfShare + p2Settled);
    const p2Balance = (p2Total + p2Settled) - (halfShare + p1Settled);

    return sendSuccess(res, 'Finance summary fetched.', {
      monthly: { income: totalIncome, expense: totalExpense, savings },
      settlement: {
        partnerOneTotal: p1Total,
        partnerTwoTotal: p2Total,
        p1Balance,
        p2Balance
      }
    });
  } catch (error) { next(error); }
};

/* ===================================================================
   EXPENSES
   =================================================================== */
export const getExpenses = async (req, res, next) => {
  try {
    const expenses = await prisma.expense.findMany({
      where: { relationshipId: req.user.relationshipId },
      include: { paidBy: { select: { id: true, name: true, avatar: true } } },
      orderBy: { date: 'desc' }
    });
    return sendSuccess(res, 'Expenses fetched.', { expenses });
  } catch (error) { next(error); }
};

export const createExpense = async (req, res, next) => {
  try {
    const { amount, category, date, description, shared, splitPercentage, receiptImage, notes } = req.body;
    
    const expense = await prisma.expense.create({
      data: {
        relationshipId: req.user.relationshipId,
        paidById: req.user.id,
        amount: Number(amount),
        category,
        date: date ? new Date(date) : undefined,
        description,
        shared,
        splitPercentage: splitPercentage ? Number(splitPercentage) : undefined,
        receiptImage,
        notes
      },
      include: { paidBy: { select: { id: true, name: true, avatar: true } } }
    });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'expense', action: 'create', data: expense });
    return sendSuccess(res, 'Expense logged.', { expense }, 201);
  } catch (error) { next(error); }
};

export const updateExpense = async (req, res, next) => {
  try {
    let expense = await prisma.expense.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!expense) return sendError(res, 'Expense not found.', 404);

    const { amount, category, date, description, shared, splitPercentage, receiptImage, notes } = req.body;

    expense = await prisma.expense.update({
      where: { id: req.params.id },
      data: {
        amount: amount !== undefined ? Number(amount) : undefined,
        category,
        date: date ? new Date(date) : undefined,
        description,
        shared,
        splitPercentage: splitPercentage !== undefined ? Number(splitPercentage) : undefined,
        receiptImage,
        notes
      },
      include: { paidBy: { select: { id: true, name: true, avatar: true } } }
    });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'expense', action: 'update', data: expense });
    return sendSuccess(res, 'Expense updated.', { expense });
  } catch (error) { next(error); }
};

export const deleteExpense = async (req, res, next) => {
  try {
    const expense = await prisma.expense.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!expense) return sendError(res, 'Expense not found.', 404);

    await prisma.expense.delete({ where: { id: req.params.id } });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'expense', action: 'delete', data: { _id: req.params.id } });
    return sendSuccess(res, 'Expense deleted.');
  } catch (error) { next(error); }
};

/* ===================================================================
   INCOME
   =================================================================== */
export const getIncomes = async (req, res, next) => {
  try {
    const incomes = await prisma.income.findMany({
      where: { relationshipId: req.user.relationshipId },
      include: { addedBy: { select: { id: true, name: true, avatar: true } } },
      orderBy: { date: 'desc' }
    });
    return sendSuccess(res, 'Incomes fetched.', { incomes });
  } catch (error) { next(error); }
};

export const createIncome = async (req, res, next) => {
  try {
    const { amount, category, date, description, recurring, notes, attachments } = req.body;
    
    const income = await prisma.income.create({
      data: {
        relationshipId: req.user.relationshipId,
        addedById: req.user.id,
        amount: Number(amount),
        category,
        date: date ? new Date(date) : undefined,
        description,
        recurring,
        notes,
        attachments
      },
      include: { addedBy: { select: { id: true, name: true, avatar: true } } }
    });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'income', action: 'create', data: income });
    return sendSuccess(res, 'Income logged.', { income }, 201);
  } catch (error) { next(error); }
};

export const updateIncome = async (req, res, next) => {
  try {
    let income = await prisma.income.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!income) return sendError(res, 'Income not found.', 404);

    const { amount, category, date, description, recurring, notes, attachments } = req.body;

    income = await prisma.income.update({
      where: { id: req.params.id },
      data: {
        amount: amount !== undefined ? Number(amount) : undefined,
        category,
        date: date ? new Date(date) : undefined,
        description,
        recurring,
        notes,
        attachments
      },
      include: { addedBy: { select: { id: true, name: true, avatar: true } } }
    });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'income', action: 'update', data: income });
    return sendSuccess(res, 'Income updated.', { income });
  } catch (error) { next(error); }
};

export const deleteIncome = async (req, res, next) => {
  try {
    const income = await prisma.income.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!income) return sendError(res, 'Income not found.', 404);

    await prisma.income.delete({ where: { id: req.params.id } });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'income', action: 'delete', data: { _id: req.params.id } });
    return sendSuccess(res, 'Income deleted.');
  } catch (error) { next(error); }
};

/* ===================================================================
   BUDGETS
   =================================================================== */
export const getBudgets = async (req, res, next) => {
  try {
    const budgets = await prisma.budget.findMany({
      where: { relationshipId: req.user.relationshipId },
      orderBy: [
        { monthYear: 'desc' },
        { createdAt: 'desc' }
      ]
    });
    return sendSuccess(res, 'Budgets fetched.', { budgets });
  } catch (error) { next(error); }
};

export const createBudget = async (req, res, next) => {
  try {
    const { category, limitAmount, monthYear } = req.body;
    const budget = await prisma.budget.create({
      data: {
        relationshipId: req.user.relationshipId,
        category,
        limitAmount: Number(limitAmount),
        monthYear
      }
    });
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'budget', action: 'create', data: budget });
    return sendSuccess(res, 'Budget created.', { budget }, 201);
  } catch (error) { next(error); }
};

export const updateBudget = async (req, res, next) => {
  try {
    let budget = await prisma.budget.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!budget) return sendError(res, 'Budget not found.', 404);

    const { category, limitAmount, monthYear } = req.body;

    budget = await prisma.budget.update({
      where: { id: req.params.id },
      data: {
        category,
        limitAmount: limitAmount !== undefined ? Number(limitAmount) : undefined,
        monthYear
      }
    });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'budget', action: 'update', data: budget });
    return sendSuccess(res, 'Budget updated.', { budget });
  } catch (error) { next(error); }
};

export const deleteBudget = async (req, res, next) => {
  try {
    const budget = await prisma.budget.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!budget) return sendError(res, 'Budget not found.', 404);

    await prisma.budget.delete({ where: { id: req.params.id } });
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'budget', action: 'delete', data: { _id: req.params.id } });
    return sendSuccess(res, 'Budget deleted.');
  } catch (error) { next(error); }
};

/* ===================================================================
   SAVINGS GOALS
   =================================================================== */
export const getSavingsGoals = async (req, res, next) => {
  try {
    const goals = await prisma.savingsGoal.findMany({
      where: { relationshipId: req.user.relationshipId },
      orderBy: { createdAt: 'desc' }
    });
    return sendSuccess(res, 'Goals fetched.', { goals });
  } catch (error) { next(error); }
};

export const createSavingsGoal = async (req, res, next) => {
  try {
    const { title, targetAmount, currentAmount, deadline, priority, notes } = req.body;
    
    const goal = await prisma.savingsGoal.create({
      data: {
        relationshipId: req.user.relationshipId,
        title,
        targetAmount: Number(targetAmount),
        currentAmount: currentAmount !== undefined ? Number(currentAmount) : 0,
        deadline: deadline ? new Date(deadline) : null,
        priority,
        notes
      }
    });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'goal', action: 'create', data: goal });
    return sendSuccess(res, 'Goal created.', { goal }, 201);
  } catch (error) { next(error); }
};

export const updateSavingsGoal = async (req, res, next) => {
  try {
    let goal = await prisma.savingsGoal.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!goal) return sendError(res, 'Goal not found.', 404);

    const { title, targetAmount, currentAmount, deadline, priority, notes } = req.body;

    goal = await prisma.savingsGoal.update({
      where: { id: req.params.id },
      data: {
        title,
        targetAmount: targetAmount !== undefined ? Number(targetAmount) : undefined,
        currentAmount: currentAmount !== undefined ? Number(currentAmount) : undefined,
        deadline: deadline !== undefined ? (deadline ? new Date(deadline) : null) : undefined,
        priority,
        notes
      }
    });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'goal', action: 'update', data: goal });
    return sendSuccess(res, 'Goal updated.', { goal });
  } catch (error) { next(error); }
};

export const deleteSavingsGoal = async (req, res, next) => {
  try {
    const goal = await prisma.savingsGoal.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!goal) return sendError(res, 'Goal not found.', 404);

    await prisma.savingsGoal.delete({ where: { id: req.params.id } });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'goal', action: 'delete', data: { _id: req.params.id } });
    return sendSuccess(res, 'Goal deleted.');
  } catch (error) { next(error); }
};

/* ===================================================================
   BILLS
   =================================================================== */
export const getBills = async (req, res, next) => {
  try {
    const bills = await prisma.bill.findMany({
      where: { relationshipId: req.user.relationshipId },
      orderBy: { dueDate: 'asc' }
    });
    return sendSuccess(res, 'Bills fetched.', { bills });
  } catch (error) { next(error); }
};

export const createBill = async (req, res, next) => {
  try {
    const { title, amount, dueDate, paid, recurring, reminder } = req.body;
    
    const bill = await prisma.bill.create({
      data: {
        relationshipId: req.user.relationshipId,
        title,
        amount: Number(amount),
        dueDate: new Date(dueDate),
        paid,
        recurring,
        reminder
      }
    });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'bill', action: 'create', data: bill });
    return sendSuccess(res, 'Bill created.', { bill }, 201);
  } catch (error) { next(error); }
};

export const updateBill = async (req, res, next) => {
  try {
    let bill = await prisma.bill.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!bill) return sendError(res, 'Bill not found.', 404);

    const { title, amount, dueDate, paid, recurring, reminder } = req.body;

    bill = await prisma.bill.update({
      where: { id: req.params.id },
      data: {
        title,
        amount: amount !== undefined ? Number(amount) : undefined,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        paid,
        recurring,
        reminder
      }
    });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'bill', action: 'update', data: bill });
    return sendSuccess(res, 'Bill updated.', { bill });
  } catch (error) { next(error); }
};

export const deleteBill = async (req, res, next) => {
  try {
    const bill = await prisma.bill.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!bill) return sendError(res, 'Bill not found.', 404);

    await prisma.bill.delete({ where: { id: req.params.id } });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'bill', action: 'delete', data: { _id: req.params.id } });
    return sendSuccess(res, 'Bill deleted.');
  } catch (error) { next(error); }
};

/* ===================================================================
   SUBSCRIPTIONS
   =================================================================== */
export const getSubscriptions = async (req, res, next) => {
  try {
    const subs = await prisma.subscription.findMany({
      where: { relationshipId: req.user.relationshipId },
      orderBy: { renewalDate: 'asc' }
    });
    return sendSuccess(res, 'Subscriptions fetched.', { subs });
  } catch (error) { next(error); }
};

export const createSubscription = async (req, res, next) => {
  try {
    const { service, monthlyCost, renewalDate, category, reminder } = req.body;
    
    const sub = await prisma.subscription.create({
      data: {
        relationshipId: req.user.relationshipId,
        service,
        monthlyCost: Number(monthlyCost),
        renewalDate: new Date(renewalDate),
        category,
        reminder
      }
    });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'subscription', action: 'create', data: sub });
    return sendSuccess(res, 'Subscription created.', { sub }, 201);
  } catch (error) { next(error); }
};

export const updateSubscription = async (req, res, next) => {
  try {
    let sub = await prisma.subscription.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!sub) return sendError(res, 'Subscription not found.', 404);

    const { service, monthlyCost, renewalDate, category, reminder } = req.body;

    sub = await prisma.subscription.update({
      where: { id: req.params.id },
      data: {
        service,
        monthlyCost: monthlyCost !== undefined ? Number(monthlyCost) : undefined,
        renewalDate: renewalDate ? new Date(renewalDate) : undefined,
        category,
        reminder
      }
    });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'subscription', action: 'update', data: sub });
    return sendSuccess(res, 'Subscription updated.', { sub });
  } catch (error) { next(error); }
};

export const deleteSubscription = async (req, res, next) => {
  try {
    const sub = await prisma.subscription.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!sub) return sendError(res, 'Subscription not found.', 404);

    await prisma.subscription.delete({ where: { id: req.params.id } });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'subscription', action: 'delete', data: { _id: req.params.id } });
    return sendSuccess(res, 'Subscription deleted.');
  } catch (error) { next(error); }
};

/* ===================================================================
   SETTLEMENTS
   =================================================================== */
export const getSettlements = async (req, res, next) => {
  try {
    const settlements = await prisma.settlement.findMany({
      where: { relationshipId: req.user.relationshipId },
      include: {
        fromUser: { select: { id: true, name: true, avatar: true } },
        toUser: { select: { id: true, name: true, avatar: true } }
      },
      orderBy: { date: 'desc' }
    });
    return sendSuccess(res, 'Settlements fetched.', { settlements });
  } catch (error) { next(error); }
};

export const createSettlement = async (req, res, next) => {
  try {
    const { fromUserId, toUserId, amount, date, status, notes } = req.body;
    
    const settlement = await prisma.settlement.create({
      data: {
        relationshipId: req.user.relationshipId,
        fromUserId,
        toUserId,
        amount: Number(amount),
        date: date ? new Date(date) : undefined,
        status,
        notes
      },
      include: {
        fromUser: { select: { id: true, name: true, avatar: true } },
        toUser: { select: { id: true, name: true, avatar: true } }
      }
    });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'settlement', action: 'create', data: settlement });
    return sendSuccess(res, 'Settlement logged.', { settlement }, 201);
  } catch (error) { next(error); }
};

export const updateSettlement = async (req, res, next) => {
  try {
    let settlement = await prisma.settlement.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!settlement) return sendError(res, 'Settlement not found.', 404);

    const { fromUserId, toUserId, amount, date, status, notes } = req.body;

    settlement = await prisma.settlement.update({
      where: { id: req.params.id },
      data: {
        fromUserId,
        toUserId,
        amount: amount !== undefined ? Number(amount) : undefined,
        date: date ? new Date(date) : undefined,
        status,
        notes
      },
      include: {
        fromUser: { select: { id: true, name: true, avatar: true } },
        toUser: { select: { id: true, name: true, avatar: true } }
      }
    });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'settlement', action: 'update', data: settlement });
    return sendSuccess(res, 'Settlement updated.', { settlement });
  } catch (error) { next(error); }
};

export const deleteSettlement = async (req, res, next) => {
  try {
    const settlement = await prisma.settlement.findFirst({
      where: { id: req.params.id, relationshipId: req.user.relationshipId }
    });
    if (!settlement) return sendError(res, 'Settlement not found.', 404);

    await prisma.settlement.delete({ where: { id: req.params.id } });
    
    emitToCouple(req.user.relationshipId, 'finance_update', { type: 'settlement', action: 'delete', data: { _id: req.params.id } });
    return sendSuccess(res, 'Settlement deleted.');
  } catch (error) { next(error); }
};
