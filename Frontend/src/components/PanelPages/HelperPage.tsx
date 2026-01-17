import { AlertCircle, Server, Clock } from 'lucide-react';
import { useSelector } from 'react-redux';
import { selectCurrentScreen, setScreen } from '../../store/screenSlice';
import { useDispatch } from 'react-redux';

const IncidentHelpPage = ({
    title = "production issue with the checkout flow",
    incidentId = "1232333",
    severity = "sev 2",
    service = "whatsapp",
    datadog = {
        errorLogs: "Error 500 - Payment Gateway Timeout",
        cpuUsage: "100% (High CPU Usage Alert)",
        serviceAffected: "payments-service"
    }
}) => {

    const dispatch = useDispatch();
    const currentScreen: number = useSelector(selectCurrentScreen);


    return (
        <div className="h-[73%] w-full bg-black text-white flex flex-col justify-center items-center p-4">
            <h2 className="text-xl font-bold mb-2 flex items-center">
                <AlertCircle className="mr-2 text-yellow-500" />
                Get help
            </h2>

            <div className="bg-gray-700 rounded-lg p-4 m-2 w-full">
                <h3 className="text-sm font-semibold mb-2">Details</h3>
                <div className="space-y-2">
                    <div className="flex justify-between">
                        <span className="text-gray-300">Title</span>
                        <span>{title}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-300">Incident ID</span>
                        <span>{incidentId}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-300">Severity</span>
                        <span className="text-yellow-500">{severity}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-300">Service</span>
                        <span>{service}</span>
                    </div>
                </div>
            </div>

            <div className="bg-gray-700 rounded-lg p-4 mb-2 w-full">
                <h3 className="text-sm font-semibold mb-2">Datadog Logs Fetched</h3>
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <Server className="mr-2 text-blue-400" size={16} />
                        <span className="text-red-400">{datadog.errorLogs}</span>
                    </div>
                    <div className="flex items-center justify-between">
                        <Clock className="mr-2 text-blue-400" size={16} />
                        <span>{datadog.cpuUsage}</span>
                    </div>
                    <div className="flex items-center justify-between">
                        <AlertCircle className="mr-2 text-blue-400" size={16} />
                        <span>Service Affected: {datadog.serviceAffected}</span>
                    </div>
                </div>
            </div>

            <div className="text-center mt-2">
                <h3 className="mb-4 text-lg">HI DO YOU NEED HELP WITH</h3>
                <div className="flex space-x-4 justify-center">
                    <button className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition cursor-pointer"
                        onClick={() => { dispatch(setScreen(currentScreen + 1)) }}
                    >
                        RCA
                    </button>
                    <button className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition cursor-pointer"
                        onClick={() => { dispatch(setScreen(4)) }}>
                        TROUBLESHOOT
                    </button>
                </div>
            </div>
        </div>
    );
};

export default IncidentHelpPage;