import React from 'react';
import {AlertCircle } from 'lucide-react';

interface TroubleshootStep {
    step: string;
    description: string;
}

interface TroubleShootProps {
    title: string;
    issue: string;
    steps: TroubleshootStep[];
}

const TroubleShoot: React.FC<TroubleShootProps> = ({
    title = "Payment Gateway Troubleshooting",
    issue = "High CPU Usage in payments-service",
    steps = [
        { 
            step: "Check System Resources", 
            description: "Monitor CPU usage and memory consumption in the payments-service container"
        },
        { 
            step: "Verify Service Status", 
            description: "Ensure all required services are running and properly connected"
        },
        { 
            step: "Scale Resources", 
            description: "If needed, increase the number of instances (recommended: 2 → 5)"
        },
        { 
            step: "Review Logs", 
            description: "Check for any error patterns or anomalies in the service logs"
        },
        { 
            step: "Monitor Metrics", 
            description: "Track key metrics: CPU usage, API error rate, and latency"
        }
    ]
}) => {
    return (
        <div className="h-[73%] w-full  p-6 max-w-md mx-auto mt-2">
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center space-x-2">
                    <AlertCircle className="text-yellow-400" size={24} />
                    <h1 className="text-xl font-bold">{title}</h1>
                </div>

                {/* Issue */}
                <div className=" p-4 rounded-lg border-2">
                    <p className="text-sm">Current Issue: {issue}</p>
                </div>

                {/* Steps */}
                <div className="space-y-4">
                    <h2 className="text-lg font-semibold">Recommended Steps</h2>
                    <div className="space-y-4">
                        {steps.map((step, index) => (
                            <div key={index} className="flex space-x-3 border-2 p-3 rounded-lg">
                                <div className="flex-shrink-0 mt-1">
                                    <div className="w-6 h-6 rounded-full text-white bg-blue-600 flex items-center justify-center">
                                        {index + 1}
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <h3 className="font-medium">{step.step}</h3>
                                    <p className="text-sm text-gray-600">{step.description}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="text-sm text-gray-600 italic">
                    Note: If issues persist after trying these steps, please chat with our chatbot.
                </div>
            </div>
        </div>
    );
};

export default TroubleShoot;