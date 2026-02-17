const mongoose = require('mongoose');

const ExpenseSchema = new mongoose.Schema({
    description: { type: String, required: true }, // e.g., "Dinner at Pondy"
    amount: { type: Number, required: true },      // e.g., 1200
    payer: { type: String, required: true },       // Who paid?
    splitWith: [String],                           // Names of friends involved
    perPerson: { type: Number }                    // The calculated share
}, { timestamps: true });

module.exports = mongoose.model('Expense', ExpenseSchema);