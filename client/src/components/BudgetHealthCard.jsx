import React from 'react';
import { TrendingUp, AlertTriangle, CheckCircle } from 'lucide-react';

const BudgetHealthCard = ({ financials }) => {
    // Default values if financials is null
    const { total_budget = 0, actual_cost = 0, burn_rate = 0, currency = 'PHP' } = financials || {};

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-PH', { style: 'currency', currency: currency }).format(amount);
    };

    const isCritical = burn_rate > 80;
    const isWarning = burn_rate > 50 && burn_rate <= 80;

    let progressColor = 'bg-green-500';
    if (isWarning) progressColor = 'bg-yellow-500';
    if (isCritical) progressColor = 'bg-red-500';

    return (
        <div className="bg-white p-6 rounded-xl border shadow-sm hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start mb-4">
                <div>
                    <h3 className="text-sm font-medium text-gray-500">Budget Health</h3>
                    <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-bold text-gray-900">{Math.round(burn_rate)}%</span>
                        <span className="text-xs text-gray-500">burned</span>
                    </div>
                </div>
                <div className={`p-2 rounded-lg ${isCritical ? 'bg-red-50' : 'bg-green-50'}`}>
                    {isCritical ? <AlertTriangle className="w-5 h-5 text-red-600" /> : <TrendingUp className="w-5 h-5 text-green-600" />}
                </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-gray-100 rounded-full h-2.5 mb-4 overflow-hidden">
                <div className={`h-2.5 rounded-full ${progressColor}`} style={{ width: `${Math.min(burn_rate, 100)}%` }}></div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                    <span className="text-gray-500 block">Actual Cost</span>
                    <span className="font-semibold text-gray-900">{formatCurrency(actual_cost)}</span>
                </div>
                <div className="text-right">
                    <span className="text-gray-500 block">Total Budget</span>
                    <span className="font-semibold text-gray-900">{formatCurrency(total_budget)}</span>
                </div>
            </div>

            {isCritical && (
                <div className="mt-4 flex items-center gap-2 p-2 bg-red-50 text-red-700 text-xs rounded border border-red-100">
                    <AlertTriangle className="w-3 h-3" />
                    <span>Warning: Budget burn rate exceeds 80%</span>
                </div>
            )}
        </div>
    );
};

export default BudgetHealthCard;
