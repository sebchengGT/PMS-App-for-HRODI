import React, { useState, useEffect } from 'react'
import { History, Save, Sparkles, AlertTriangle } from 'lucide-react'

const LogEntry = ({ user }) => {
    const [logs, setLogs] = useState([])
    const [selectedLogId, setSelectedLogId] = useState(null)
    const [formData, setFormData] = useState({
        accomplishments: '',
        bottlenecks: '',
        spillovers: '',
        catch_up_plan: '',
        milestones: []
    })
    const [loading, setLoading] = useState(false)
    const [version, setVersion] = useState(1)
    const [aiSummary, setAiSummary] = useState(null)

    // History Modal State
    const [showHistory, setShowHistory] = useState(false)
    const [historyData, setHistoryData] = useState([])

    useEffect(() => {
        fetchLogs()
    }, [])

    const fetchLogs = async () => {
        try {
            const res = await window.authFetch('/api/logs')
            const data = await res.json()
            if (Array.isArray(data)) {
                setLogs(data)
                if (data.length > 0) {
                    selectLog(data[0])
                }
            } else {
                console.error("Expected array but got:", data)
                setLogs([])
            }
        } catch (err) { console.error(err) }
    }

    const selectLog = (log) => {
        setSelectedLogId(log.id)
        setFormData({
            accomplishments: log.accomplishments || '',
            bottlenecks: log.bottlenecks || '',
            spillovers: log.spillovers || '',
            catch_up_plan: log.catch_up_plan || '',
            milestones: log.milestones || [] // Assuming JSONB returns array
        })
        setVersion(log.version)
        setAiSummary(null) // Reset AI summary
    }

    const handleSave = async () => {
        if (!selectedLogId) return
        setLoading(true)
        try {
            const res = await window.authFetch(`/api/logs/${selectedLogId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...formData,
                    current_version: version
                })
            })

            if (res.status === 409) {
                const errorData = await res.json()
                alert(`Conflict Detected! ${errorData.error}`)
                // Ideally we would fetch the latest version and show diff, here we just alert
                return
            }

            if (res.ok) {
                const updatedLog = await res.json()
                // Update local list
                setLogs(logs.map(l => l.id === updatedLog.id ? updatedLog : l))
                setVersion(updatedLog.version)
                alert('Saved successfully!')
            }
        } catch (err) {
            console.error(err)
            alert('Failed to save')
        } finally {
            setLoading(false)
        }
    }

    const handleGenerateSummary = async () => {
        try {
            const res = await window.authFetch('/api/ai-summary', {
                method: 'POST',
                body: JSON.stringify(formData)
            })
            const data = await res.json()
            setAiSummary(data.summary)
        } catch (err) { console.error(err) }
    }

    const fetchHistory = async () => {
        if (!selectedLogId) return
        try {
            const res = await window.authFetch(`/api/logs/${selectedLogId}/history`)
            const data = await res.json()
            setHistoryData(data)
            setShowHistory(true)
        } catch (err) { console.error(err) }
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-800 tracking-tight">Weekly Progress Log</h2>
                <div className="flex gap-2">
                    <button
                        onClick={fetchHistory}
                        className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-600 bg-white border rounded-md hover:bg-gray-50"
                    >
                        <History className="w-4 h-4" /> History
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {/* Sidebar List of Logs */}
                <div className="md:col-span-1 bg-white rounded-xl border shadow-sm p-4 h-[600px] overflow-y-auto">
                    <h3 className="font-semibold mb-4 text-sm text-gray-500 uppercase">Weeks</h3>
                    <div className="space-y-2">
                        {logs.map(log => (
                            <button
                                key={log.id}
                                onClick={() => selectLog(log)}
                                className={`w-full text-left p-3 rounded-lg text-sm transition-colors ${selectedLogId === log.id ? 'bg-blue-50 text-blue-700 font-medium' : 'hover:bg-gray-50'}`}
                            >
                                Week of {new Date(log.week_start_date).toLocaleDateString()}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Main Form */}
                <div className="md:col-span-3 space-y-4">
                    <div className="bg-white rounded-xl border shadow-sm p-6 space-y-6">
                        <div>
                            <label className="block text-sm font-medium mb-2 text-gray-700">Accomplishments</label>
                            <textarea
                                className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[120px]"
                                value={formData.accomplishments}
                                onChange={e => setFormData({ ...formData, accomplishments: e.target.value })}
                                placeholder="What did you achieve this week?"
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium mb-2 text-gray-700">Bottlenecks</label>
                                <textarea
                                    className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-red-500 outline-none min-h-[80px]"
                                    value={formData.bottlenecks}
                                    onChange={e => setFormData({ ...formData, bottlenecks: e.target.value })}
                                    placeholder="Any blockers?"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-2 text-gray-700">Spillovers</label>
                                <textarea
                                    className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-orange-500 outline-none min-h-[80px]"
                                    value={formData.spillovers}
                                    onChange={e => setFormData({ ...formData, spillovers: e.target.value })}
                                    placeholder="Items moved to next week?"
                                />
                            </div>
                        </div>

                        <div className="flex justify-between items-center pt-4 border-t">
                            <button
                                onClick={handleGenerateSummary}
                                className="flex items-center gap-2 text-purple-600 font-medium hover:text-purple-700"
                            >
                                <Sparkles className="w-4 h-4" /> Generate AI Summary
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={loading}
                                className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-medium disabled:opacity-50"
                            >
                                <Save className="w-4 h-4" /> {loading ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>

                        {aiSummary && (
                            <div className="bg-purple-50 p-4 rounded-lg border border-purple-100 mt-4 animate-in fade-in slide-in-from-top-2">
                                <h4 className="text-sm font-bold text-purple-800 mb-1 flex items-center gap-2">
                                    <Sparkles className="w-3 h-3" /> AI Insight
                                </h4>
                                <p className="text-sm text-purple-700 leading-relaxed">{aiSummary}</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* History Modal */}
            {showHistory && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
                        <div className="p-4 border-b flex justify-between items-center bg-gray-50">
                            <h3 className="font-bold text-lg">Version History</h3>
                            <button onClick={() => setShowHistory(false)} className="text-gray-500 hover:text-gray-700">&times;</button>
                        </div>
                        <div className="p-0 overflow-y-auto flex-1">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-gray-50 text-gray-500 uppercase font-medium">
                                    <tr>
                                        <th className="p-4">Date</th>
                                        <th className="p-4">Previous Content (Snapshot)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {historyData.map(h => (
                                        <tr key={h.id} className="hover:bg-gray-50">
                                            <td className="p-4 text-gray-500 whitespace-nowrap">
                                                {new Date(h.changed_at).toLocaleString()}
                                            </td>
                                            <td className="p-4">
                                                <pre className="text-xs bg-gray-100 p-2 rounded overflow-x-auto max-w-xl">
                                                    {JSON.stringify(h.previous_content, null, 2)}
                                                </pre>
                                            </td>
                                        </tr>
                                    ))}
                                    {historyData.length === 0 && (
                                        <tr>
                                            <td colSpan="2" className="p-8 text-center text-gray-500">No history available yet.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default LogEntry
