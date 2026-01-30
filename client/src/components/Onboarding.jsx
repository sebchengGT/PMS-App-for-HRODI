import React, { useState } from 'react'

const Onboarding = ({ user, setUser }) => {
    const [office, setOffice] = useState(user.office || '')
    const [position, setPosition] = useState(user.position || '')
    const [loading, setLoading] = useState(false)

    const handleSubmit = async (e) => {
        e.preventDefault()
        setLoading(true)
        try {
            const res = await window.authFetch('/api/employees/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ office, position })
            })
            const data = await res.json()
            if (res.ok) {
                // Update local user state
                const newUser = { ...user, office: data.office, position: data.position }
                setUser(newUser)
                localStorage.setItem('user', JSON.stringify(newUser))
            }
        } catch (err) {
            console.error(err)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="max-w-md mx-auto mt-20">
            <div className="bg-white p-8 rounded-xl border shadow-lg">
                <h2 className="text-2xl font-bold mb-2">Welcome!</h2>
                <p className="text-gray-500 mb-6">Please complete your profile to continue.</p>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">Office / Unit</label>
                        <select
                            className="w-full p-2 border rounded-md"
                            value={office}
                            onChange={(e) => setOffice(e.target.value)}
                            required
                        >
                            <option value="">Select Office</option>
                            <option value="Finance">Finance</option>
                            <option value="IT">IT</option>
                            <option value="HR">HR</option>
                            <option value="Procurement">Procurement</option>
                            <option value="Legal">Legal</option>
                            <option value="Operations">Operations</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1">Position</label>
                        <input
                            type="text"
                            className="w-full p-2 border rounded-md"
                            value={position}
                            onChange={(e) => setPosition(e.target.value)}
                            placeholder="e.g. Senior Analyst"
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 font-medium"
                    >
                        {loading ? 'Saving...' : 'Complete Profile'}
                    </button>
                </form>
            </div>
        </div>
    )
}

export default Onboarding
