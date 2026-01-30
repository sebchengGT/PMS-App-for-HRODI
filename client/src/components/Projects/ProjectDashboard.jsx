import React, { useState, useEffect } from 'react'
import { Card, CardHeader, CardTitle, CardContent, CardFooter, CardDescription } from '@/components/ui/card'
import { BadgeCheck, Clock, AlertTriangle, Plus, FolderOpen } from 'lucide-react'
import { Link } from 'react-router-dom'

const StatusBadge = ({ status }) => {
    let color = 'bg-gray-100 text-gray-800'
    let icon = <Clock className="w-3 h-3" />

    if (status === 'On Track') { color = 'bg-green-100 text-green-800'; icon = <BadgeCheck className="w-3 h-3" /> }
    if (status === 'Completed') { color = 'bg-blue-100 text-blue-800'; icon = <BadgeCheck className="w-3 h-3" /> }
    if (status === 'Delayed') { color = 'bg-yellow-100 text-yellow-800'; icon = <AlertTriangle className="w-3 h-3" /> }
    if (status === 'Critical') { color = 'bg-red-100 text-red-800'; icon = <AlertTriangle className="w-3 h-3" /> }

    return (
        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${color}`}>
            {icon} {status}
        </span>
    )
}

const ProjectDashboard = () => {
    const [projects, setProjects] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const fetchProjects = async () => {
            try {
                const res = await window.authFetch('/api/projects')
                const data = await res.json()
                if (Array.isArray(data)) setProjects(data)
            } catch (err) {
                console.error(err)
            } finally {
                setLoading(false)
            }
        }
        fetchProjects()
    }, [])

    if (loading) return <div className="p-8 text-center text-gray-500">Loading projects...</div>

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 tracking-tight">Project Health Dashboard</h2>
                    <p className="text-gray-500">Monitor physical and financial progress of all initiatives.</p>
                </div>
                <Link to="/projects/new" className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700 transition-colors">
                    <Plus className="w-4 h-4" /> New Project
                </Link>
            </div>

            {projects.length === 0 ? (
                <div className="text-center p-12 bg-white rounded-xl border border-dashed">
                    <FolderOpen className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900">No projects yet</h3>
                    <p className="text-gray-500 mb-4">Get started by creating your first project.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {projects.map(project => (
                        <Link to={`/projects/${project.id}`} key={project.id} className="block group">
                            <Card className="h-full hover:shadow-md transition-all border-gray-200 group-hover:border-blue-200">
                                <CardHeader className="pb-3">
                                    <div className="flex justify-between items-start">
                                        <CardTitle className="text-lg font-semibold text-gray-800 group-hover:text-blue-600 transition-colors">
                                            {project.name}
                                        </CardTitle>
                                        <StatusBadge status={project.status} />
                                    </div>
                                    <CardDescription className="line-clamp-2 mt-1">
                                        {project.description}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-xs text-gray-500 space-y-1">
                                        <div className="flex justify-between">
                                            <span>Start Date</span>
                                            <span className="font-medium">{new Date(project.created_at).toLocaleDateString()}</span>
                                        </div>
                                        {/* Future: Add physical/financial stats here */}
                                    </div>
                                </CardContent>
                                <CardFooter className="pt-0">
                                    <div className="w-full text-xs font-medium text-blue-600 flex items-center gap-1 group-hover:underline">
                                        View Details & Updates &rarr;
                                    </div>
                                </CardFooter>
                            </Card>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    )
}

export default ProjectDashboard
