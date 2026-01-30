import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Target, DollarSign, Users, ArrowRight, Check } from 'lucide-react';

const ProjectCharter = () => {
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        strategic_alignment_score: 5,
        priority: 'Normal',
        billing_type: 'Fixed',
        total_budget_cap: 0,
        currency: 'PHP',
        owner_email: ''
    });

    const handleNext = () => setStep(step + 1);
    const handleBack = () => setStep(step - 1);

    const handleSubmit = async () => {
        try {
            // Find owner ID (mock lookup or just send email for backend to resolve? 
            // For now sending owner_id as current user in backend override, 
            // but real app might select owner. Let's ignore owner selection implementation for brevity 
            // and assume creator is owner as per existing backend logic).

            const res = await window.authFetch('/api/projects', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            if (res.ok) {
                const project = await res.json();
                navigate(`/projects/${project.id}`);
            } else {
                alert('Failed to create project');
            }
        } catch (e) {
            console.error(e);
        }
    };

    return (
        <div className="max-w-3xl mx-auto p-6">
            <h1 className="text-3xl font-bold mb-8 text-gray-800">New Project Charter</h1>

            {/* Stepper */}
            <div className="flex items-center mb-8">
                {[1, 2, 3].map(i => (
                    <div key={i} className="flex items-center">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold 
                            ${step === i ? 'bg-blue-600 text-white' : step > i ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-500'}`}>
                            {step > i ? <Check className="w-4 h-4" /> : i}
                        </div>
                        {i < 3 && <div className={`w-24 h-1 mx-2 ${step > i ? 'bg-green-500' : 'bg-gray-200'}`} />}
                    </div>
                ))}
            </div>

            <Card>
                {step === 1 && (
                    <>
                        <CardHeader><CardTitle>1. General Information</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Project Name</label>
                                <input
                                    className="w-full p-2 border rounded"
                                    value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="e.g. Migration to Cloud"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Description</label>
                                <textarea
                                    className="w-full p-2 border rounded h-24"
                                    value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })}
                                    placeholder="Objectives and scope..."
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium mb-1">Priority</label>
                                    <select
                                        className="w-full p-2 border rounded"
                                        value={formData.priority} onChange={e => setFormData({ ...formData, priority: e.target.value })}
                                    >
                                        <option>Normal</option>
                                        <option>High</option>
                                        <option>Critical</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1 flex items-center gap-2">
                                        <Target className="w-4 h-4" /> Strategic Alignment (1-10)
                                    </label>
                                    <input
                                        type="number" min="1" max="10"
                                        className="w-full p-2 border rounded"
                                        value={formData.strategic_alignment_score} onChange={e => setFormData({ ...formData, strategic_alignment_score: parseInt(e.target.value) })}
                                    />
                                </div>
                            </div>
                        </CardContent>
                        <CardFooter className="justify-end">
                            <button onClick={handleNext} className="bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2">
                                Next <ArrowRight className="w-4 h-4" />
                            </button>
                        </CardFooter>
                    </>
                )}

                {step === 2 && (
                    <>
                        <CardHeader><CardTitle>2. Financial Parameters</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium mb-1">Billing Type</label>
                                    <select
                                        className="w-full p-2 border rounded"
                                        value={formData.billing_type} onChange={e => setFormData({ ...formData, billing_type: e.target.value })}
                                    >
                                        <option>Fixed</option>
                                        <option>Time & Material</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">Currency</label>
                                    <input
                                        className="w-full p-2 border rounded"
                                        value={formData.currency} onChange={e => setFormData({ ...formData, currency: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1 flex items-center gap-2">
                                    <DollarSign className="w-4 h-4" /> Total Budget Cap
                                </label>
                                <input
                                    type="number"
                                    className="w-full p-2 border rounded text-lg font-mono"
                                    value={formData.total_budget_cap} onChange={e => setFormData({ ...formData, total_budget_cap: parseFloat(e.target.value) })}
                                    placeholder="0.00"
                                />
                            </div>
                        </CardContent>
                        <CardFooter className="justify-between">
                            <button onClick={handleBack} className="text-gray-600 px-4 py-2">Back</button>
                            <button onClick={handleNext} className="bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2">
                                Next <ArrowRight className="w-4 h-4" />
                            </button>
                        </CardFooter>
                    </>
                )}

                {step === 3 && (
                    <>
                        <CardHeader><CardTitle>3. Review & Launch</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            <div className="bg-gray-50 p-4 rounded text-sm space-y-2">
                                <p><strong>Project:</strong> {formData.name}</p>
                                <p><strong>Strategy Score:</strong> {formData.strategic_alignment_score}/10</p>
                                <p><strong>Budget:</strong> {formData.currency} {formData.total_budget_cap}</p>
                                <p><strong>Type:</strong> {formData.priority} / {formData.billing_type}</p>
                            </div>
                        </CardContent>
                        <CardFooter className="justify-between">
                            <button onClick={handleBack} className="text-gray-600 px-4 py-2">Back</button>
                            <button onClick={handleSubmit} className="bg-green-600 text-white px-6 py-2 rounded font-bold">
                                Create Project
                            </button>
                        </CardFooter>
                    </>
                )}
            </Card>
        </div>
    );
};

export default ProjectCharter;
