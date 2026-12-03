import { Router } from 'express';
import {
  getExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
  getAccountsSummary,
} from '../controllers/expenseController';
import {
  getShopIncomes,
  createShopIncome,
  updateShopIncome,
  deleteShopIncome,
} from '../controllers/shopIncomeController';
import { authMiddleware } from '../middleware/auth';

const router = Router();

router.use(authMiddleware);

// Manual Shop Income routes (isolated from Order Accounts & Reports)
router.get('/incomes', getShopIncomes);
router.post('/incomes', createShopIncome);
router.put('/incomes/:id', updateShopIncome);
router.delete('/incomes/:id', deleteShopIncome);

// Accounts & Expenses routes
router.get('/summary', getAccountsSummary);
router.get('/', getExpenses);
router.post('/', createExpense);
router.put('/:id', updateExpense);
router.delete('/:id', deleteExpense);

export default router;
