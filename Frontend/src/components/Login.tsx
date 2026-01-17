export default function Login() {

    const handleLoginClick = () => {
        chrome.tabs.create({
            url: 'https://myaccount.google.com/'
        });
    };



    return (
        <div>
            <div className="text-xl h-screen w-screen flex items-center justify-center bg-gray-100">
                <button className="border-amber-600 bg-purple-800 cursor-pointer text-white p-2 border-r-4" onClick={handleLoginClick}>Login to DuneWorks AI</button>
            </div>
        </div>
    )
}
