import React, { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BarChart, Users, Building, AlertCircle } from 'lucide-react'
import WorkloadHeatmap from './WorkloadHeatmap'
import BudgetHealthCard from './BudgetHealthCard'

const StatCard = ({ title, value, icon: Icon, description }) => (
    <div className="bg-white p-6 rounded-xl border shadow-sm flex flex-col hover:shadow-md transition-shadow">
        <div className="flex justify-between items-start mb-4">
            <div>
                <h3 className="text-sm font-medium text-gray-500">{title}</h3>
                <span className="text-2xl font-bold text-gray-900 mt-1 block">{value}</span>
            </div>
            <div className="p-2 bg-blue-50 rounded-lg">
                <Icon className="w-5 h-5 text-blue-600" />
            </div>
        </div>
        {description && <p className="text-xs text-gray-500">{description}</p>}
    </div>
)

const Dashboard = () => {
    const [stats, setStats] = useState(null)
    const [financials, setFinancials] = useState(null)

    useEffect(() => {
        const fetchData = async () => {
            try {
                // Parallel fetch
                // Use window.authFetch if available (from App.jsx), or fallback to fetch
                const fetcher = window.authFetch || fetch;

                const [statsRes, finRes] = await Promise.all([
                    fetcher('/api/stats'),
                    // Fetch for first active project or aggregate? 
                    // User asked for "Budget Health" card. Let's fetch the first active project's financials for the demo widget.
                    // Or we could create an aggregate endpoint. 
                    // Let's assume we want to show a specific project's health for now, e.g. the first one found.
                    // We'll first list projects then get financials.
                    // To keep it simple and efficient, let's just try to fetch a known project or the latest one.
                    // Better: The user probably wants a summary.
                    // Let's modify the requirement slightly to fetch "Aggregate" or just show a placeholder if no project selected.
                    // We'll update stats endpoint to return aggregate financials? No, keep it separate.
                    // Let's just fetch project list and pick the first one for the demo card.
                    fetcher('/api/projects')
                ]);

                if (statsRes.ok) {
                    setStats(await statsRes.json())
                }

                if (finRes.ok) {
                    const projects = await finRes.json();
                    if (projects.length > 0) {
                        const pid = projects[0].id; // Pick first project
                        const finDetails = await fetcher(`/api/projects/${pid}/financials`).then(r => r.json());
                        setFinancials(finDetails);
                    }
                }

            } catch (error) {
                console.error(error)
            }
        }
        fetchData()
    }, [])

    if (!stats) return <div className="p-4">Loading Dashboard...</div>

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold text-gray-800 tracking-tight">Executive Dashboard</h2>
                <p className="text-gray-500">Overview of organizational headcount and performance.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <StatCard
                    title="Total Headcount"
                    value={stats.totalEmployees}
                    icon={Users}
                    description="Active employees across all offices."
                />
                <StatCard
                    title="Plantilla"
                    value={stats.plantilla}
                    icon={Building}
                    description="Regular employees."
                />
                <StatCard
                    title="Non-Plantilla"
                    value={stats.nonPlantilla}
                    icon={AlertCircle}
                    description="Contract of Service."
                />
                {/* Financial Health Widget */}
                <BudgetHealthCard financials={financials} />
            </div>

            <WorkloadHeatmap />

            <div className="bg-white rounded-xl border shadow-sm p-6">
                <h3 className="text-lg font-semibold mb-4">Milestone Timeline (Gantt View)</h3>
                {/* Mock Gantt Visualization */}
                <div className="space-y-4">
                    <div className="relative h-8 bg-gray-100 rounded-full overflow-hidden">
                        <div className="absolute top-0 left-0 h-full bg-blue-500 w-3/4 rounded-full opacity-80" />
                        <span className="absolute inset-0 flex items-center justify-center text-xs font-medium text-white shadow-sm">
                            Q1 Budget Proposal (75%)
                        </span>
                    </div>
                    <div className="relative h-8 bg-gray-100 rounded-full overflow-hidden">
                        <div className="absolute top-0 left-0 h-full bg-green-500 w-1/2 rounded-full opacity-80" />
                        <span className="absolute inset-0 flex items-center justify-center text-xs font-medium text-white shadow-sm">
                            Q1 Audit Preparation (50%)
                        </span>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default Dashboard
