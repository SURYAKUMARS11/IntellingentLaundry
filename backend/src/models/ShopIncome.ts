import mongoose, { Schema, Document } from 'mongoose';

export interface IShopIncome extends Document {
  refNumber: string;
  incomeDate: Date;
  source: string;
  amount: number;
  paymentMethod: 'Cash' | 'Bank / UPI' | 'Card';
  receivedFrom?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ShopIncomeSchema: Schema = new Schema(
  {
    refNumber: { type: String, required: true },
    incomeDate: { type: Date, required: true, default: Date.now },
    source: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['Cash', 'Bank / UPI', 'Card'],
      default: 'Cash',
    },
    receivedFrom: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model<IShopIncome>('ShopIncome', ShopIncomeSchema);
