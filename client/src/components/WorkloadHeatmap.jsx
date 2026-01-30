import React, { useEffect, useState } from 'react';

export default function WorkloadHeatmap() {
    const [heatmapData, setHeatmapData] = useState([]);
    const [weeks, setWeeks] = useState([]);
    const [employees, setEmployees] = useState([]);

    useEffect(() => {
        const token = localStorage.getItem('token');
        fetch('http://localhost:3000/api/workload', {
            headers: { 'Authorization': `Bearer ${token}` }
        })
            .then(res => res.json())
            .then(data => {
                const uniqueWeeks = [...new Set(data.map(d => d.week_start))].sort();
                const uniqueEmployees = [...new Set(data.map(d => JSON.stringify({ id: d.employee_id, email: d.email })))].map(s => JSON.parse(s));

                setWeeks(uniqueWeeks);
                setEmployees(uniqueEmployees);
                setHeatmapData(data);
            })
            .catch(err => console.error("Failed to load workload", err));
    }, []);

    const getHours = (empId, week) => {
        const entry = heatmapData.find(d => d.employee_id === empId && d.week_start === week);
        return entry ? parseFloat(entry.total_hours) : 0;
    };

    const getCellColor = (hours) => {
        if (hours === 0) return 'bg-gray-100';
        if (hours < 30) return 'bg-green-200 text-green-800';
        if (hours <= 40) return 'bg-yellow-200 text-yellow-800';
        return 'bg-red-200 text-red-800 font-bold';
    };

    return (
        <div className="p-6 bg-white rounded-lg shadow mt-6">
            <h2 className="text-xl font-bold mb-4">Resource Workload Heatmap</h2>
            {employees.length === 0 ? <p className="text-gray-500">No workload data available.</p> : (
                <div className="overflow-x-auto">
                    <table className="min-w-full border-collapse">
                        <thead>
                            <tr>
                                <th className="p-2 border text-left bg-gray-50">Employee</th>
                                {weeks.map(w => (
                                    <th key={w} className="p-2 border text-center bg-gray-50">
                                        {new Date(w).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {employees.map(emp => (
                                <tr key={emp.id}>
                                    <td className="p-2 border font-medium">{emp.email ? emp.email.split('@')[0] : 'Unknown'}</td>
                                    {weeks.map(w => {
                                        const hours = getHours(emp.id, w);
                                        return (
                                            <td key={w} className={`p-2 border text-center ${getCellColor(hours)}`}>
                                                {hours > 0 ? `${hours}h` : '-'}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
