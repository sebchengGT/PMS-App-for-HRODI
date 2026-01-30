import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Save, Plus, Trash2, ArrowLeft, Target, Wallet, Calendar, AlertTriangle, AlertCircle, FileText, CheckCircle2, List, Edit2, Check, X, Clock, History, Layout, PenTool, FileBox, Upload, CloudLightning } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import Modal from '@/components/ui/modal'
import { useSocket } from '../../App'

import GanttChart from '../GanttChart'
import WBSEditor from './WBSEditor'

const ProjectEntry = () => {
    const { id } = useParams()
    const navigate = useNavigate()
    const isNew = id === 'new'
    const socket = useSocket()

    const [project, setProject] = useState({
        name: '',
        description: '',
        status: 'Not Started',
    })

    const [viewMode, setViewMode] = useState(isNew ? 'update' : 'story') // 'story', 'update', 'gantt', 'assets'

    // Update Form State
    const [update, setUpdate] = useState({
        milestones: [],
        accomplishments: [],
        spillovers: [],
        catch_up_plan: [],
        bottlenecks: ''
    })

    // UI State for New Entries
    const [newMilestone, setNewMilestone] = useState({ name: '', description: '', date: '', physical_target: 100, physical_actual: 0, financial_target: 0, financial_actual: 0, remarks: '', mov: '' })
    const [newAccomplishment, setNewAccomplishment] = useState({ title: '', description: '', date: '', remarks: '', mov: '' })
    const [newSpillover, setNewSpillover] = useState({ title: '', description: '', initial_date: '', new_date: '', remarks: '' })
    const [newCatchUp, setNewCatchUp] = useState({ title: '', description: '', date: '', remarks: '' })

    const [loading, setLoading] = useState(false)
    const [updatesHistory, setUpdatesHistory] = useState([])
    const [tasks, setTasks] = useState([]) // Shared tasks state for WBS/Gantt

    const [assets, setAssets] = useState([])
    const [uploading, setUploading] = useState(false)

    // Initial Fetch
    useEffect(() => {
        if (!isNew) {
            fetchProject()
            fetchAssets()
            fetchTasks()
        }
    }, [id])

    // Socket Listener
    useEffect(() => {
        if (socket && !isNew) {
            socket.on('task_update', (data) => {
                // Determine if update is relevant to this project
                // For simplified "global broadcast", we just refetch
                fetchProject()
                fetchAssets() // Also refetch assets if generic update
                fetchTasks()
            });
            return () => socket.off('task_update');
        }
    }, [socket, id, isNew]);

    const fetchProject = async () => {
        try {
            const res = await window.authFetch(`/api/projects/${id}`)
            if (res.ok) {
                const data = await res.json()
                setProject(data)
                setUpdatesHistory(data.updates || [])
            }
        } catch (err) { console.error(err) }
    }

    const fetchTasks = async () => {
        try {
            const res = await window.authFetch(`/api/projects/${id}/activities`) // Use new activities endpoint (or tasks)
            if (res.ok) {
                const data = await res.json()
                setTasks(data)
            }
        } catch (err) { console.error(err) }
    }

    const fetchAssets = async () => {
        try {
            const res = await window.authFetch(`/api/projects/${id}/assets`)
            if (res.ok) {
                const data = await res.json()
                setAssets(data)
            }
        } catch (err) { console.error(err) }
    }

    const handleUploadAsset = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploading(true);
        // Mock upload logic (sending file metadata as requested in plan, prototype only)
        // In real app: FormData with file
        const payload = {
            name: file.name, // Using filename as asset name for simplicity
            originalName: file.name,
            path: `/uploads/${id}/${file.name}` // Mock path
        };

        try {
            const res = await window.authFetch(`/api/projects/${id}/assets`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                alert('Asset uploaded (versioned).');
                fetchAssets();
            } else {
                alert('Upload failed');
            }
        } catch (err) {
            console.error(err);
        } finally {
            setUploading(false);
        }
    }

    const handleCreateProject = async (e) => {
        e.preventDefault()
        setLoading(true)
        try {
            const res = await window.authFetch('/api/projects', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(project)
            })
            if (res.ok) {
                const data = await res.json()
                navigate(`/projects/${data.id}`)
            } else {
                const errorText = await res.text()
                alert(`Error ${res.status}: ${errorText}`)
            }
        } catch (err) { alert(`Failed to create project: ${err.message}`) }
        finally { setLoading(false) }
    }

    const handlePostUpdate = async () => {
        setLoading(true)
        try {
            const res = await window.authFetch(`/api/projects/${id}/updates`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(update)
            })
            if (res.ok) {
                alert('Update posted successfully!')
                fetchProject()
                setViewMode('story') // Switch back to story view to see the new update
                // Clear form
                setUpdate({
                    milestones: [],
                    accomplishments: [],
                    spillovers: [],
                    catch_up_plan: [],
                    bottlenecks: ''
                })
            } else {
                const errorText = await res.text()
                alert(`Error ${res.status}: ${errorText}`)
            }
        } catch (err) { alert(`Failed to post update: ${err.message}`) }
        finally { setLoading(false) }
    }

    // --- Helper Functions ---

    const addItem = (listKey, item, setter, defaultItem) => {
        if (!item.title && !item.name) {
            alert('Title/Name is required.')
            return
        }
        setUpdate({ ...update, [listKey]: [...update[listKey], item] })
        setter(defaultItem)
    }

    const removeItem = (listKey, index) => {
        const newList = [...update[listKey]]
        newList.splice(index, 1)
        setUpdate({ ...update, [listKey]: newList })
    }

    if (isNew) {
        return (
            <div className="max-w-2xl mx-auto space-y-6">
                <button onClick={() => navigate('/projects')} className="text-gray-500 flex items-center gap-1 text-sm hover:text-gray-900 mb-4">
                    <ArrowLeft className="w-4 h-4" /> Back to Dashboard
                </button>
                <Card>
                    <CardHeader>
                        <CardTitle>Create New Project</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleCreateProject} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Project Name</label>
                                <input className="w-full p-2 border rounded" value={project.name} onChange={e => setProject({ ...project, name: e.target.value })} required />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Description</label>
                                <textarea className="w-full p-2 border rounded" rows="3" value={project.description} onChange={e => setProject({ ...project, description: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Initial Status</label>
                                <select className="w-full p-2 border rounded" value={project.status} onChange={e => setProject({ ...project, status: e.target.value })}>
                                    <option>Not Started</option>
                                    <option>On Track</option>
                                    <option>Delayed</option>
                                    <option>Critical</option>
                                </select>
                            </div>
                            <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 font-medium">
                                {loading ? 'Creating...' : 'Create Project'}
                            </button>
                        </form>
                    </CardContent>
                </Card>
            </div>
        )
    }

    return (
        <div className="space-y-6 pb-20">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
                <div className="flex items-center gap-4">
                    <button onClick={() => navigate('/projects')} className="text-gray-500 hover:text-gray-900">
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900">{project.name}</h2>
                        <span className="text-sm text-gray-500">{project.description}</span>
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <StatusBadge status={project.status} />
                    <div className="bg-gray-100 p-1 rounded-lg flex text-sm">
                        <button
                            onClick={() => setViewMode('story')}
                            className={`px-4 py-1.5 rounded-md font-medium transition-all ${viewMode === 'story' ? 'bg-white shadow text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}
                        >
                            Project Story
                        </button>
                        <button
                            onClick={() => setViewMode('gantt')}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${viewMode === 'gantt' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
                                }`}
                        >
                            <div className="flex items-center gap-2">
                                <Layout className="w-4 h-4" />
                                <span>Gantt</span>
                            </div>
                        </button>
                        <button
                            onClick={() => setViewMode('assets')}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${viewMode === 'assets' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
                                }`}
                        >
                            <div className="flex items-center gap-2">
                                <FileBox className="w-4 h-4" />
                                <span>Assets</span>
                            </div>
                        </button>
                        <button
                            onClick={() => setViewMode('update')}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${viewMode === 'update' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
                                }`}
                        >
                            <div className="flex items-center gap-2">
                                <PenTool className="w-4 h-4" />
                                <span>Update</span>
                            </div>
                        </button>
                    </div>
                </div>
            </div>

            {viewMode === 'gantt' && <GanttChart projectId={id} />}

            {viewMode === 'story' && <ProjectStory updates={updatesHistory} />}

            {viewMode === 'update' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animation-fade-in">
                    {/* Main Input Column */}
                    <div className="lg:col-span-2 space-y-8">

                        {/* 1. ACCOMPLISHMENTS */}
                        <Section
                            title="Accomplishments"
                            icon={<CheckCircle2 className="w-5 h-5" />}
                            color="text-green-700"
                        >
                            <ListEditor
                                title="Accomplishment"
                                items={update.accomplishments}
                                onRemove={(i) => removeItem('accomplishments', i)}
                                fields={[
                                    { key: 'title', label: 'Activity Title', placeholder: 'Enter Activity Title', className: 'col-span-2 font-medium' },
                                    { key: 'date', type: 'date', className: 'col-span-1' },
                                    { key: 'mov', label: 'Means of Verification', placeholder: 'e.g. Activity Report, Photos', className: 'col-span-3 text-sm' },
                                    { key: 'description', label: 'Detailed Description', placeholder: 'Full Details...', type: 'textarea', rows: 4, className: 'col-span-4' },
                                    { key: 'remarks', label: 'Remarks / Next Steps', placeholder: 'Any additional notes...', type: 'textarea', rows: 2, className: 'col-span-4' }
                                ]}
                                newItem={newAccomplishment}
                                setNewItem={setNewAccomplishment}
                                onAdd={() => addItem('accomplishments', newAccomplishment, setNewAccomplishment, { title: '', description: '', date: '', remarks: '', mov: '' })}
                            />
                        </Section>

                        {/* 2. MILESTONES */}
                        <Section
                            title="Milestones & Targets"
                            icon={<Target className="w-5 h-5" />}
                            color="text-blue-700"
                        >
                            <ListEditor
                                title="Milestone"
                                items={update.milestones}
                                onRemove={(i) => removeItem('milestones', i)}
                                fields={[
                                    { key: 'name', label: 'Milestone Name', placeholder: 'Milestone Name', className: 'col-span-2 font-medium' },
                                    { key: 'date', type: 'date', className: 'col-span-1' },
                                    { key: 'physical_actual', label: 'Phys Actual (%)', type: 'number', className: 'col-span-1' },
                                    { key: 'physical_target', label: 'Phys Target (%)', type: 'number', className: 'col-span-1' },
                                    { key: 'financial_actual', label: 'Fin Actual (₱)', type: 'number', className: 'col-span-1' },
                                    { key: 'financial_target', label: 'Fin Target (₱)', type: 'number', className: 'col-span-1' },
                                    { key: 'mov', label: 'Means of Verification', placeholder: 'e.g. Certificate, Report', className: 'col-span-4 text-sm' },
                                    { key: 'description', label: 'Description', placeholder: 'Description', type: 'textarea', rows: 3, className: 'col-span-4' },
                                    { key: 'remarks', label: 'Remarks', placeholder: 'Notes...', type: 'textarea', rows: 2, className: 'col-span-4' }
                                ]}
                                newItem={newMilestone}
                                setNewItem={setNewMilestone}
                                onAdd={() => addItem('milestones', newMilestone, setNewMilestone, { name: '', description: '', date: '', physical_target: 100, physical_actual: 0, financial_target: 0, financial_actual: 0, remarks: '', mov: '' })}
                                displayFormat={(item) => (
                                    <div className="space-y-1">
                                        <div className="flex justify-between font-medium">
                                            <span>{item.name}</span>
                                            <span className="text-gray-500 text-xs">{item.date}</span>
                                        </div>
                                        <p className="text-sm text-gray-600 line-clamp-2">{item.description}</p>
                                        <div className="grid grid-cols-2 gap-2 text-xs mt-2 bg-gray-50 p-2 rounded">
                                            <div>Phys: <span className={item.physical_actual >= item.physical_target ? 'text-green-600 font-bold' : 'text-orange-600'}>{item.physical_actual}%</span> / {item.physical_target}%</div>
                                            <div>Fin: ₱{item.financial_actual} / ₱{item.financial_target}</div>
                                        </div>
                                    </div>
                                )}
                            />
                        </Section>

                        {/* 3. SPILLOVERS */}
                        <Section
                            title="Spillovers"
                            icon={<AlertCircle className="w-5 h-5" />}
                            color="text-orange-700"
                        >
                            <ListEditor
                                title="Spillover"
                                items={update.spillovers}
                                onRemove={(i) => removeItem('spillovers', i)}
                                fields={[
                                    { key: 'title', label: 'Activity Title', placeholder: 'Enter Activity Title', className: 'col-span-2 font-medium' },
                                    { key: 'initial_date', label: 'Initial Date', type: 'date', className: 'col-span-1' },
                                    { key: 'new_date', label: 'New Date', type: 'date', className: 'col-span-1' },
                                    { key: 'description', label: 'Reason for Spillover / Description', placeholder: 'Why was it delayed?', type: 'textarea', rows: 3, className: 'col-span-4' },
                                    { key: 'remarks', label: 'Action Taken', placeholder: 'What is being done?', type: 'textarea', rows: 2, className: 'col-span-4' }
                                ]}
                                newItem={newSpillover}
                                setNewItem={setNewSpillover}
                                onAdd={() => addItem('spillovers', newSpillover, setNewSpillover, { title: '', description: '', initial_date: '', new_date: '', remarks: '' })}
                            />
                        </Section>

                        {/* 4. CATCH-UP PLAN */}
                        <Section
                            title="Catch-up Activities"
                            icon={<FileText className="w-5 h-5" />}
                            color="text-indigo-700"
                        >
                            <ListEditor
                                title="Activity"
                                items={update.catch_up_plan}
                                onRemove={(i) => removeItem('catch_up_plan', i)}
                                fields={[
                                    { key: 'title', label: 'Activity Title', placeholder: 'Enter Activity Title', className: 'col-span-2 font-medium' },
                                    { key: 'date', type: 'date', className: 'col-span-1' },
                                    { key: 'description', label: 'Strategy / Description', placeholder: 'Catch-up strategy...', type: 'textarea', rows: 3, className: 'col-span-4' },
                                    { key: 'remarks', label: 'Resources Needed / Remarks', placeholder: 'Resources, person responsible...', type: 'textarea', rows: 2, className: 'col-span-4' }
                                ]}
                                newItem={newCatchUp}
                                setNewItem={setNewCatchUp}
                                onAdd={() => addItem('catch_up_plan', newCatchUp, setNewCatchUp, { title: '', description: '', date: '', remarks: '' })}
                            />
                        </Section>

                        {/* 5. BOTTLENECKS */}
                        <div className="bg-white rounded-xl border shadow-sm p-6">
                            <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-red-700">
                                <AlertTriangle className="w-5 h-5" /> Bottlenecks / Issues
                            </h3>
                            <textarea
                                className="w-full p-3 border rounded-lg h-24 bg-red-50 border-red-100 placeholder-red-300"
                                value={update.bottlenecks}
                                onChange={e => setUpdate({ ...update, bottlenecks: e.target.value })}
                                placeholder="Describe any blockers..."
                            />
                        </div>

                        <div className="pt-4 flex justify-end sticky bottom-6">
                            <button onClick={handlePostUpdate} disabled={loading} className="bg-green-600 text-white px-8 py-3 rounded-lg hover:bg-green-700 font-bold shadow-lg flex items-center gap-2 transition-transform active:scale-95">
                                <Save className="w-5 h-5" /> {loading ? 'Posting...' : 'Post Update'}
                            </button>
                        </div>
                    </div>

                    {/* Sidebar: Help Text when in Edit Mode */}
                    <div className="lg:col-span-1 space-y-6">
                        <div className="bg-blue-50 border border-blue-100 rounded-xl p-6 text-sm text-blue-800">
                            <h4 className="font-bold flex items-center gap-2 mb-2"><PenTool className="w-4 h-4" /> Drafting Mode</h4>
                            <p>You are currently drafting a new update. Fill in the accomplishments, milestones, and issues for this period.</p>
                            <p className="mt-2">Once saved, this update will be added to the project story timeline.</p>
                        </div>
                    </div>
                </div>
            )}

            {viewMode === 'wbs' && !isNew && (
                <WBSEditor
                    projectId={id}
                    activities={tasks} // We already fetch tasks for Gantt/Project, reuse or fetch if separated
                    onUpdate={(task) => {
                        // Minimal handler to post new task
                        window.authFetch(`/api/projects/${id}/activities`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(task)
                        }).then(() => fetchProject()); // Refresh
                    }}
                />
            )}

            {viewMode === 'gantt' && !isNew && (
                <GanttChart projectId={id} />
            )}

            {viewMode === 'assets' && !isNew && (
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle>Digital Assets (DAM)</CardTitle>
                        <div className="relative">
                            <input
                                type="file"
                                id="asset-upload"
                                className="hidden"
                                onChange={handleUploadAsset}
                                disabled={uploading}
                            />
                            <label
                                htmlFor="asset-upload"
                                className={`flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg cursor-pointer hover:bg-blue-700 ${uploading ? 'opacity-50' : ''}`}
                            >
                                <Upload className="w-4 h-4" />
                                {uploading ? 'Uploading...' : 'Upload New Version'}
                            </label>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-gray-50 text-gray-700 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Asset Name</th>
                                        <th className="px-4 py-3">Current Version</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Last Updated</th>
                                        <th className="px-4 py-3">Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {assets.length === 0 ? (
                                        <tr><td colSpan="5" className="px-4 py-4 text-center text-gray-500">No assets found.</td></tr>
                                    ) : (
                                        assets.map(asset => (
                                            <tr key={asset.id} className="border-b hover:bg-gray-50">
                                                <td className="px-4 py-3 font-medium text-gray-900">{asset.name}</td>
                                                <td className="px-4 py-3">v{asset.version_number}</td>
                                                <td className="px-4 py-3">
                                                    <span className={`px-2 py-1 rounded-full text-xs font-semibold 
                                                        ${asset.approval_status === 'Approved' ? 'bg-green-100 text-green-700' :
                                                            asset.approval_status === 'Rejected' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                                        {asset.approval_status}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-gray-500">{new Date(asset.created_at).toLocaleDateString()}</td>
                                                <td className="px-4 py-3">
                                                    <button className="text-blue-600 hover:text-blue-800">Review</button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    )
}

// --- Project Story Components ---

const ProjectStory = ({ updates }) => {
    if (!updates || updates.length === 0) {
        return (
            <div className="text-center py-20 bg-gray-50 rounded-xl border border-dashed">
                <div className="mx-auto w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                    <History className="w-8 h-8 text-gray-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-900">No Story Yet</h3>
                <p className="text-gray-500 mt-1">Start by clicking "Update Progress" to add your first entry.</p>
            </div>
        )
    }

    return (
        <div className="max-w-4xl mx-auto space-y-8 relative pb-20">
            <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gray-200" />

            {updates.map((u, idx) => (
                <div key={idx} className="relative pl-24 group animation-fade-in" style={{ animationDelay: `${idx * 100}ms` }}>
                    {/* Date Marker */}
                    <div className="absolute left-0 top-0 flex flex-col items-center w-16">
                        <div className="w-3 h-3 bg-blue-500 rounded-full ring-4 ring-white shadow-sm z-10" />
                        <span className="text-xs font-bold text-gray-500 mt-2">{new Date(u.update_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                        <span className="text-[10px] text-gray-400">{new Date(u.update_date).getFullYear()}</span>
                    </div>

                    {/* Content Card */}
                    <div className="bg-white border rounded-xl shadow-sm hover:shadow-md transition-shadow overflow-hidden">
                        <div className="bg-gray-50 px-6 py-3 border-b flex justify-between items-center">
                            <h3 className="font-bold text-gray-800 text-sm">Update #{updates.length - idx}</h3>
                            <span className="text-xs text-gray-500">Recorded {new Date(u.update_date).toLocaleTimeString()}</span>
                        </div>
                        <div className="p-6 space-y-6">

                            {/* Accomplishments */}
                            {u.accomplishments?.length > 0 && (
                                <div>
                                    <h4 className="flex items-center gap-2 text-sm font-bold text-green-700 uppercase mb-3">
                                        <CheckCircle2 className="w-4 h-4" /> Accomplishments
                                    </h4>
                                    <div className="space-y-4">
                                        {u.accomplishments.map((item, i) => (
                                            <div key={i} className="pl-4 border-l-2 border-green-200">
                                                <div className="font-bold text-gray-900">{item.title}</div>
                                                <div className="text-xs text-gray-500 mb-1">{item.date} {item.mov && `• MOV: ${item.mov}`}</div>
                                                <p className="text-gray-700 text-sm whitespace-pre-wrap">{item.description}</p>
                                                {item.remarks && <p className="text-xs text-gray-500 mt-1 bg-gray-50 p-2 rounded">📝 {item.remarks}</p>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Milestones */}
                            {u.milestones?.length > 0 && (
                                <div>
                                    <h4 className="flex items-center gap-2 text-sm font-bold text-blue-700 uppercase mb-3">
                                        <Target className="w-4 h-4" /> Milestones
                                    </h4>
                                    <div className="space-y-4">
                                        {u.milestones.map((item, i) => (
                                            <div key={i} className="pl-4 border-l-2 border-blue-200">
                                                <div className="font-bold text-gray-900">{item.name}</div>
                                                <div className="text-xs text-gray-500 mb-1">{item.date}</div>
                                                <div className="flex gap-4 mb-2 text-xs">
                                                    <span className={`px-2 py-0.5 rounded ${item.physical_actual >= item.physical_target ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                                                        Phys: {item.physical_actual}% / {item.physical_target}%
                                                    </span>
                                                    <span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                                                        Fin: ₱{item.financial_actual?.toLocaleString()} / ₱{item.financial_target?.toLocaleString()}
                                                    </span>
                                                </div>
                                                <p className="text-gray-700 text-sm whitespace-pre-wrap">{item.description}</p>
                                                {item.remarks && <p className="text-xs text-gray-500 mt-1 bg-gray-50 p-2 rounded">📝 {item.remarks}</p>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Spillovers */}
                            {u.spillovers?.length > 0 && (
                                <div>
                                    <h4 className="flex items-center gap-2 text-sm font-bold text-orange-700 uppercase mb-3">
                                        <AlertCircle className="w-4 h-4" /> Spillovers / Delays
                                    </h4>
                                    <div className="space-y-4">
                                        {u.spillovers.map((item, i) => (
                                            <div key={i} className="pl-4 border-l-2 border-orange-200 bg-orange-50/50 p-2 rounded-r">
                                                <div className="font-bold text-gray-900">{item.title}</div>
                                                <div className="text-xs text-red-500 mb-1">Delayed: {item.initial_date} → {item.new_date}</div>
                                                <p className="text-gray-700 text-sm">{item.description}</p>
                                                {item.remarks && <p className="text-xs text-gray-600 mt-1 italic">Action: {item.remarks}</p>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Catchup */}
                            {u.catch_up_plan?.length > 0 && (
                                <div>
                                    <h4 className="flex items-center gap-2 text-sm font-bold text-indigo-700 uppercase mb-3">
                                        <FileText className="w-4 h-4" /> Catch-up Plan
                                    </h4>
                                    <div className="grid gap-3">
                                        {u.catch_up_plan.map((item, i) => (
                                            <div key={i} className="bg-indigo-50 p-3 rounded border border-indigo-100">
                                                <div className="font-bold text-indigo-900 text-sm">{item.title}</div>
                                                <p className="text-indigo-800 text-sm mt-1">{item.description}</p>
                                                {item.remarks && <p className="text-xs text-indigo-600 mt-2 border-t border-indigo-200 pt-2">Strategy: {item.remarks}</p>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Bottlenecks */}
                            {u.bottlenecks && (
                                <div className="bg-red-50 border border-red-100 p-4 rounded-lg">
                                    <h4 className="flex items-center gap-2 text-sm font-bold text-red-700 uppercase mb-2">
                                        <AlertTriangle className="w-4 h-4" /> Bottlenecks & Issues
                                    </h4>
                                    <p className="text-red-900 text-sm whitespace-pre-wrap">{u.bottlenecks}</p>
                                </div>
                            )}

                        </div>
                    </div>
                </div>
            ))}

            <div className="flex justify-center pt-8">
                <div className="bg-gray-100 text-gray-400 text-xs px-3 py-1 rounded-full flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Start of Project
                </div>
            </div>
        </div>
    )
}

const Section = ({ title, icon, color, children }) => (
    <div className="bg-white rounded-xl border shadow-sm p-6">
        <h3 className={`text-lg font-bold mb-4 flex items-center gap-2 ${color}`}>
            {icon} {title}
        </h3>
        {children}
    </div>
)

// List Editor with Modal Logic
const ListEditor = ({ title, items, onRemove, fields, newItem, setNewItem, onAdd, displayFormat }) => {
    const [isInputModalOpen, setIsInputModalOpen] = useState(false)
    const [viewItem, setViewItem] = useState(null)

    const handleAdd = () => {
        if (!newItem.title && !newItem.name) {
            alert('Please enter a Title.')
            return
        }
        onAdd()
        setIsInputModalOpen(false)
    }

    return (
        <div className="space-y-4">
            {/* List of Added Items */}
            {items.length > 0 ? (
                <div className="space-y-2 mb-4">
                    {items.map((item, idx) => (
                        <div
                            key={idx}
                            onClick={() => setViewItem(item)}
                            className="flex justify-between items-start bg-gray-50 p-3 rounded border group hover:border-blue-400 hover:shadow-sm transition-all cursor-pointer"
                        >
                            <div className="flex-1 pr-4 pointer-events-none">
                                {displayFormat ? displayFormat(item) : (
                                    <div>
                                        <div className="flex justify-between font-medium">
                                            <span>{item.title || item.name}</span>
                                            {item.initial_date ? (
                                                <span className="text-xs text-gray-500">{item.initial_date} → {item.new_date}</span>
                                            ) : (
                                                <span className="text-xs text-gray-500">{item.date}</span>
                                            )}
                                        </div>
                                        <p className="text-sm text-gray-600 mt-1 line-clamp-2">{item.description}</p>
                                    </div>
                                )}
                            </div>
                            <button onClick={(e) => { e.stopPropagation(); onRemove(idx); }} className="text-gray-400 hover:text-red-500 px-2">
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="text-center p-6 bg-gray-50 rounded-lg border border-dashed mb-4">
                    <p className="text-gray-400 text-sm">No items added yet.</p>
                </div>
            )}

            <button
                onClick={() => setIsInputModalOpen(true)}
                className="w-full py-2 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition-all font-medium flex items-center justify-center gap-2"
            >
                <Plus className="w-4 h-4" /> Add {title}
            </button>

            {/* Input Modal */}
            <Modal isOpen={isInputModalOpen} onClose={() => setIsInputModalOpen(false)} title={`Add ${title}`}>
                <div className="space-y-4">
                    <div className="grid grid-cols-4 gap-4">
                        {fields.map((field, i) => (
                            <div key={i} className={field.className}>
                                {field.label && <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wide">{field.label}</label>}
                                {field.type === 'textarea' || field.key === 'description' ? (
                                    <textarea
                                        placeholder={field.placeholder}
                                        maxLength={field.maxLength}
                                        rows={field.rows || 3}
                                        className="w-full p-2 border rounded text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                                        value={newItem[field.key] || ''}
                                        onChange={e => setNewItem({ ...newItem, [field.key]: e.target.value })}
                                    />
                                ) : (
                                    <input
                                        type={field.type || 'text'}
                                        placeholder={field.placeholder}
                                        maxLength={field.maxLength}
                                        className="w-full p-2 border rounded text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={newItem[field.key] || ''}
                                        onChange={e => setNewItem({ ...newItem, [field.key]: e.target.value })}
                                    />
                                )}
                            </div>
                        ))}
                    </div>
                    <div className="flex justify-end pt-4 border-t mt-4">
                        <button onClick={handleAdd} className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-medium">
                            Save Entry
                        </button>
                    </div>
                </div>
            </Modal>

            {/* View Details Modal */}
            <Modal isOpen={!!viewItem} onClose={() => setViewItem(null)} title={viewItem?.title || viewItem?.name || 'Details'}>
                {viewItem && (
                    <div className="space-y-6">
                        <div className="flex justify-between items-center border-b pb-2">
                            <h4 className="text-xl font-bold text-gray-900">{viewItem.title || viewItem.name}</h4>
                            <span className="text-sm text-gray-500 font-mono bg-gray-100 px-2 py-1 rounded">
                                {viewItem.initial_date ? `${viewItem.initial_date} → ${viewItem.new_date}` : viewItem.date}
                            </span>
                        </div>

                        <div>
                            <h5 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">Description</h5>
                            <p className="text-gray-800 whitespace-pre-wrap">{viewItem.description || 'No description provided.'}</p>
                        </div>

                        {viewItem.remarks && (
                            <div>
                                <h5 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">Remarks</h5>
                                <p className="text-gray-800 whitespace-pre-wrap">{viewItem.remarks}</p>
                            </div>
                        )}

                        {viewItem.mov && (
                            <div>
                                <h5 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">Means of Verification</h5>
                                <p className="text-gray-800">{viewItem.mov}</p>
                            </div>
                        )}

                        {/* Milestone Specifics */}
                        {(viewItem.physical_target !== undefined) && (
                            <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg">
                                <div>
                                    <h5 className="text-xs font-bold text-gray-500 uppercase mb-1">Physical Status</h5>
                                    <div className="text-lg">
                                        <span className={`font-bold ${viewItem.physical_actual >= viewItem.physical_target ? 'text-green-600' : 'text-orange-600'}`}>
                                            {viewItem.physical_actual}%
                                        </span>
                                        <span className="text-gray-400 text-sm"> / {viewItem.physical_target}%</span>
                                    </div>
                                </div>
                                <div>
                                    <h5 className="text-xs font-bold text-gray-500 uppercase mb-1">Financial Status</h5>
                                    <div className="text-lg text-gray-800">
                                        ₱{viewItem.financial_actual?.toLocaleString()}
                                        <span className="text-gray-400 text-sm"> / ₱{viewItem.financial_target?.toLocaleString()}</span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </Modal>
        </div>
    )
}

const StatusBadge = ({ status }) => {
    let color = 'bg-gray-100 text-gray-800'
    if (status === 'On Track') color = 'bg-green-100 text-green-800'
    if (status === 'Completed') color = 'bg-blue-100 text-blue-800'
    if (status === 'Delayed') color = 'bg-yellow-100 text-yellow-800'
    if (status === 'Critical') color = 'bg-red-100 text-red-800'
    return <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${color}`}>{status}</span>
}

export default ProjectEntry
