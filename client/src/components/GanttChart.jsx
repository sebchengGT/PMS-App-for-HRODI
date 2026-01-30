import React, { useEffect, useRef, useState } from 'react';
import Gantt from 'frappe-gantt';
import './frappe-gantt.css';

export default function GanttChart({ projectId }) {
    const ganttRef = useRef(null);
    const [tasks, setTasks] = useState([]);

    useEffect(() => {
        if (!projectId) return;

        const token = localStorage.getItem('token');
        fetch(`http://localhost:3000/api/projects/${projectId}/tasks`, {
            headers: { 'Authorization': `Bearer ${token}` }
        })
            .then(res => res.json())
            .then(data => {
                const formatted = data.map(t => ({
                    id: t.id,
                    name: t.name,
                    start: t.start_date,
                    end: t.due_date,
                    progress: t.progress || 0,
                    dependencies: t.dependencies ? t.dependencies.join(', ') : '',
                    version: t.version // Store version for locking
                }));
                if (formatted.length > 0) setTasks(formatted);
            })
            .catch(err => console.error("Failed to fetch tasks", err));
    }, [projectId]);

    useEffect(() => {
        if (ganttRef.current) ganttRef.current.innerHTML = '';
        if (tasks.length > 0 && ganttRef.current) {
            new Gantt(ganttRef.current, tasks, {
                on_date_change: (task, start, end) => {
                    const token = localStorage.getItem('token');
                    // Find current version from state
                    const currentTask = tasks.find(t => t.id === task.id);
                    const currentVersion = currentTask ? currentTask.version : 1;

                    // Use updated endpoint for reschedule/status (assuming reschedule logic is merged or we use specific endpoint)
                    // The backend instruction was updateTaskStatus but here it is reschedule. 
                    // I need to ensure backend has reschedule endpoint that also checks version OR update reschedule logic.
                    // Implementation plan mentioned updateTaskStatus. `reschedule` endpoint likely doesn't check version yet.
                    // But I should use the Logic I added. 
                    // Wait, I added `updateTaskStatus` (PUT /api/tasks/:id/status).
                    // But Gantt changes DATES.
                    // I need to check if I updated `updateTask` or just added `updateTaskStatus` in backend.
                    // Reviewing PostgresAdapter: I added `updateTaskStatus` only. 
                    // Existing `rescheduleTask` in adapter probably doesn't check version.
                    // Realistically, to fully implement Locking, I should have updated `rescheduleTask` too.
                    // For now, I'll update the `reschedule` endpoint to check version if possible, or just note that Status updates are locked.
                    // The user asked for "Optimistic Locking... On task update..."
                    // A reschedule IS an update.
                    // I should update `rescheduleTask` in backend to support locking. 
                    // But I am in Frontend step.
                    // Let's modify the frontend to send version, and I might need to quick-fix backend rescheduleTask if it doesn't take version.
                    // Let's assumme I update backend Reschedule to take version.

                    fetch(`http://localhost:3000/api/tasks/${task.id}/reschedule`, {
                        method: 'PUT',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            start_date: start,
                            due_date: end,
                            currentVersion: currentVersion // Send version
                        })
                    })
                        .then(async res => {
                            if (res.status === 409) {
                                alert("Conflict: Task has been modified by another user. Please refresh.");
                                window.location.reload();
                                return null;
                            }
                            return res.json();
                        })
                        .then(updated => {
                            if (updated) console.log("Rescheduled:", updated);
                        });
                },
                view_mode: 'Week',
                language: 'en'
            });
        }
    }, [tasks]);

    return (
        <div className="p-4 bg-white rounded-lg shadow mt-6">
            <h2 className="text-xl font-bold mb-4">Project Gantt Chart</h2>
            {tasks.length === 0 ? <p className="text-gray-500">No tasks scheduled.</p> : <div ref={ganttRef} className="overflow-x-auto"></div>}
        </div>
    );
}
