import { Request, Response } from 'express';
import ShopIncome from '../models/ShopIncome';

const generateIncomeRefNumber = async (): Promise<string> => {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const prefix = `INC-${dateStr}-`;

  const lastIncome = await ShopIncome.findOne({ refNumber: new RegExp(`^${prefix}`) })
    .sort({ refNumber: -1 })
    .exec();

  let nextNum = 1;
  if (lastIncome && lastIncome.refNumber) {
    const parts = lastIncome.refNumber.split('-');
    const lastSeq = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(lastSeq)) {
      nextNum = lastSeq + 1;
    }
  }

  return `${prefix}${nextNum.toString().padStart(4, '0')}`;
};

export const getShopIncomes = async (req: Request, res: Response) => {
  try {
    const { paymentMethod, search, dateFrom, dateTo, page = 1, limit = 20 } = req.query;

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit as string, 10) || 20);
    const skip = (pageNum - 1) * limitNum;

    const query: any = {};

    if (paymentMethod) query.paymentMethod = paymentMethod;

    if (search) {
      const searchRegex = new RegExp(search as string, 'i');
      query.$or = [
        { refNumber: searchRegex },
        { source: searchRegex },
        { receivedFrom: searchRegex },
        { notes: searchRegex },
      ];
    }

    if (dateFrom || dateTo) {
      query.incomeDate = {};
      if (dateFrom) query.incomeDate.$gte = new Date(dateFrom as string);
      if (dateTo) query.incomeDate.$lte = new Date(dateTo as string);
    }

    const [total, incomes, allMatching] = await Promise.all([
      ShopIncome.countDocuments(query),
      ShopIncome.find(query)
        .sort({ incomeDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      ShopIncome.find(query).lean(),
    ]);

    const totalIncomeAmount = allMatching.reduce((acc, item) => acc + (item.amount || 0), 0);
    const cashIncome = allMatching
      .filter((item) => item.paymentMethod === 'Cash')
      .reduce((acc, item) => acc + (item.amount || 0), 0);
    const bankIncome = allMatching
      .filter((item) => item.paymentMethod !== 'Cash')
      .reduce((acc, item) => acc + (item.amount || 0), 0);

    res.json({
      success: true,
      incomes,
      summary: {
        totalIncomeAmount,
        cashIncome,
        bankIncome,
      },
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createShopIncome = async (req: Request, res: Response) => {
  try {
    const { source, amount, paymentMethod, receivedFrom, incomeDate, notes } = req.body;

    const trimmedSource = typeof source === 'string' ? source.trim() : '';
    if (!trimmedSource || amount === undefined) {
      return res.status(400).json({ success: false, message: 'Income source/title and valid amount are required' });
    }

    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Amount must be greater than 0' });
    }

    const refNumber = await generateIncomeRefNumber();

    const income = new ShopIncome({
      refNumber,
      source: trimmedSource,
      amount: numAmount,
      paymentMethod: paymentMethod || 'Cash',
      receivedFrom: receivedFrom || '',
      incomeDate: incomeDate ? new Date(incomeDate) : new Date(),
      notes: notes || '',
    });

    await income.save();

    res.status(201).json({
      success: true,
      message: 'Shop income recorded successfully',
      income,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateShopIncome = async (req: Request, res: Response) => {
  try {
    const { source, amount, paymentMethod, receivedFrom, incomeDate, notes } = req.body;

    const income = await ShopIncome.findById(req.params.id);
    if (!income) {
      return res.status(404).json({ success: false, message: 'Income record not found' });
    }

    if (source !== undefined) {
      const trimmedSource = String(source).trim();
      if (!trimmedSource) {
        return res.status(400).json({ success: false, message: 'Income source/title cannot be empty' });
      }
      income.source = trimmedSource;
    }

    if (amount !== undefined) {
      const numAmount = Number(amount);
      if (isNaN(numAmount) || numAmount <= 0) {
        return res.status(400).json({ success: false, message: 'Amount must be greater than 0' });
      }
      income.amount = numAmount;
    }

    if (paymentMethod) income.paymentMethod = paymentMethod;
    if (receivedFrom !== undefined) income.receivedFrom = receivedFrom;
    if (incomeDate) income.incomeDate = new Date(incomeDate);
    if (notes !== undefined) income.notes = notes;

    await income.save();

    res.json({
      success: true,
      message: 'Income record updated successfully',
      income,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteShopIncome = async (req: Request, res: Response) => {
  try {
    const income = await ShopIncome.findById(req.params.id);
    if (!income) {
      return res.status(404).json({ success: false, message: 'Income record not found' });
    }

    await ShopIncome.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Income record deleted successfully',
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
