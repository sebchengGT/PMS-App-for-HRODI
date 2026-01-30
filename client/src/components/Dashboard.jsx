import React, { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card' // We will mock these if needed or just use divs
import { BarChart, Users, Building, AlertCircle } from 'lucide-react'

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

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const res = await fetch('/api/stats') // Public endpoint
                const data = await res.json()
                setStats(data)
            } catch (error) {
                console.error(error)
            }
        }
        fetchStats()
    }, [])

    if (!stats) return <div className="p-4">Loading Dashboard...</div>

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold text-gray-800 tracking-tight">Executive Dashboard</h2>
                <p className="text-gray-500">Overview of organizational headcount and performance.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatCard
                    title="Total Headcount"
                    value={stats.totalEmployees}
                    icon={Users}
                    description="Active employees across all offices."
                />
                <StatCard
                    title="Plantilla Personnel"
                    value={stats.plantilla}
                    icon={Building}
                    description="Regular employees."
                />
                <StatCard
                    title="Non-Plantilla"
                    value={stats.nonPlantilla}
                    icon={AlertCircle}
                    description="Contract of Service / Job Order."
                />
            </div>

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
                    <div className="relative h-8 bg-gray-100 rounded-full overflow-hidden">
                        <div className="absolute top-0 left-0 h-full bg-orange-400 w-1/4 rounded-full opacity-80" />
                        <span className="absolute inset-0 flex items-center justify-center text-xs font-medium text-white shadow-sm">
                            Procurement Plan (25%)
                        </span>
                    </div>
                    <div className="flex justify-between text-xs text-gray-400 mt-2 px-1">
                        <span>Jan</span>
                        <span>Feb</span>
                        <span>Mar</span>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default Dashboard
