import React, { useState, useEffect } from 'react';
import { Plus, ChevronRight, ChevronDown, Save, AlertCircle } from 'lucide-react';

const WBSEditor = ({ projectId, activities = [], onUpdate }) => {
    // Flatten hierarchy for grid view but maintain indent level visually
    const [rows, setRows] = useState([]);

    useEffect(() => {
        // Transform ltree paths to indent levels
        if (activities) {
            const sorted = [...activities].sort((a, b) => a.path.localeCompare(b.path));
            const view = sorted.map(a => ({
                ...a,
                level: a.path ? a.path.split('.').length - 1 : 0
            }));
            setRows(view);
        }
    }, [activities]);

    const handleAdd = () => {
        // Add minimal row, saving will trigger backend create
        // Implementation detail: Simple UI for demo, just a button for new root task
        onUpdate({
            name: 'New Activity',
            projectId,
            start_date: new Date().toISOString().split('T')[0],
            due_date: new Date().toISOString().split('T')[0]
        });
    };

    return (
        <div className="border rounded-lg overflow-hidden bg-white shadow-sm">
            <div className="p-3 bg-gray-50 border-b flex justify-between items-center">
                <h3 className="font-semibold text-gray-700">Work Breakdown Structure</h3>
                <button onClick={handleAdd} className="flex items-center gap-1 text-sm bg-blue-100 text-blue-700 px-3 py-1 rounded hover:bg-blue-200">
                    <Plus className="w-4 h-4" /> Add Task
                </button>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead className="bg-gray-100 text-gray-600 uppercase text-xs">
                        <tr>
                            <th className="px-4 py-2 text-left w-1/3">Activity Name</th>
                            <th className="px-4 py-2 text-center">Start</th>
                            <th className="px-4 py-2 text-center">End</th>
                            <th className="px-4 py-2 text-right">Budget</th>
                            <th className="px-4 py-2 text-right">Est. Hours</th>
                            <th className="px-4 py-2 text-center">Assigned</th>
                            <th className="px-4 py-2 text-center">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {rows.length === 0 ? (
                            <tr><td colSpan="7" className="p-8 text-center text-gray-400">No activities defined yet.</td></tr>
                        ) : (
                            rows.map(row => (
                                <tr key={row.id} className="hover:bg-gray-50 group">
                                    <td className="px-4 py-2">
                                        <div style={{ paddingLeft: `${row.level * 20}px` }} className="flex items-center gap-2">
                                            <span className="text-gray-400 text-xs font-mono">{row.path?.replace(/_/g, '-')}</span>
                                            <input
                                                className="border-none bg-transparent hover:bg-white focus:bg-white focus:ring-1 focus:ring-blue-500 rounded px-1 w-full"
                                                defaultValue={row.name}
                                            // onBlur handler to save name edit
                                            />
                                        </div>
                                    </td>
                                    <td className="px-4 py-2 text-center text-gray-600">{row.start_date?.split('T')[0]}</td>
                                    <td className="px-4 py-2 text-center text-gray-600">{row.due_date?.split('T')[0]}</td>
                                    <td className="px-4 py-2 text-right font-mono">{row.estimated_cost}</td>
                                    <td className="px-4 py-2 text-right font-mono">{row.estimated_hours}</td>
                                    <td className="px-4 py-2 text-center">
                                        <div className="w-6 h-6 rounded-full bg-gray-200 border border-white mx-auto flex items-center justify-center text-xs">
                                            {/* Avatar placeholder */}
                                            ?
                                        </div>
                                    </td>
                                    <td className="px-4 py-2 text-center">
                                        <span className={`px-2 py-0.5 rounded-full text-xs ${row.status === 'Completed' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                                            }`}>{row.status}</span>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
            <div className="p-2 bg-yellow-50 text-yellow-800 text-xs flex items-center gap-2 border-t border-yellow-100">
                <AlertCircle className="w-3 h-3" />
                <span>Tip: Use <code>Tab</code> to indent tasks and create sub-items (Coming Soon).</span>
            </div>
        </div>
    );
};

export default WBSEditor;
